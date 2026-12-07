"""Manual calls — dial a list of numbers you supply with one shared context.

No scraping, no lookup: numbers in, calls out. Transcripts are polled through
the same session-less status endpoint quick calls use.
"""
import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from typing import Optional

from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.db.supabase import get_supabase_client
from app.schemas.agent import CallStatusResponse
from app.services import agent_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/manual-call", tags=["manual-call"])


class ManualContact(BaseModel):
    phone: str = Field(..., min_length=7)
    # Who this number belongs to; shown instead of the number and used in the opener.
    name: Optional[str] = Field(default=None, max_length=120)


class ManualCallRequest(BaseModel):
    # Either a list of contacts (name + phone) or, for older clients, bare numbers.
    contacts: Optional[list[ManualContact]] = None
    phone_numbers: Optional[list[str]] = None
    context: str = Field(..., min_length=1)

    def as_contacts(self) -> list[dict]:
        if self.contacts:
            return [{"name": (c.name or "").strip() or None, "phone": c.phone} for c in self.contacts]
        return [{"name": None, "phone": p} for p in (self.phone_numbers or [])]


class ManualSummarizeRequest(BaseModel):
    """The {phone, call_id} entries returned when the batch was placed."""
    calls: list[dict] = Field(..., min_length=1)


@router.post("")
async def place_manual_calls(body: ManualCallRequest, current_user=Depends(get_current_user)):
    """Dial every supplied number concurrently with the same context."""
    supabase = get_supabase_client()
    if not supabase:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Auth not configured")
    try:
        return await agent_service.place_manual_calls(
            supabase, current_user, body.as_contacts(), body.context
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("manual calls failed: %s", exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.get("/{call_id}", response_model=CallStatusResponse)
async def manual_call_status(call_id: str, _user=Depends(get_current_user)):
    """Poll one manual call's live status + transcript."""
    try:
        return await agent_service.get_quick_call_status(call_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("manual call status failed for %s: %s", call_id, exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.post("/summarize")
async def summarize_manual_calls(body: ManualSummarizeRequest, _user=Depends(get_current_user)):
    """Stream a Claude summary of what every number in the batch said."""
    async def event_stream():
        try:
            async for event in agent_service.summarize_manual_calls(body.calls):
                yield f"data: {json.dumps(event)}\n\n"
        except Exception as exc:
            logger.error("manual call summary failed: %s", exc)
            yield f"data: {json.dumps({'type': 'error', 'message': 'Failed to summarize the calls'})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )
