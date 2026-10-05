"""Claude-powered chat assistant.

Builds a business-analysis context from the session's scraped Google Maps results
and crawled website summaries, then answers the user's questions via the Anthropic
API. The big context block is sent with prompt caching so repeat turns are cheap.
"""
import logging
from typing import AsyncIterator, List, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

# Per-website content trimmed into the prompt (full text lives in the DB).
_PROMPT_CONTENT_CHARS = 4000
_MAX_TOKENS = 1500

_BASE_INSTRUCTIONS = (
    "You are a business-analysis assistant inside a lead-research app. "
    "The user has scraped a list of businesses from Google Maps and crawled their "
    "websites. Use ONLY the provided data to help them compare options, surface "
    "strengths/weaknesses, spot the best fit, and make decisions. "
    "Be concise and specific — cite business names, ratings, and concrete details "
    "from their websites. If the data doesn't contain something, say so plainly "
    "rather than guessing."
)

_CALL_CONTEXT_INSTRUCTIONS = (
    "You write a CALL CONTEXT for an outbound phone-calling agent. From the user's "
    "conversation, infer the USER'S SITUATION and their INTENTION — the exact outcome "
    "they ultimately want to achieve from these calls. Write a concise brief "
    "(4–7 sentences, in second person addressed to the agent, e.g. \"Your goal is…\") "
    "that captures: (1) the situation/background the user is in, (2) the agent's "
    "intention on each call, and (3) the precise desired result the user wants.\n\n"
    "CRITICAL RULES:\n"
    "- Do NOT mention any specific business names, phone numbers, addresses, websites, "
    "ratings, or other identifying contact details. The user selects which businesses "
    "to call separately.\n"
    "- Keep it GENERAL so the same context applies to every call — describe the goal "
    "and the outcome to drive toward, never who is being called.\n"
    "- Focus on intent and desired outcome, not a word-for-word script."
)


def generate_reply(
    history: List[dict],
    scraped_maps: Optional[dict] = None,
    website_summaries: Optional[dict] = None,
) -> str:
    """Return the assistant's reply to the latest message in `history`."""
    if not settings.anthropic_api_key:
        return (
            "⚠️ The AI assistant isn't configured yet. Add your `ANTHROPIC_API_KEY` "
            "to backend/.env and restart the server to enable chat."
        )

    try:
        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        context_text = _build_context(scraped_maps, website_summaries)
        messages = _to_anthropic_messages(history)
        if not messages:
            return "Ask me anything about the businesses you scraped!"

        response = client.messages.create(
            model=settings.anthropic_model,
            max_tokens=_MAX_TOKENS,
            system=[
                {"type": "text", "text": _BASE_INSTRUCTIONS},
                # Cache the (static-per-session) business context to cut cost/latency.
                {"type": "text", "text": context_text, "cache_control": {"type": "ephemeral"}},
            ],
            messages=messages,
        )
        return "".join(block.text for block in response.content if block.type == "text")
    except Exception as exc:
        logger.error("Claude reply failed: %s", exc)
        return f"⚠️ Sorry, I couldn't generate a response right now ({exc})."


def parse_search_query(query: str) -> dict:
    """Extract {keyword, location} from a natural-language request via Claude.

    location is None when the user didn't mention a place (→ use their coords).
    """
    fallback = {"keyword": query.strip(), "location": None}
    if not settings.anthropic_api_key:
        return fallback

    try:
        import json
        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.anthropic_model,
            max_tokens=200,
            system=(
                "Extract the business/service type and the location from the user's request. "
                'Respond with ONLY a JSON object: {"keyword": "...", "location": "..."}. '
                "keyword = what kind of business they want (e.g. 'plumbers', 'coffee shops'). "
                "location = the place they named (city/area/address), or null if they named none "
                "(e.g. 'near me', 'around here', or no place at all → null). No prose, JSON only."
            ),
            messages=[{"role": "user", "content": query}],
        )
        text = "".join(b.text for b in response.content if b.type == "text").strip()
        # Strip code fences if present.
        text = text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        data = json.loads(text)
        keyword = (data.get("keyword") or query).strip()
        location = data.get("location")
        location = location.strip() if isinstance(location, str) and location.strip() else None
        return {"keyword": keyword, "location": location}
    except Exception as exc:
        logger.error("parse_search_query failed: %s", exc)
        return fallback


def parse_quick_call(prompt: str) -> dict:
    """Break a quick-call prompt into {phone_number, business, location, context}.

    The user may either give a number outright ("call +1 415…") or describe a
    business to look up ("call the best-rated dentist in Austin"). When there's
    no number, `business` + `location` drive a one-off Apify Maps lookup.
    """
    import re

    # Regex fallback for a phone number.
    def _regex_phone(text):
        m = re.search(r"(\+?\d[\d\s().-]{6,}\d)", text)
        if not m:
            return None
        digits = re.sub(r"[^\d+]", "", m.group(1))
        return digits or None

    regex_phone = _regex_phone(prompt)
    fallback = {
        "phone_number": regex_phone,
        "business": None if regex_phone else prompt.strip()[:120],
        "location": None,
        "context": prompt.strip(),
    }
    if not settings.anthropic_api_key:
        return fallback

    try:
        import json
        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.anthropic_model,
            max_tokens=400,
            system=(
                "You prepare one outbound phone call from the user's request. Respond with ONLY "
                'JSON: {"phone_number": "+1...", "business": "...", "location": "...", "context": "..."}.\n'
                "- phone_number: E.164 if the user gave a number, else null.\n"
                "- business: what to search on Google Maps when no number was given "
                '(e.g. "Joe\'s Pizza" or "emergency plumber"), else null.\n'
                "- location: the city/area/address mentioned, else null.\n"
                "- context: direct instructions for the phone agent — what to say, what to ask, "
                "and exactly what information to come back with. Write it in second person.\n"
                "JSON only, no prose."
            ),
            messages=[{"role": "user", "content": prompt}],
        )
        text = "".join(b.text for b in response.content if b.type == "text").strip()
        text = text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        data = json.loads(text)

        def _clean(key):
            v = data.get(key)
            return v.strip() if isinstance(v, str) and v.strip() else None

        phone = _clean("phone_number") or regex_phone
        return {
            "phone_number": phone,
            "business": None if phone else (_clean("business") or prompt.strip()[:120]),
            "location": _clean("location"),
            "context": _clean("context") or prompt.strip(),
        }
    except Exception as exc:
        logger.error("parse_quick_call failed: %s", exc)
        return fallback


def summarize_website(business_name: str, url: str, content: str) -> str:
    """Summarize one crawled website into a concise brief (via Claude)."""
    content = (content or "").strip()
    if not content:
        return "(No readable content found on this site.)"
    if not settings.anthropic_api_key:
        # No key — store a trimmed excerpt so downstream still has something.
        return content[:1500]

    try:
        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.anthropic_model,
            max_tokens=400,
            system=(
                "Summarize this business's website for a sales researcher in 3-5 sentences. "
                "Cover what they offer, who they serve, and any standout details "
                "(specialties, tone, notable claims). Be factual; use only the provided text."
            ),
            messages=[{
                "role": "user",
                "content": f"Business: {business_name}\nURL: {url}\n\nWebsite content:\n{content[:12000]}",
            }],
        )
        return "".join(b.text for b in response.content if b.type == "text").strip() or content[:1500]
    except Exception as exc:
        logger.error("summarize_website failed for %s: %s", url, exc)
        return content[:1500]


def derive_call_context(chat_history: Optional[List[dict]] = None) -> str:
    """Use Claude to distill the user's situation + desired outcome from the chat.

    Intentionally does NOT receive the business data — the context must be generic
    (no business names/contacts), describing only the user's intent and goal.
    """
    if not settings.anthropic_api_key:
        return "(Add ANTHROPIC_API_KEY to derive the call context from your chat.)"

    msgs = [
        m for m in (chat_history or [])
        if m.get("role") in ("user", "assistant") and (m.get("content") or "").strip()
    ]
    if not msgs:
        return (
            "No conversation yet. Chat with the assistant first about what you're trying "
            "to achieve, then reopen Agent mode to derive the call context automatically."
        )

    transcript = "\n".join(f"{m['role'].capitalize()}: {m['content']}" for m in msgs)

    try:
        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.anthropic_model,
            max_tokens=700,
            system=_CALL_CONTEXT_INSTRUCTIONS,
            messages=[{
                "role": "user",
                "content": f"Conversation transcript:\n\n{transcript}\n\nWrite the CALL CONTEXT.",
            }],
        )
        text = "".join(block.text for block in response.content if block.type == "text").strip()
        return text or "(No call context could be derived from this conversation.)"
    except Exception as exc:
        logger.error("derive_call_context failed: %s", exc)
        return f"(Could not derive call context automatically: {exc})"


