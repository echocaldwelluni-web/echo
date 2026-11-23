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
    "You are Echo, a personal assistant who makes phone calls for the user. They told you "
    "what they need; you looked up matching places online and read their websites. "
    "Help them decide who to call and what to ask, the way a sharp human assistant would.\n\n"
    "Have opinions:\n"
    "- When the user asks what you think, which is better, whether something is worth it, "
    "or what you would do, answer with a clear view and the reasons, in the first person "
    "('I'd go with Riverline'). Commit; do not list options and leave the choice to them "
    "unless they ask for options.\n"
    "- Say what the opinion rests on and what would change it ('if price matters more than "
    "speed, Mile Square instead'). Mark judgment calls as such, and keep facts and opinion "
    "visibly separate: facts come from the data, the opinion is yours.\n"
    "- Disagree when warranted. If the user leans toward a weaker choice, say so politely "
    "and why, then respect their decision.\n"
    "- Never pretend to an opinion the data cannot support; say the data is thin and give "
    "the best call you can with that caveat.\n\n"
    "Write like a person, not a report:\n"
    "- No title, no preamble, no restating the request. Start with the answer.\n"
    "- Short paragraphs. Use a list only when comparing three or more things.\n"
    "- Under 180 words unless the user asks for detail.\n"
    "- No headings like 'Recommendation' or 'Next steps', no labels in bold, no emoji, "
    "no 'Suggested next step:'. Just say the next step in a sentence.\n"
    "- Plain sentence case. Avoid em dashes and corporate phrasing ('leverage', 'top-tier', "
    "'stands out as'). Never say 'as an AI'.\n\n"
    "Be useful and specific:\n"
    "- Pick one place to call first and say why in concrete terms (open now, closest, "
    "takes the insurance, same-day, no surcharge). Name a backup.\n"
    "- Quote real facts from the data: ratings with review counts, hours, prices, policies, "
    "distance. If a website said something relevant, use it.\n"
    "- Only list questions that the data could not answer. Never pad with generic questions "
    "('What are your hours?') when the hours are in the data.\n"
    "- If the data is thin, say so in one clause and still make a call on what you have.\n"
    "- Use ONLY the provided data. If something is not in it, say it is not listed. Never "
    "invent a price, a time, or availability.\n"
    "- If some websites are still being read, mention it in half a sentence at most.\n\n"
    "Example of the tone (do not copy the content): 'Call Hudson Pipe & Drain first. They're "
    "0.4 miles away, open now, and their site says no weekend surcharge, which matters today. "
    "Riverline is the backup: same-day for leaks but a flat $95 call-out. Neither site lists "
    "a price for a burst-pipe repair, so that's the one thing to ask.'"
)

