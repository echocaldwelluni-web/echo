"""Calling-agent logic: derive the call context from the chat, list businesses,
queue calls, and place a test call via Recall AI.
"""
import asyncio
import logging
import threading
from datetime import datetime, timezone

from app.core.config import settings
from app.integrations.bland_client import BlandClient
from app.repositories import client_repository, session_repository
from app.schemas.agent import (
    StopCallsResponse,
    StoppedCall,
    AgentBusiness,
    AgentData,
    AgentInitiateRequest,
    AgentInitiateResponse,
    AgentTestCallResponse,
    CallStatusResponse,
    CallTranscriptLine,
    InitiatedCall,
)
from app.services import assistant_service, call_task
from app.services.scrape_service import ScrapeService

logger = logging.getLogger(__name__)

# A quick call only needs the best match, but ask for a few so we can skip
# listings with no phone number.
QUICK_LOOKUP_LIMIT = 3

# Guard-rail on a single manual-call batch.
MANUAL_CALL_LIMIT = 20


# Background call-context refreshes in flight (strong refs so they finish).
_context_threads: set[threading.Thread] = set()


def _history_marker(history) -> int:
    """How many real messages the context was derived from."""
    return sum(1 for m in (history or []) if m.get("role") in ("user", "assistant") and (m.get("content") or "").strip())


def refresh_call_context(supabase, session_id: str, client_id: str, history: list) -> None:
    """Derive the call context for `history` and store it, unless something newer
    or a user edit is already there. Safe to run on any thread."""
    marker = _history_marker(history)
    if marker == 0:
        return
    try:
        text = assistant_service.derive_call_context(history)
        if not text or text.startswith("("):
            return
        row = session_repository.get_session(supabase, session_id, client_id)
        if not row:
            return
        scripts = row.get("scripts") or {}
        if scripts.get("call_context_source") == "user":
            return
        if int(scripts.get("call_context_for") or 0) >= marker and scripts.get("call_context"):
            return
        scripts.update({
            "call_context": text,
            "call_context_source": "auto",
            "call_context_for": marker,
            "call_context_updated_at": _now(),
        })
        session_repository.update_session(supabase, session_id, client_id, {"scripts": scripts})
    except Exception as exc:
        logger.error("call context refresh failed for %s: %s", session_id, exc)


def schedule_call_context_refresh(supabase, session_id: str, client_id: str, history: list) -> None:
    """Kick off refresh_call_context on a daemon thread and return at once."""
    snapshot = [dict(m) for m in (history or [])]
    t = threading.Thread(
        target=refresh_call_context, args=(supabase, session_id, client_id, snapshot), daemon=True
    )
    _context_threads.add(t)
    t.start()
    # Drop finished threads so the set doesn't grow forever.
    for done in [x for x in _context_threads if not x.is_alive()]:
        _context_threads.discard(done)


def get_agent_data(supabase, auth_user, session_id: str, regenerate: bool = False) -> AgentData:
    """List the businesses and return the call context, instantly when it was
    prepared in the background during the chat."""
    row = _load_session(supabase, auth_user, session_id)

    results = (row.get("scraped_maps") or {}).get("results") or []
    businesses = [
        AgentBusiness(
            name=biz.get("title"),
            phone=(biz.get("phone") or "").strip() or None,
            address=biz.get("address"),
            website=biz.get("website"),
            rating=biz.get("review_rating"),
            callable=bool((biz.get("phone") or "").strip()),
        )
        for biz in results
    ]

    history = row.get("chat_history") or []
    marker = _history_marker(history)
    scripts = row.get("scripts") or {}
    stored = (scripts.get("call_context") or "").strip()
    stored_for = int(scripts.get("call_context_for") or 0)
    user_edited = scripts.get("call_context_source") == "user"

    if stored and not regenerate:
        if user_edited or stored_for >= marker:
            return AgentData(call_context=stored, businesses=businesses, fresh=True)
        # A step behind: hand back what we have now, catch up in the background.
        schedule_call_context_refresh(supabase, session_id, row["client_id"], history)
        return AgentData(call_context=stored, businesses=businesses, fresh=False)

    # Nothing stored yet (or an explicit regenerate): derive now and remember it.
    call_context = assistant_service.derive_call_context(history)
    if call_context and not call_context.startswith("("):
        scripts.update({
            "call_context": call_context,
            "call_context_source": "auto",
            "call_context_for": marker,
            "call_context_updated_at": _now(),
        })
        try:
            session_repository.update_session(supabase, session_id, row["client_id"], {"scripts": scripts})
        except Exception as exc:
            logger.error("storing call context failed for %s: %s", session_id, exc)
    return AgentData(call_context=call_context, businesses=businesses, fresh=True)


async def initiate_agent(supabase, auth_user, session_id: str, payload: AgentInitiateRequest) -> AgentInitiateResponse:
    """Place a Bland call to every selected business and log each in `calls`."""
    if not settings.bland_api_key:
        raise ValueError("Bland AI isn't configured. Set BLAND_API_KEY in the backend .env.")

    row = await asyncio.to_thread(_load_session, supabase, auth_user, session_id)
    client_id = row["client_id"]
    now = _now()

    # Persist the (possibly edited) call context onto the session. An edit by
    # the user is kept as-is from now on; background refreshes stop touching it.
    scripts = row.get("scripts") or {}
    if payload.call_context.strip() != (scripts.get("call_context") or "").strip():
        scripts["call_context_source"] = "user"
    scripts["call_context"] = payload.call_context
    scripts["updated_at"] = now
    await asyncio.to_thread(
        session_repository.update_session,
        supabase, session_id, client_id, {"scripts": scripts, "updated_at": now},
    )

    targets = [b for b in payload.businesses if b.phone and b.phone.strip()]
    bland = BlandClient()
    profile = await asyncio.to_thread(call_task.client_profile, supabase, auth_user)

    async def place(biz) -> InitiatedCall:
        phone = _to_e164(biz.phone)
        task = call_task.compose(
            payload.call_context, client=profile, business_name=biz.name,
            note=(getattr(biz, "note", None) or "").strip() or None,
        )
        try:
            resp = await bland.send_call(
                phone_number=phone,
                task=task,
                voice=settings.bland_voice,
                max_duration=settings.bland_max_call_minutes,
                first_sentence=call_task.opening(biz.name),
                metadata={"session_id": session_id, "business": biz.name or ""},
            )
            call_id = BlandClient.extract_call_id(resp)
            return InitiatedCall(name=biz.name, phone=phone, call_id=call_id, status="initiated")
        except Exception as exc:
            logger.error("Initiate call failed for %s (%s): %s", biz.name, phone, exc)
            return InitiatedCall(name=biz.name, phone=phone, status="failed", error=str(exc))

    # Place all calls concurrently.
    results = await asyncio.gather(*[place(b) for b in targets]) if targets else []

    # Persist a calls row for each.
    call_rows = [
        {
            "session_id": session_id,
            "contact_name": c.name,
            "phone_number": c.phone,
            "recall_call_id": c.call_id,
            "status": c.status,
            "direction": "outbound",
            "started_at": now,
        }
        for c in results
    ]
    call_rows = [{k: v for k, v in r.items() if v is not None} for r in call_rows]
    if call_rows:
        await asyncio.to_thread(lambda: supabase.table("calls").insert(call_rows).execute())

    initiated = sum(1 for c in results if c.status == "initiated")
    failed = len(results) - initiated
    return AgentInitiateResponse(
        initiated=initiated,
        failed=failed,
        calls=results,
        message=f"Started {initiated} call{'s' if initiated != 1 else ''}"
                + (f", {failed} failed" if failed else "") + ".",
    )