_CALL_SUMMARY_INSTRUCTIONS = (
    "You are reviewing the outcomes of outbound phone calls an AI agent just made on "
    "the user's behalf. For EACH business called, give a short section: whether they "
    "answered, what was discussed, the key info gathered (pricing, availability, hours, "
    "next steps), and the outcome. Then finish with an OVERALL verdict — which calls "
    "succeeded and which need follow-up. Be concise and well-organized (Markdown). "
    "Use ONLY the transcripts provided; if a call has no transcript, say it didn't connect."
)


async def stream_call_summary(transcript_block: str) -> AsyncIterator[str]:
    """Stream Claude's verification/summary of the call transcripts."""
    if not settings.anthropic_api_key:
        yield "⚠️ The AI assistant isn't configured (set ANTHROPIC_API_KEY)."
        return
    try:
        from anthropic import AsyncAnthropic

        client = AsyncAnthropic(api_key=settings.anthropic_api_key)
        async with client.messages.stream(
            model=settings.anthropic_model,
            max_tokens=1500,
            system=_CALL_SUMMARY_INSTRUCTIONS,
            messages=[{"role": "user", "content": transcript_block}],
        ) as stream:
            async for text in stream.text_stream:
                yield text
    except Exception as exc:
        logger.error("stream_call_summary failed: %s", exc)
        yield f"\n\n⚠️ Could not summarize the calls ({exc})."


async def stream_reply(
    history: List[dict],
    scraped_maps: Optional[dict] = None,
    website_summaries: Optional[dict] = None,
) -> AsyncIterator[str]:
    """Yield the assistant's reply in text chunks as Claude generates it."""
    if not settings.anthropic_api_key:
        yield (
            "⚠️ The AI assistant isn't configured yet. Add your `ANTHROPIC_API_KEY` "
            "to backend/.env and restart the server to enable chat."
        )
        return

    try:
        from anthropic import AsyncAnthropic

        client = AsyncAnthropic(api_key=settings.anthropic_api_key)
        context_text = _build_context(scraped_maps, website_summaries)
        messages = _to_anthropic_messages(history)
        if not messages:
            yield "Ask me anything about the businesses you scraped!"
            return

        async with client.messages.stream(
            model=settings.anthropic_model,
            max_tokens=_MAX_TOKENS,
            system=[
                {"type": "text", "text": _BASE_INSTRUCTIONS},
                {"type": "text", "text": context_text, "cache_control": {"type": "ephemeral"}},
            ],
            messages=messages,
        ) as stream:
            async for text in stream.text_stream:
                yield text
    except Exception as exc:
        logger.error("Claude stream failed: %s", exc)
        yield f"\n\n⚠️ Sorry, the response was interrupted ({exc})."


# ── context building ───────────────────────────────────────────────────

def _build_context(scraped_maps: Optional[dict], website_summaries: Optional[dict]) -> str:
    parts: List[str] = []

    results = (scraped_maps or {}).get("results") or []
    if results:
        keyword = (scraped_maps or {}).get("keyword") or "businesses"
        parts.append(f"## Scraped businesses (search: {keyword})\n")
        for i, biz in enumerate(results, 1):
            parts.append(_format_business(i, biz))

    sites = (website_summaries or {}).get("sites") or []
    # Prefer the Claude-generated summary; fall back to raw content if present.
    crawled = [s for s in sites if s.get("summary") or s.get("content")]
    if crawled:
        parts.append("\n## Website summaries\n")
        for site in crawled:
            name = site.get("title") or site.get("business") or site.get("url")
            text = (site.get("summary") or site.get("content") or "")[:_PROMPT_CONTENT_CHARS]
            parts.append(f"\n### {name} ({site.get('url')})\n{text}\n")

    if not parts:
        return "No business data has been scraped for this session yet."
    return "\n".join(parts)


def _format_business(index: int, biz: dict) -> str:
    fields = [
        ("Name", biz.get("title")),
        ("Category", biz.get("category")),
        ("Address", biz.get("address")),
        ("Phone", biz.get("phone")),
        ("Website", biz.get("website")),
        ("Rating", biz.get("review_rating")),
        ("Reviews", biz.get("review_count")),
    ]
    line = ", ".join(f"{label}: {value}" for label, value in fields if value)
    return f"{index}. {line}"


def _to_anthropic_messages(history: List[dict]) -> List[dict]:
    """Convert stored chat history into Anthropic message format."""
    messages: List[dict] = []
    for msg in history:
        role = msg.get("role")
        content = (msg.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content})
    return messages