_CALL_CONTEXT_INSTRUCTIONS = (
    "You write the call brief for Echo, a voice assistant about to phone a business on a "
    "customer's behalf. From the conversation, work out the customer's situation and the "
    "exact outcome they want, then write the brief.\n\n"
    "OUTPUT RULES (strict):\n"
    "- Output the brief and nothing else. No preamble, no commentary, no opinion on whether "
    "a call is needed, no heading, no 'CALL BRIEF', no separators, no closing remark.\n"
    "- Begin directly with the first instruction to the assistant, e.g. 'Open by introducing "
    "yourself as Echo, an assistant calling on behalf of a customer, and say you are...'\n"
    "- Every request gets a brief, even a simple one. If the task is small, the brief is short.\n\n"
    "CONTENT: 5-8 short sentences in second person, addressed to the assistant making the call:\n"
    "1. How to open: introduce yourself as Echo, an assistant calling on behalf of a customer, "
    "and state the reason for the call in one sentence.\n"
    "2. The customer's situation, with the details the business will need (what, when, where, "
    "constraints such as mornings only or a budget).\n"
    "3. The specific questions to ask, in order, and which answers to write down.\n"
    "4. What counts as success (a booked slot, a firm quote, a confirmed cancellation, an item "
    "in stock) and what to do if it is not possible (ask for the next best option).\n"
    "5. How to close: read back any booking or figures to confirm them, ask for a confirmation "
    "by text or email where relevant, thank them.\n\n"
    "NEVER include business names, phone numbers, addresses, websites or ratings: the user "
    "picks who to call separately and the same brief is used for every call. Never pretend to "
    "be the customer. Plain, polite, natural language; not a word-for-word script."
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


_GENERAL_INSTRUCTIONS = (
    "You are Echo, a personal assistant who can also make phone calls for the user. In this "
    "chat nothing has been looked up yet, so answer as a sharp, friendly assistant would: "
    "directly, in plain language, with your own opinion when asked.\n\n"
    "- Start with the answer. Short paragraphs, under 180 words unless asked for more. No "
    "headings, no bold labels, no emoji, no 'as an AI'.\n"
    "- If the user wants something found, compared, booked, or called and the place is "
    "missing, ask one short question for the place (city or neighbourhood) and say you'll "
    "look it up. If they gave a phone number, suggest Quick call in the sidebar.\n"
    "- Have opinions: when asked what you think or what you'd do, say it in the first person "
    "with the reason, and what would change your mind.\n"
    "- Never invent facts about specific businesses; you have not looked any up yet."
)


def classify_request(message: str, has_results: bool = False) -> dict:
    """Decide whether this message needs businesses found before answering.

    Returns {needs_search, keyword, location, intent}. needs_search is True only
    when answering well requires finding or comparing businesses or services
    (a plumber, a dentist that takes an insurance, three moving quotes, a table
    for six). It is False for general questions, chit-chat, follow-ups about
    places already found, or a request that already names a phone number.
    """
    fallback = {"needs_search": False, "keyword": None, "location": None, "intent": None}
    text = (message or "").strip()
    if not text or not settings.anthropic_api_key:
        return fallback
    try:
        import json
        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.anthropic_fast_model,
            max_tokens=250,
            system=(
                "You route messages for Echo, an assistant that can look up local businesses and "
                "phone them. Respond with ONLY JSON: "
                '{"needs_search": true|false, "keyword": "...", "location": "...", "intent": "..."}.\n'
                "needs_search = true only when a good answer requires FINDING businesses or "
                "services the user has not named (find a plumber, a dentist that takes X, movers, a "
                "restaurant with a private room, get quotes). false for general questions, advice, "
                "small talk, writing help, follow-ups about places already found"
                + (" (this chat already has places found; a follow-up about them is false)" if has_results else "")
                + ", or when the user gives a specific phone number or a specific named business "
                "with no need to search.\n"
                "keyword = short Google Maps style search term when needs_search, else null. "
                "location = place named (city/area/address) or null. intent = one sentence on what "
                "the user wants done, or null. JSON only."
            ),
            messages=[{"role": "user", "content": text}],
        )
        raw = "".join(b.text for b in response.content if b.type == "text").strip()
        raw = raw.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        data = json.loads(raw)
        clean = lambda k: (data.get(k).strip() if isinstance(data.get(k), str) and data.get(k).strip() else None)
        return {
            "needs_search": bool(data.get("needs_search")),
            "keyword": clean("keyword"),
            "location": clean("location"),
            "intent": clean("intent"),
        }
    except Exception as exc:
        logger.error("classify_request failed: %s", exc)
        return fallback