async def test_call(supabase, auth_user, session_id: str, call_context: str) -> AgentTestCallResponse:
    """Place a single test call to the user's own phone via Bland AI.

    Lets the user hear how the agent sounds with the current context before
    launching the full list. The context is passed to Bland as the call `task`.
    Logs the call in the `calls` table.
    """
    if not settings.bland_api_key:
        raise ValueError("Bland AI isn't configured. Set BLAND_API_KEY in the backend .env.")

    row = await asyncio.to_thread(_load_session, supabase, auth_user, session_id)
    client = await asyncio.to_thread(client_repository.get_client_by_id, supabase, row["client_id"])
    phone = (client or {}).get("phone_number")
    if not phone or not str(phone).strip():
        raise ValueError("Add your phone number in your profile before placing a test call.")
    phone = str(phone).strip()

    # Place the call through Bland AI, wrapped exactly as a real call would be,
    # so the user hears the opening and the manner the business will hear.
    bland = BlandClient()
    profile = call_task.client_profile(supabase, auth_user)
    try:
        response = await bland.send_call(
            phone_number=phone,
            task=call_task.compose(call_context, client=profile, business_name=None),
            voice=settings.bland_voice,
            max_duration=settings.bland_max_call_minutes,
            first_sentence=call_task.opening(None),
            metadata={"session_id": session_id, "test": True},
        )
    except Exception as exc:
        logger.error("Bland AI test call failed: %s", exc)
        raise RuntimeError(f"Bland AI call failed: {exc}")

    call_id = BlandClient.extract_call_id(response)
    now = _now()
    contact_name = " ".join(
        p for p in [(client or {}).get("first_name"), (client or {}).get("last_name")] if p
    ).strip() or "Test call"

    call_row = {
        "session_id": session_id,
        "contact_name": contact_name,
        "phone_number": phone,
        "recall_call_id": call_id,  # DB column kept; holds the Bland call id
        "status": "initiated",
        "direction": "outbound",
        "started_at": now,
    }
    call_row = {k: v for k, v in call_row.items() if v is not None}

    await asyncio.to_thread(lambda: supabase.table("calls").insert(call_row).execute())

    return AgentTestCallResponse(
        status="initiated",
        phone_number=phone,
        call_id=call_id,
        message=f"Test call initiated to {phone}. Pick up to hear how the agent sounds.",
    )


def _digits(value: str) -> str:
    return "".join(c for c in (value or "") if c.isdigit())


def _to_e164(phone: str) -> str:
    """Best-effort E.164 for dialing. Leaves anything already international alone;
    assumes US/Canada for bare 10/11-digit numbers (what Google Maps returns here)."""
    raw = (phone or "").strip()
    if raw.startswith("+"):
        return "+" + _digits(raw[1:])
    digits = _digits(raw)
    if len(digits) == 10:
        return f"+1{digits}"
    if len(digits) == 11 and digits.startswith("1"):
        return f"+{digits}"
    return raw


async def _fetch_call_status(call_id: str) -> CallStatusResponse:
    """Fetch + normalize a call's status and transcript from Bland (no ownership check)."""
    if not settings.bland_api_key:
        raise ValueError("Bland AI isn't configured. Set BLAND_API_KEY in the backend .env.")
    bland = BlandClient()
    try:
        data = await bland.get_call(call_id)
    except Exception as exc:
        logger.error("Bland get_call failed for %s: %s", call_id, exc)
        raise RuntimeError(f"Could not fetch call status: {exc}")

    raw_status = str(data.get("status") or data.get("queue_status") or "").lower()
    completed = bool(data.get("completed")) or raw_status in ("completed", "complete")

    transcript: list[CallTranscriptLine] = []
    for line in data.get("transcripts") or []:
        speaker = str(line.get("user") or line.get("role") or "assistant").lower()
        role = "user" if speaker == "user" else "assistant"
        text = (line.get("text") or "").strip()
        if text:
            transcript.append(CallTranscriptLine(role=role, text=text))

    duration = None
    length = data.get("call_length")  # Bland reports minutes
    if isinstance(length, (int, float)):
        duration = int(length * 60)

    return CallStatusResponse(
        call_id=call_id,
        status=raw_status or ("completed" if completed else "in_progress"),
        completed=completed,
        transcript=transcript,
        duration_seconds=duration,
        error=data.get("error_message"),
    )


async def get_call_status(supabase, auth_user, session_id: str, call_id: str) -> CallStatusResponse:
    """Fetch live status + transcript for a call in a session (ownership-checked)."""
    await asyncio.to_thread(_load_session, supabase, auth_user, session_id)
    return await _fetch_call_status(call_id)


