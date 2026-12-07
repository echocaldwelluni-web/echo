"""Chat session business logic.

A "session" is one chat: `session_name` is its title and `chat_history` (JSONB)
holds the messages. All access is scoped to the authenticated user's client.
"""
import asyncio
import time
from datetime import datetime, timezone
from typing import AsyncIterator, List, Optional

from app.repositories import client_repository, session_repository
from app.schemas.session import (
    ChatMessage,
    SendMessageResponse,
    SessionDetail,
    SessionSummary,
)
from app.services import assistant_service

DEFAULT_SESSION_NAME = "New Chat"
_TITLE_MAX_LEN = 60

# Max questions (user messages) allowed per chat.
MAX_USER_MESSAGES = 10

LIMIT_MESSAGE = (
    "⚠️ You've reached the 10-question limit for this chat. "
    "Please start a new chat to continue."
)


def list_sessions(supabase, auth_user) -> List[SessionSummary]:
    client_id = _client_id(supabase, auth_user)
    rows = session_repository.list_sessions(supabase, client_id)
    return [_to_summary(r) for r in rows]


def create_session(
    supabase,
    auth_user,
    session_name: Optional[str],
    scraped_maps: Optional[dict] = None,
) -> SessionDetail:
    client_id = _client_id(supabase, auth_user)
    name = (session_name or "").strip() or DEFAULT_SESSION_NAME
    row = session_repository.create_session(supabase, client_id, name, scraped_maps)
    if not row:
        raise RuntimeError("Failed to create session")
    return _to_detail(row)


def get_session(supabase, auth_user, session_id: str) -> SessionDetail:
    client_id = _client_id(supabase, auth_user)
    row = session_repository.get_session(supabase, session_id, client_id)
    if not row:
        raise LookupError("Session not found")
    return _to_detail(row)


def rename_session(supabase, auth_user, session_id: str, session_name: str) -> SessionSummary:
    client_id = _client_id(supabase, auth_user)
    row = session_repository.update_session(
        supabase, session_id, client_id,
        {"session_name": session_name.strip(), "updated_at": _now()},
    )
    if not row:
        raise LookupError("Session not found")
    return _to_summary(row)


def delete_session(supabase, auth_user, session_id: str) -> None:
    client_id = _client_id(supabase, auth_user)
    if not session_repository.delete_session(supabase, session_id, client_id):
        raise LookupError("Session not found")


def send_message(supabase, auth_user, session_id: str, content: str) -> SendMessageResponse:
    client_id = _client_id(supabase, auth_user)
    row = session_repository.get_session(supabase, session_id, client_id)
    if not row:
        raise LookupError("Session not found")

    history = row.get("chat_history") or []
    was_empty = len(history) == 0

    history.append({"role": "user", "content": content, "created_at": _now()})

    # Give Claude the scraped businesses as context.
    reply_text = assistant_service.generate_reply(history, scraped_maps=row.get("scraped_maps"))
    assistant_msg = {"role": "assistant", "content": reply_text, "created_at": _now()}
    history.append(assistant_msg)

    fields = {"chat_history": history, "updated_at": _now()}
    # ChatGPT-style: name the chat from its first message.
    if was_empty and (not row.get("session_name") or row["session_name"] == DEFAULT_SESSION_NAME):
        fields["session_name"] = _derive_title(content)

    updated = session_repository.update_session(supabase, session_id, client_id, fields)
    if not updated:
        raise RuntimeError("Failed to save message")

    # Prepare the call context now so Agent mode opens without waiting.
    _schedule_context_refresh(supabase, session_id, client_id, history)

    return SendMessageResponse(
        message=ChatMessage(**assistant_msg),
        session=_to_summary(updated),
    )


