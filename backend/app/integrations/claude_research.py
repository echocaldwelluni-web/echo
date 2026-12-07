"""Business research done entirely by Claude.

Optional business lookup (RESEARCH_PROVIDER=claude): Claude searches the web
for matching businesses through the Messages API's server-side web search tool
and returns them as JSON (structured output), already in the shape the app
expects. A long turn can stop with `pause_turn`; the loop resumes it.
"""
import json
import logging
from typing import Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

_MAX_TOKENS = 16000
_FALLBACK_BETA = "server-side-fallback-2026-07-01"

_BUSINESS_SCHEMA = {
    "type": "object",
    "properties": {
        "businesses": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "category": {"type": ["string", "null"]},
                    "address": {"type": ["string", "null"]},
                    "phone": {"type": ["string", "null"], "description": "E.164, e.g. +12015550100"},
                    "website": {"type": ["string", "null"]},
                    "review_rating": {"type": ["number", "null"]},
                    "review_count": {"type": ["integer", "null"]},
                    "open_now": {"type": ["boolean", "null"]},
                    "hours": {"type": ["array", "null"], "items": {"type": "string"}},
                    "source": {"type": ["string", "null"], "description": "URL the details came from"},
                },
                "required": ["title", "category", "address", "phone", "website", "review_rating", "review_count", "open_now", "hours", "source"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["businesses"],
    "additionalProperties": False,
}

_FIND_INSTRUCTIONS = (
    "You find local businesses for Echo, an assistant that phones them on a customer's "
    "behalf. Use web search to find real, currently operating businesses that match the "
    "request near the place given. Prefer listings with a phone number: the point is to "
    "call them. For each, gather name, category, street address, phone in E.164 (assume "
    "+1 for US numbers), website, Google rating and review count when a search result shows "
    "them, and opening hours if easily found. Never invent a number, rating or address: use "
    "null when a field is not found. Return up to the requested count, best matches first "
    "(open now, closest, best rated). Output only the JSON."
)


class ClaudeResearch:
    def __init__(self, api_key: Optional[str] = None, model: Optional[str] = None) -> None:
        self.api_key = api_key or settings.anthropic_api_key
        self.model = model or settings.anthropic_research_model

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    # ── business lookup ────────────────────────────────────────────────
    def find_businesses(
        self,
        keyword: str,
        *,
        location: Optional[str] = None,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        limit: int = 10,
    ) -> list[dict]:
        where = location or (f"around latitude {lat}, longitude {lng} (work out the town first)" if lat is not None and lng is not None else None)
        if not where:
            raise ValueError("A location is required (none in the request and no coordinates).")
        prompt = (
            f"Find up to {limit} businesses matching: {keyword}\n"
            f"Near: {where}\n\n"
            "Use as few searches as you can: one or two queries that return a results page "
            "listing several businesses at once (a Yelp, Google Maps or Angi style page), then "
            "return the JSON. Do not search again for each business individually."
        )
        data = self._run(
            system=_FIND_INSTRUCTIONS,
            prompt=prompt,
            tools=[{"type": "web_search_20260209", "name": "web_search", "max_uses": 8}],
            schema=_BUSINESS_SCHEMA,
        )
        out = []
        for b in (data.get("businesses") or [])[:limit]:
            phone = (b.get("phone") or "").strip() or None
            out.append({
                "title": b.get("title"),
                "category": b.get("category"),
                "address": b.get("address"),
                "phone": phone,
                "website": b.get("website") or None,
                "review_rating": b.get("review_rating"),
                "review_count": b.get("review_count"),
                "open_now": b.get("open_now"),
                "hours": b.get("hours") or None,
                "source": b.get("source"),
            })
        return out

    # ── one research turn: server tools + structured output ────────────
    def _run(self, *, system: str, prompt: str, tools: list[dict], schema: dict) -> dict:
        from anthropic import Anthropic

        if not self.configured:
            raise ValueError("Anthropic isn't configured. Set ANTHROPIC_API_KEY in the backend .env.")

        client = Anthropic(api_key=self.api_key)
        messages = [{"role": "user", "content": prompt}]
        kwargs = dict(
            model=self.model,
            max_tokens=_MAX_TOKENS,
            system=system,
            tools=tools,
            output_config={
                "format": {"type": "json_schema", "schema": schema},
                # Lower effort means fewer, more consolidated searches: faster lookups.
                "effort": settings.anthropic_research_effort,
            },
        )

        for _ in range(6):
            response = self._create(client, messages, kwargs)
            if response.stop_reason == "pause_turn":
                # A long server-tool turn: hand it back so the server continues it.
                messages.append({"role": "assistant", "content": response.content})
                continue
            if response.stop_reason == "refusal":
                detail = getattr(getattr(response, "stop_details", None), "explanation", None)
                raise RuntimeError(f"The research request was declined{': ' + detail if detail else '.'}")
            text = "".join(b.text for b in response.content if b.type == "text").strip()
            if not text:
                raise RuntimeError("Research returned no result.")
            return json.loads(text)
        raise RuntimeError("Research took too many turns to finish.")

    @staticmethod
    def _create(client, messages, kwargs):
        # Opt into Anthropic's server-side refusal fallback when the SDK supports it.
        try:
            return client.beta.messages.create(
                betas=[_FALLBACK_BETA], fallbacks="default", messages=messages, **kwargs
            )
        except TypeError:
            return client.messages.create(messages=messages, **kwargs)


def _norm(url: Optional[str]) -> str:
    return (url or "").strip().lower().replace("https://", "").replace("http://", "").replace("www.", "").rstrip("/")