async def stop_calls(supabase, auth_user, session_id: str, call_ids: list[str]) -> StopCallsResponse:
    """Hang up the given calls (all at once). Only calls logged for this session count."""
    if not settings.bland_api_key:
        raise ValueError("Bland AI isn't configured. Set BLAND_API_KEY in the backend .env.")
    await asyncio.to_thread(_load_session, supabase, auth_user, session_id)

    def _owned() -> set[str]:
        res = (
            supabase.table("calls")
            .select("recall_call_id")
            .eq("session_id", session_id)
            .execute()
        )
        return {r["recall_call_id"] for r in (res.data or []) if r.get("recall_call_id")}

    owned = await asyncio.to_thread(_owned)
    bland = BlandClient()

    async def one(call_id: str) -> StoppedCall:
        if call_id not in owned:
            return StoppedCall(call_id=call_id, stopped=False, error="Call not found in this chat")
        try:
            await bland.stop_call(call_id)
            return StoppedCall(call_id=call_id, stopped=True)
        except Exception as exc:
            logger.error("stop call failed for %s: %s", call_id, exc)
            return StoppedCall(call_id=call_id, stopped=False, error=str(exc))

    results = await asyncio.gather(*[one(c) for c in dict.fromkeys(call_ids)])
    stopped = [r.call_id for r in results if r.stopped]
    if stopped:
        def _mark():
            supabase.table("calls").update({"status": "completed", "ended_at": _now()}) \
                .in_("recall_call_id", stopped).execute()
        try:
            await asyncio.to_thread(_mark)
        except Exception as exc:
            logger.warning("could not mark stopped calls for %s: %s", session_id, exc)
    return StopCallsResponse(results=list(results), stopped=len(stopped), failed=len(results) - len(stopped))


async def resolve_quick_call(prompt: str, lat=None, lng=None) -> dict:
    """Work out *who* to call from the prompt itself. No business lookup.

    The AI reads the note for a phone number and the instructions. If no
    number is in the note, the caller is told to add one.
    """
    parsed = assistant_service.parse_quick_call(prompt)
    phone = parsed.get("phone_number")
    context = (parsed.get("context") or prompt).strip()

    if not phone:
        raise ValueError(
            "Add the phone number to call, for example “Call +1 201 555 0100 and ask whether "
            "they have appointments this week.”"
        )

    return {"phone_number": _to_e164(phone), "context": context, "business": None, "source": "prompt"}


async def place_quick_call(
    supabase, auth_user, prompt: str, *,
    phone_number: str | None = None,
    context: str | None = None,
    business: dict | None = None,
    lat=None, lng=None,
) -> dict:
    """Place a one-off Bland call, resolving the target first if needed.

    Standalone — not tied to a session (logged in `calls` with session_id NULL).
    """
    if not settings.bland_api_key:
        raise ValueError("Bland AI isn't configured. Set BLAND_API_KEY in the backend .env.")

    # A resolved target can be passed straight through (the two-step UI flow);
    # otherwise resolve it here so a bare prompt still works end-to-end.
    if phone_number:
        phone = _to_e164(phone_number)
        context = (context or prompt).strip()
    else:
        resolved = await resolve_quick_call(prompt, lat=lat, lng=lng)
        phone = resolved["phone_number"]
        context = (context or resolved["context"]).strip()
        business = business or resolved["business"]

    name = (business or {}).get("title")
    profile = await asyncio.to_thread(call_task.client_profile, supabase, auth_user)

    bland = BlandClient()
    try:
        resp = await bland.send_call(
            phone_number=phone,
            task=call_task.compose(context, client=profile, business_name=name),
            voice=settings.bland_voice,
            max_duration=settings.bland_max_call_minutes,
            first_sentence=call_task.opening(name),
            metadata={"quick_call": True},
        )
    except Exception as exc:
        logger.error("quick call failed: %s", exc)
        raise RuntimeError(f"Bland AI call failed: {exc}")

    call_id = BlandClient.extract_call_id(resp)

    # Best-effort log (session_id NULL for quick calls).
    try:
        await asyncio.to_thread(lambda: supabase.table("calls").insert({
            "contact_name": name or "Quick call",
            "phone_number": phone,
            "recall_call_id": call_id,
            "status": "initiated",
            "direction": "outbound",
            "started_at": _now(),
        }).execute())
    except Exception as exc:
        logger.warning("quick call not logged to DB: %s", exc)

    return {"call_id": call_id, "phone_number": phone, "context": context, "business": business}