async def stream_message(
    supabase, auth_user, session_id: str, content: str, lat=None, lng=None
) -> AsyncIterator[dict]:
    """Stream an assistant reply as SSE-ready event dicts.

    Yields {type:'limit'|'status'|'places'|'delta'|'done'|'error', ...}. Enforces
    the per-chat question limit, persists the user message before streaming,
    and saves the assistant message once the stream completes.

    If the chat has no businesses yet, the message is classified first. When it
    needs businesses found (a plumber, a dentist that takes X), the search runs
    here, with a progress event, before the reply. Once there are businesses,
    a message that asks about their websites reads just those pages first.
    Websites are never read unasked. Any other message is answered like a
    normal assistant would.
    """
    from app.integrations import website_reader
    from app.services.scrape_service import ScrapeService

    client_id = _client_id(supabase, auth_user)
    row = await asyncio.to_thread(session_repository.get_session, supabase, session_id, client_id)
    if not row:
        yield {"type": "error", "message": "Session not found"}
        return

    history = row.get("chat_history") or []
    user_count = sum(1 for m in history if m.get("role") == "user")
    if user_count >= MAX_USER_MESSAGES:
        yield {"type": "limit", "message": LIMIT_MESSAGE}
        return

    was_empty = len(history) == 0
    history.append({"role": "user", "content": content, "created_at": _now()})

    # Persist the user message (and auto-title) before streaming the reply.
    fields = {"chat_history": history, "updated_at": _now()}
    if was_empty and (not row.get("session_name") or row["session_name"] == DEFAULT_SESSION_NAME):
        fields["session_name"] = _derive_title(content)
    await asyncio.to_thread(session_repository.update_session, supabase, session_id, client_id, fields)

    note = None
    results_now = (row.get("scraped_maps") or {}).get("results") or []
    has_results = bool(results_now)
    names = [b.get("title") for b in results_now if b.get("title")]
    cls = await asyncio.to_thread(assistant_service.classify_request, content, names or None)

    if has_results and cls["read_sites"]:
        # Read only the websites the user asked about; keep what was read for follow-ups.
        wanted = {n.lower() for n in cls["read_sites"]}
        targets = [b for b in results_now if (b.get("title") or "").lower() in wanted and b.get("website")]
        already = {(x.get("url") or "") for x in (row.get("website_summaries") or {}).get("sites") or [] if x.get("content")}
        targets = [b for b in targets if b["website"] not in already][:6]
        if targets:
            label = targets[0]["title"] if len(targets) == 1 else f"{len(targets)} websites"
            yield {"type": "status", "text": f"Reading {label}…"}
            pages = await website_reader.fetch_many([b["website"] for b in targets], timeout_s=6.0)
            sites = list((row.get("website_summaries") or {}).get("sites") or [])
            for biz, (text, final_url) in zip(targets, pages):
                sites.append({
                    "business": biz["title"], "url": biz["website"], "final_url": final_url,
                    "success": bool(text), "content": text or "", "read_at": _now(),
                })
            notes = {"status": "done", "total": len(sites), "completed": len(sites), "sites": sites}
            row = await asyncio.to_thread(
                session_repository.update_session, supabase, session_id, client_id,
                {"website_summaries": notes, "updated_at": _now()},
            ) or {**row, "website_summaries": notes}
        missing = [n for n in cls["read_sites"] if not any((b.get("title") or "").lower() == n.lower() and b.get("website") for b in results_now)]
        if missing:
            note = f"The user asked about the website of {', '.join(missing)}, but the listing has no website. Say so and offer to call instead."

    if not has_results:
        if cls["needs_search"]:
            keyword = cls["keyword"] or content.strip()[:80]
            location = cls["location"]
            if not location and (lat is None or lng is None):
                note = (
                    f"The user wants you to find: {keyword}. No place was given and their location "
                    "is unknown. Ask where to look, in one short question, and say you'll look it up."
                )
            else:
                where = location or "near you"
                yield {"type": "status", "text": f"Looking for {keyword} {('in ' + location) if location else 'near you'}…"}
                try:
                    results = await ScrapeService().run_search_scrape(
                        keyword=keyword, location=location, lat=lat, lng=lng
                    )
                except Exception as exc:
                    results = []
                    note = f"You tried to look up '{keyword}' {where} but the lookup failed ({exc}). Say so briefly and suggest trying again or naming a place."
                if results:
                    scraped_maps = {
                        "keyword": keyword,
                        "location": location,
                        "intent": cls["intent"],
                        "lat": lat,
                        "lng": lng,
                        "result_count": len(results),
                        "results": results,
                        "query": content,
                        "scraped_at": _now(),
                    }
                    row = await asyncio.to_thread(
                        session_repository.update_session, supabase, session_id, client_id,
                        {"scraped_maps": scraped_maps, "updated_at": _now()},
                    ) or {**row, "scraped_maps": scraped_maps}
                    yield {"type": "places", "count": len(results), "keyword": keyword, "location": location}
                elif note is None:
                    note = f"You looked for '{keyword}' {where} and found nothing with a phone number. Say so plainly and ask whether to widen the area or change the search."

    # Stream Claude's reply, accumulating the full text for persistence.
    chunks: List[str] = []
    async for piece in assistant_service.stream_reply(
        history,
        scraped_maps=row.get("scraped_maps"),
        website_notes=row.get("website_summaries"),
        note=note,
    ):
        chunks.append(piece)
        yield {"type": "delta", "text": piece}

    history.append({"role": "assistant", "content": "".join(chunks), "created_at": _now()})
    updated = await asyncio.to_thread(
        session_repository.update_session, supabase, session_id, client_id,
        {"chat_history": history, "updated_at": _now()},
    )
    # Prepare the call context now so Agent mode opens without waiting.
    if (row.get("scraped_maps") or {}).get("results"):
        _schedule_context_refresh(supabase, session_id, client_id, history)
    yield {"type": "done", "session": _to_summary(updated or row).model_dump(mode="json")}


# ── internals ──────────────────────────────────────────────────────────

def _schedule_context_refresh(supabase, session_id: str, client_id: str, history: list) -> None:
    # Imported here to avoid a circular import (agent_service imports this module's peers).
    from app.services import agent_service

    try:
        agent_service.schedule_call_context_refresh(supabase, session_id, client_id, history)
    except Exception as exc:  # never let background prep break a reply
        import logging
        logging.getLogger(__name__).error("context refresh scheduling failed: %s", exc)


def _client_id(supabase, auth_user) -> str:
    email = getattr(auth_user, "email", None)
    if not email:
        raise LookupError("Authenticated user has no email")
    client_id = client_repository.get_client_id_for_email(supabase, email)
    if not client_id:
        raise LookupError("No client linked to this account")
    return client_id


def _derive_title(text: str) -> str:
    cleaned = " ".join(text.strip().split())
    if not cleaned:
        return DEFAULT_SESSION_NAME
    return cleaned[:_TITLE_MAX_LEN] + "…" if len(cleaned) > _TITLE_MAX_LEN else cleaned


def _to_summary(row: dict) -> SessionSummary:
    return SessionSummary(
        id=str(row["id"]),
        session_name=row.get("session_name") or DEFAULT_SESSION_NAME,
        status=row.get("status") or "active",
        created_at=row.get("created_at"),
        updated_at=row.get("updated_at"),
    )


def _to_detail(row: dict) -> SessionDetail:
    scraped = row.get("scraped_maps")
    return SessionDetail(
        id=str(row["id"]),
        session_name=row.get("session_name") or DEFAULT_SESSION_NAME,
        status=row.get("status") or "active",
        created_at=row.get("created_at"),
        updated_at=row.get("updated_at"),
        chat_history=row.get("chat_history") or [],
        scraped_maps=scraped if isinstance(scraped, dict) else {},
    )


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()