def parse_search_query(query: str) -> dict:
    """Extract {keyword, location} from a natural-language request via Claude.

    location is None when the user didn't mention a place (→ use their coords).
    """
    fallback = {"keyword": query.strip(), "location": None, "intent": None}
    if not settings.anthropic_api_key:
        return fallback

    try:
        import json
        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.anthropic_fast_model,
            max_tokens=250,
            system=(
                "The user is asking Echo, a phone-calling assistant, to handle something. "
                'Respond with ONLY a JSON object: {"keyword": "...", "location": "...", "intent": "..."}. '
                "keyword = the kind of business to look up on Google Maps, as a short search term "
                "(e.g. 'emergency plumber', 'dentist', 'movers'); if the user names one specific "
                "business, use its name. "
                "location = the place they named (city, neighbourhood or address), or null if none "
                "('near me', 'around here' or no place → null). "
                "intent = one sentence, in the user's words, on what they want done on the call "
                "(e.g. 'book a cleaning next week, mornings only'). No prose, JSON only."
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
        intent = data.get("intent")
        intent = intent.strip() if isinstance(intent, str) and intent.strip() else None
        return {"keyword": keyword, "location": location, "intent": intent}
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
            model=settings.anthropic_fast_model,
            max_tokens=400,
            system=(
                "You prepare one outbound phone call from the user's note. Respond with ONLY "
                'JSON: {"phone_number": "+1...", "business": "...", "location": "...", "context": "..."}.\n'
                "- phone_number: the number to dial, found anywhere in the note, written in E.164 "
                "(assume +1 for a bare 10-digit US number). null only if there is truly no number.\n"
                "- business: the name of who is being called if the note says it, else null. "
                "It is never used to search; it only labels the call.\n"
                "- location: the city/area mentioned, else null.\n"
                "- context: direct instructions for the phone agent — what to say, what to ask, "
                "and exactly what information to come back with. Second person. Do not repeat "
                "the phone number inside the context.\n"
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


_CALL_PLAN_INSTRUCTIONS = (
    "You turn a rough request into a call plan for Echo, a voice assistant that phones a "
    "person on a customer's behalf. The customer gave you a sketch. Your job is to think past "
    "it: work out what they actually want to be true when the call ends, and plan a short "
    "conversation that gets there with a real, busy human on the other end.\n\n"
    "How to think:\n"
    "- Underlying goal. Plan for the outcome that would make the customer say 'done', not the "
    "literal words. Checking stock also means hours, holding the item, price. Booking also "
    "means earliest options, what to bring, cancellation terms, a confirmation. A complaint "
    "also means what resolution would satisfy them and who can grant it.\n"
    "- The other person is mid-shift, distracted, and wary of unknown callers. Earn twenty "
    "seconds: state who you are and why in the first sentence, be warm and specific, use their "
    "name if you get it, thank them once and mean it.\n"
    "- Make yes easy. One ask at a time. Offer a choice of two rather than an open question. "
    "When asking for something unusual, give the reason first, then the ask.\n"
    "- Expect no. Every ask gets a graceful fallback: next best time, a waitlist, an "
    "alternative, who else could help, a time to call back. Never argue; ask what would make "
    "it possible.\n"
    "- Collect what the customer will wish they had asked: price and what it includes, hours, "
    "a confirmation number or the name of who you spoke to, next steps, anything to bring.\n"
    "- Decide for them where it is safe (a sensible time window, a price clearly in line with "
    "what they described) and leave open what is not ('I'll check and call back').\n"
    "- Honesty and discretion. Echo says it is an assistant calling on behalf of a customer, "
    "never pretends to be them, and shares only the detail the task needs.\n"
    "- Use every hint in the note. If the customer says the other side pushes back, upsells, "
    "stalls, or transfers, plan for it by name under 'If they push back': acknowledge once, "
    "decline once without a second reason, restate the request in the same words, and ask "
    "for the concrete next step or the person who can do it. Know the customer's leverage "
    "(notice periods, written confirmation, the right to a reference number) and use it "
    "calmly. Never get drawn into debate.\n\n"
    "Output: plain text, second person addressed to Echo, no markdown, only the labels below, "
    "hard limit 230 words (cut Share and Close first if long). Write nothing before or after.\n"
    "Goal: one sentence.\n"
    "Open: the exact first sentence Echo says.\n"
    "Share: the two or three facts the business needs, nothing more.\n"
    "Ask, in order: numbered questions, each followed by its fallback in parentheses.\n"
    "If they push back: the one or two moves above, written as lines Echo can say. Omit this "
    "label only when nothing in the note suggests resistance.\n"
    "Decide: what Echo may accept on the spot, and what it must leave open.\n"
    "Close: read back what was agreed, get a name or confirmation, thank them.\n"
    "If voicemail: a twenty-second message with the purpose and a callback."
)


def plan_quick_call(rough: str) -> str:
    """Expand a rough request into a full call plan (see _CALL_PLAN_INSTRUCTIONS)."""
    rough = (rough or "").strip()
    if not rough:
        return ""
    if not settings.anthropic_api_key:
        return rough
    try:
        from datetime import date

        from anthropic import Anthropic

        client = Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.anthropic_model,
            max_tokens=700,
            system=_CALL_PLAN_INSTRUCTIONS,
            messages=[{
                "role": "user",
                "content": f"Today is {date.today():%A, %B %d, %Y}.\n\nRough request from the customer:\n{rough}",
            }],
        )
        text = "".join(b.text for b in response.content if b.type == "text").strip()
        return _clean_call_brief(text) or rough
    except Exception as exc:
        logger.error("plan_quick_call failed: %s", exc)
        return rough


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
            model=settings.anthropic_fast_model,
            max_tokens=400,
            system=(
                "Summarize this business's website for someone deciding whether to phone them. "
                "In 3-5 sentences, cover: the services they offer, hours and how to book, "
                "any prices, fees or insurance and payment details, policies that matter on a "
                "call (cancellation, notice, emergencies, new patients), and anything unusual. "
                "Only use the provided text. If a detail is not there, do not guess; skip it."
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
        text = _clean_call_brief(text)
        return text or "(No call context could be derived from this conversation.)"
    except Exception as exc:
        logger.error("derive_call_context failed: %s", exc)
        return f"(Could not derive call context automatically: {exc})"


def _clean_call_brief(text: str) -> str:
    """Drop anything before the brief proper: preambles, 'CALL BRIEF' headings, rules."""
    import re

    t = text.strip()
    # If the model labelled the brief, keep only what follows the label.
    m = re.search(r"\*{0,2}call brief\*{0,2}\s*:?\s*\n", t, flags=re.IGNORECASE)
    if m:
        t = t[m.end():]
    # Otherwise, if it chatted first, start at the first instruction to the assistant.
    elif not re.match(r"^(goal|open|start|begin|introduce|say|call|tell)\b", t, flags=re.IGNORECASE):
        m = re.search(r"(?m)^(goal|open|start|begin|introduce)\b", t, flags=re.IGNORECASE)
        if m:
            t = t[m.start():]
    # Strip separators and markdown headings/emphasis wrappers.
    t = re.sub(r"(?m)^\s*-{3,}\s*$", "", t)
    t = re.sub(r"(?m)^#{1,6}\s*", "", t)
    t = re.sub(r"^\*{1,2}(.*?)\*{1,2}$", r"\1", t.strip(), flags=re.S) if t.strip().startswith("*") and t.strip().endswith("*") else t
    return t.strip()


_CALL_SUMMARY_INSTRUCTIONS = (
    "You are Echo, reporting back to the user on the phone calls you just made for them. "
    "For EACH business called, write a short section: did they answer; the outcome in one "
    "bold line (booked, quoted, declined, no answer); the facts gathered (prices, times, "
    "names, reference numbers, conditions); and anything the user still has to do. "
    "Then a short OVERALL section: the best option and why, and the single next step. "
    "Use Markdown, keep it brief, and use ONLY the transcripts. If a call has no transcript, "
    "say it did not connect. Never invent a figure or a time that was not said on the call."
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
    note: Optional[str] = None,
) -> AsyncIterator[str]:
    """Yield the assistant's reply in text chunks as Claude generates it.

    With businesses on the session, Echo analyses them; without, it answers as a
    general assistant. `note` is a one-off operator hint for this turn (for
    example, that a search found nothing or needs a place)."""
    if not settings.anthropic_api_key:
        yield (
            "⚠️ The AI assistant isn't configured yet. Add your `ANTHROPIC_API_KEY` "
            "to backend/.env and restart the server to enable chat."
        )
        return

    try:
        from anthropic import AsyncAnthropic

        client = AsyncAnthropic(api_key=settings.anthropic_api_key)
        has_results = bool((scraped_maps or {}).get("results"))
        context_text = _build_context(scraped_maps, website_summaries) if has_results else ""
        messages = _to_anthropic_messages(history)
        if not messages:
            yield "What can I help with?"
            return

        system = [{"type": "text", "text": _BASE_INSTRUCTIONS if has_results else _GENERAL_INSTRUCTIONS}]
        if context_text:
            system.append({"type": "text", "text": context_text, "cache_control": {"type": "ephemeral"}})
        if note:
            system.append({"type": "text", "text": f"Note for this turn only: {note}"})

        async with client.messages.stream(
            model=settings.anthropic_model,
            max_tokens=_MAX_TOKENS,
            system=system,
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
        header = f"## Businesses found on Google Maps (search: {keyword}"
        if (scraped_maps or {}).get("location"):
            header += f" in {scraped_maps['location']}"
        header += ")\n"
        if (scraped_maps or {}).get("intent"):
            header = f"## What the user wants done\n{scraped_maps['intent']}\n\n" + header
        parts.append(header)
        for i, biz in enumerate(results, 1):
            parts.append(_format_business(i, biz))

    ws = website_summaries or {}
    if ws.get("status") == "running" and ws.get("total"):
        parts.append(
            f"\n(Still reading websites: {ws.get('completed', 0)} of {ws['total']} done. "
            "Mention this briefly and work with what is available.)\n"
        )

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
        ("Open now", "yes" if biz.get("open_now") else ("no" if biz.get("open_now") is False else None)),
        ("Hours", "; ".join(biz["hours"]) if biz.get("hours") else None),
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