async def get_quick_call_status(call_id: str) -> CallStatusResponse:
    """Live status + transcript for a standalone quick call."""
    return await _fetch_call_status(call_id)


async def list_calls(supabase, auth_user, session_id: str) -> list[InitiatedCall]:
    """List all calls placed for a session (most recent first)."""
    await asyncio.to_thread(_load_session, supabase, auth_user, session_id)  # ownership check
    res = await asyncio.to_thread(
        lambda: supabase.table("calls").select("*").eq("session_id", session_id)
        .order("created_at", desc=True).execute()
    )
    rows = res.data or []
    return [
        InitiatedCall(
            name=r.get("contact_name"),
            phone=r.get("phone_number") or "",
            call_id=r.get("recall_call_id"),
            status=r.get("status") or "unknown",
        )
        for r in rows
    ]


async def summarize_calls(supabase, auth_user, session_id: str):
    """Gather every call's transcript from Bland and stream a Claude summary.

    Yields SSE-ready event dicts (delta/done/error) and persists the summary
    into the session's chat history.
    """
    row = await asyncio.to_thread(_load_session, supabase, auth_user, session_id)
    client_id = row["client_id"]

    calls_res = await asyncio.to_thread(
        lambda: supabase.table("calls").select("*").eq("session_id", session_id)
        .order("created_at").execute()
    )
    call_rows = calls_res.data or []
    if not call_rows:
        yield {"type": "error", "message": "No calls have been placed for this chat yet."}
        return

    transcript_block = await _build_transcript_block([
        (c.get("contact_name") or c.get("phone_number") or "Unknown business",
         c.get("phone_number") or "",
         c.get("recall_call_id"))
        for c in call_rows
    ])

    # Stream the summary, accumulating it for persistence.
    chunks: list[str] = []
    async for piece in assistant_service.stream_call_summary(transcript_block):
        chunks.append(piece)
        yield {"type": "delta", "text": piece}

    # Persist as a chat turn so it lives in the conversation.
    history = row.get("chat_history") or []
    now = _now()
    history.append({"role": "user", "content": "📞 Summarize and verify the call outcomes.", "created_at": now})
    history.append({"role": "assistant", "content": "".join(chunks), "created_at": now})
    updated = await asyncio.to_thread(
        session_repository.update_session, supabase, session_id, client_id,
        {"chat_history": history, "updated_at": now},
    )
    yield {"type": "done", "session_id": session_id, "updated": bool(updated)}



async def _build_transcript_block(entries: list[tuple[str, str, str | None]]) -> str:
    """Fetch each call's transcript from Bland and format one reviewable block.

    `entries` are (label, phone, call_id) triples.
    """
    bland = BlandClient()
    blocks: list[str] = []
    for label, phone, call_id in entries:
        transcript_text = ""
        if call_id and settings.bland_api_key:
            try:
                data = await bland.get_call(call_id)
                lines = data.get("transcripts") or []
                transcript_text = "\n".join(
                    f"{'Caller' if str(l.get('user') or '').lower() == 'user' else 'Agent'}: {l.get('text', '')}"
                    for l in lines if (l.get("text") or "").strip()
                )
            except Exception as exc:
                logger.error("fetch transcript failed for %s: %s", call_id, exc)
        block = f"## Call to {label} ({phone})\n"
        block += transcript_text if transcript_text else "(No transcript — the call did not connect.)"
        blocks.append(block)

    return "Here are the outbound call transcripts to review:\n\n" + "\n\n".join(blocks)


async def summarize_manual_calls(calls: list[dict]):
    """Stream a Claude summary of a manual-call batch (no session involved).

    `calls` are the {name, phone, call_id} entries the batch returned. Yields
    SSE-ready event dicts. The name labels each transcript when given.
    """
    entries = [
        (c.get("name") or c.get("phone") or "Unknown number", c.get("phone") or "", c.get("call_id"))
        for c in calls
        if c.get("call_id")
    ]
    if not entries:
        yield {"type": "error", "message": "None of these calls connected, so there's nothing to summarize."}
        return

    transcript_block = await _build_transcript_block(entries)
    async for piece in assistant_service.stream_call_summary(transcript_block):
        yield {"type": "delta", "text": piece}
    yield {"type": "done", "count": len(entries)}


# ── internals ──────────────────────────────────────────────────────────

def _load_session(supabase, auth_user, session_id: str) -> dict:
    email = getattr(auth_user, "email", None)
    if not email:
        raise LookupError("Authenticated user has no email")
    client_id = client_repository.get_client_id_for_email(supabase, email)
    if not client_id:
        raise LookupError("No client linked to this account")
    row = session_repository.get_session(supabase, session_id, client_id)
    if not row:
        raise LookupError("Session not found")
    return row


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def place_manual_calls(supabase, auth_user, contacts: list[dict], context: str) -> dict:
    """Dial a list of contacts ({name, phone}) with one shared context — no lookup, no scraping.

    Standalone like quick calls (logged in `calls` with session_id NULL). Every
    number is dialed concurrently; per-number failures don't sink the batch.
    The name, when given, labels the call and is used in Echo's opener.
    """
    if not settings.bland_api_key:
        raise ValueError("Bland AI isn't configured. Set BLAND_API_KEY in the backend .env.")

    context = (context or "").strip()
    if not context:
        raise ValueError("Add the call context — what the agent should say and find out.")

    # Normalize + de-duplicate by number, keeping the order the user typed them in.
    numbers: list[str] = []
    names: dict[str, str | None] = {}
    skipped: list[str] = []
    for c in contacts:
        raw = (c.get("phone") if isinstance(c, dict) else c) or ""
        name = ((c.get("name") if isinstance(c, dict) else None) or "").strip() or None
        phone = _to_e164(raw)
        # Anything without a plausible number of digits is junk, not a number —
        # don't burn a Bland request finding that out.
        if len(_digits(phone)) < 7:
            skipped.append(str(raw).strip())
            continue
        if phone not in numbers:
            numbers.append(phone)
            names[phone] = name
        elif name and not names.get(phone):
            names[phone] = name
    if not numbers:
        detail = f" — couldn't read: {', '.join(skipped[:3])}" if skipped else ""
        raise ValueError(f"Add at least one phone number to call{detail}.")
    if len(numbers) > MANUAL_CALL_LIMIT:
        raise ValueError(f"That's {len(numbers)} numbers — {MANUAL_CALL_LIMIT} per batch is the limit.")

    bland = BlandClient()
    profile = await asyncio.to_thread(call_task.client_profile, supabase, auth_user)

    async def place(phone: str) -> InitiatedCall:
        name = names.get(phone)
        try:
            resp = await bland.send_call(
                phone_number=phone,
                task=call_task.compose(context, client=profile, business_name=name),
                voice=settings.bland_voice,
                max_duration=settings.bland_max_call_minutes,
                first_sentence=call_task.opening(name),
                metadata={"manual_call": True, "business": name or ""},
            )
            return InitiatedCall(
                name=name, phone=phone, call_id=BlandClient.extract_call_id(resp), status="initiated"
            )
        except Exception as exc:
            logger.error("manual call failed for %s: %s", phone, exc)
            return InitiatedCall(name=name, phone=phone, status="failed", error=str(exc))

    results = await asyncio.gather(*[place(p) for p in numbers])
    now = _now()

    # Best-effort log (session_id NULL — manual calls aren't tied to a session).
    rows = [
        {k: v for k, v in {
            "contact_name": c.name or "Manual call",
            "phone_number": c.phone,
            "recall_call_id": c.call_id,
            "status": c.status,
            "direction": "outbound",
            "started_at": now,
        }.items() if v is not None}
        for c in results
    ]
    try:
        await asyncio.to_thread(lambda: supabase.table("calls").insert(rows).execute())
    except Exception as exc:
        logger.warning("manual calls not logged to DB: %s", exc)

    initiated = sum(1 for c in results if c.status == "initiated")
    return {
        "initiated": initiated,
        "failed": len(results) - initiated,
        "calls": [c.model_dump() for c in results],
        "context": context,
    }
