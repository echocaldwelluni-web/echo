"""Stripe billing endpoints — payment-method status + card setup."""
import asyncio
import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user
from app.db.supabase import get_supabase_client
from app.services import stripe_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/billing", tags=["billing"])


def _require_supabase():
    supabase = get_supabase_client()
    if not supabase:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Auth not configured")
    return supabase


@router.get("/status")
async def billing_status(current_user=Depends(get_current_user)):
    """Whether the current client has a saved card (gates the calling agent)."""
    supabase = _require_supabase()
    try:
        has_card = await asyncio.to_thread(
            stripe_service.has_payment_method, supabase, current_user
        )
        return {"has_payment_method": has_card}
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.post("/setup-intent")
async def create_setup_intent(current_user=Depends(get_current_user)):
    """Create (or reuse) the Stripe customer and return a SetupIntent secret."""
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            stripe_service.create_setup_intent, supabase, current_user
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("setup-intent failed: %s", exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
