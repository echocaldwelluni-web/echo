"""Chat session endpoints (ChatGPT-style sessions backed by the sessions table)."""
import asyncio
import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse

from app.core.security import get_current_user
from app.db.supabase import get_supabase_client
from app.schemas.session import (
    CreateSessionRequest,
    RenameSessionRequest,
    SendMessageRequest,
    SendMessageResponse,
    SessionDetail,
    SessionSummary,
)
from app.schemas.agent import (
    AgentData,
    AgentInitiateRequest,
    AgentInitiateResponse,
    AgentTestCallRequest,
    AgentTestCallResponse,
    CallStatusResponse,
)
from app.services import agent_service, session_service, website_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/sessions", tags=["sessions"])


def _require_supabase():
    supabase = get_supabase_client()
    if not supabase:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth not configured",
        )
    return supabase


@router.get("", response_model=list[SessionSummary])
async def list_sessions(current_user=Depends(get_current_user)):
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(session_service.list_sessions, supabase, current_user)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.post("", response_model=SessionDetail, status_code=status.HTTP_201_CREATED)
async def create_session(
    body: CreateSessionRequest,
    current_user=Depends(get_current_user),
):
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            session_service.create_session,
            supabase,
            current_user,
            body.session_name,
            body.scraped_maps,
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.get("/{session_id}", response_model=SessionDetail)
async def get_session(session_id: str, current_user=Depends(get_current_user)):
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            session_service.get_session, supabase, current_user, session_id
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.patch("/{session_id}", response_model=SessionSummary)
async def rename_session(
    session_id: str,
    body: RenameSessionRequest,
    current_user=Depends(get_current_user),
):
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            session_service.rename_session, supabase, current_user, session_id, body.session_name
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.delete("/{session_id}", status_code=status.HTTP_200_OK)
async def delete_session(session_id: str, current_user=Depends(get_current_user)):
    supabase = _require_supabase()
    try:
        await asyncio.to_thread(
            session_service.delete_session, supabase, current_user, session_id
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    return {"status": "deleted"}


@router.get("/{session_id}/agent", response_model=AgentData)
async def get_agent_data(
    session_id: str, regenerate: bool = False, current_user=Depends(get_current_user)
):
    """Return the call context + businesses for the Agent-mode popup.

    The context is prepared in the background during the chat, so this is
    normally instant. `regenerate=true` forces a fresh derivation.
    """
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            agent_service.get_agent_data, supabase, current_user, session_id, regenerate
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.post("/{session_id}/agent/initiate", response_model=AgentInitiateResponse)
async def initiate_agent(
    session_id: str,
    body: AgentInitiateRequest,
    current_user=Depends(get_current_user),
):
    """Place calls to the selected businesses via Bland and return their ids."""
    supabase = _require_supabase()
    try:
        return await agent_service.initiate_agent(supabase, current_user, session_id, body)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("initiate_agent failed for session %s: %s", session_id, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to initiate agent",
        )


@router.post("/{session_id}/agent/test-call", response_model=AgentTestCallResponse)
async def agent_test_call(
    session_id: str,
    body: AgentTestCallRequest,
    current_user=Depends(get_current_user),
):
    """Place a single test call to the user's own phone via Recall AI."""
    supabase = _require_supabase()
    try:
        return await agent_service.test_call(
            supabase, current_user, session_id, body.call_context
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("agent test_call failed for session %s: %s", session_id, exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.get("/{session_id}/calls")
async def list_calls(session_id: str, current_user=Depends(get_current_user)):
    """List past calls placed for this session (for the 'Past calls' view)."""
    supabase = _require_supabase()
    try:
        calls = await agent_service.list_calls(supabase, current_user, session_id)
        return {"calls": [c.model_dump() for c in calls]}
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.post("/{session_id}/agent/summarize-calls")
async def summarize_calls(session_id: str, current_user=Depends(get_current_user)):
    """Stream a Claude summary that verifies the outcomes of all calls."""
    supabase = _require_supabase()

    async def event_stream():
        try:
            async for event in agent_service.summarize_calls(supabase, current_user, session_id):
                yield f"data: {json.dumps(event)}\n\n"
        except Exception as exc:
            logger.error("summarize_calls failed for %s: %s", session_id, exc)
            yield f"data: {json.dumps({'type': 'error', 'message': 'Failed to summarize calls'})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


@router.get("/{session_id}/agent/call/{call_id}", response_model=CallStatusResponse)
async def agent_call_status(
    session_id: str,
    call_id: str,
    current_user=Depends(get_current_user),
):
    """Poll a call's live status + transcript from Bland AI."""
    supabase = _require_supabase()
    try:
        return await agent_service.get_call_status(supabase, current_user, session_id, call_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("call status failed for %s: %s", call_id, exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.post("/{session_id}/crawl-websites")
async def start_website_crawl(session_id: str, current_user=Depends(get_current_user)):
    """Start crawling the businesses' websites for this session (async)."""
    supabase = _require_supabase()
    try:
        return await website_service.start_crawl(supabase, current_user, session_id)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.get("/{session_id}/crawl-websites")
async def get_website_crawl(session_id: str, current_user=Depends(get_current_user)):
    """Poll website-crawl progress + results (from website_summaries)."""
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            website_service.get_crawl_status, supabase, current_user, session_id
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.post("/{session_id}/messages/stream")
async def stream_message(
    session_id: str,
    body: SendMessageRequest,
    current_user=Depends(get_current_user),
):
    """Stream the assistant's reply as Server-Sent Events."""
    supabase = _require_supabase()

    async def event_stream():
        try:
            async for event in session_service.stream_message(
                supabase, current_user, session_id, body.content, lat=body.lat, lng=body.lng
            ):
                yield f"data: {json.dumps(event)}\n\n"
        except Exception as exc:
            logger.error("stream_message failed for session %s: %s", session_id, exc)
            yield f"data: {json.dumps({'type': 'error', 'message': 'Failed to generate response'})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # disable proxy buffering for live streaming
        },
    )


@router.post("/{session_id}/messages", response_model=SendMessageResponse)
async def send_message(
    session_id: str,
    body: SendMessageRequest,
    current_user=Depends(get_current_user),
):
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            session_service.send_message, supabase, current_user, session_id, body.content
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except Exception as exc:
        logger.error("send_message failed for session %s: %s", session_id, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to send message",
        )
