"""Standalone quick-call endpoints — place a one-off call from a prompt."""
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.db.supabase import get_supabase_client
from app.schemas.agent import CallStatusResponse
from app.services import agent_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/quick-call", tags=["quick-call"])


class QuickCallResolveRequest(BaseModel):
    prompt: str = Field(..., min_length=1)
    lat: Optional[float] = None
    lng: Optional[float] = None


class QuickCallRequest(QuickCallResolveRequest):
    """Placing a call can carry an already-resolved target from /resolve."""
    phone_number: Optional[str] = None
    context: Optional[str] = None
    business: Optional[dict] = None


class QuickCallPlanRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=2000)


@router.post("/plan")
async def plan_quick_call(body: QuickCallPlanRequest, _user=Depends(get_current_user)):
    """Turn a rough request into a full call plan the user can edit before calling."""
    import asyncio

    from app.services import assistant_service

    context = await asyncio.to_thread(assistant_service.plan_quick_call, body.prompt)
    return {"context": context}


@router.post("/resolve")
async def resolve_quick_call(body: QuickCallResolveRequest, _user=Depends(get_current_user)):
    """Work out who to call — from a number in the prompt, or an Apify lookup."""
    try:
        return await agent_service.resolve_quick_call(body.prompt, lat=body.lat, lng=body.lng)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("quick call resolve failed: %s", exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.post("")
async def place_quick_call(body: QuickCallRequest, current_user=Depends(get_current_user)):
    """Place the call (resolving the target first if none was supplied)."""
    supabase = get_supabase_client()
    if not supabase:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Auth not configured")
    try:
        return await agent_service.place_quick_call(
            supabase, current_user, body.prompt,
            phone_number=body.phone_number,
            context=body.context,
            business=body.business,
            lat=body.lat, lng=body.lng,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("quick call failed: %s", exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))


@router.get("/{call_id}", response_model=CallStatusResponse)
async def quick_call_status(call_id: str, _user=Depends(get_current_user)):
    """Poll a quick call's live status + transcript."""
    try:
        return await agent_service.get_quick_call_status(call_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("quick call status failed for %s: %s", call_id, exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
