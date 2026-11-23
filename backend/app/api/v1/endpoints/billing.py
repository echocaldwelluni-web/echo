"""Stripe billing endpoints — payment-method status + card setup."""
import asyncio
import logging

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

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


class DefaultCardRequest(BaseModel):
    payment_method_id: str = Field(..., min_length=1)


class CardUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, max_length=120)
    exp_month: Optional[int] = Field(default=None, ge=1, le=12)
    exp_year: Optional[int] = Field(default=None, ge=2024, le=2100)


def _run(fn, *args, **kwargs):
    async def go():
        try:
            return await asyncio.to_thread(fn, *args, **kwargs)
        except LookupError as exc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        except Exception as exc:
            logger.error("billing call failed: %s", exc)
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))
    return go()


@router.get("/status")
async def billing_status(current_user=Depends(get_current_user)):
    """Whether a card is on file, and which one (brand, last four, expiry, name)."""
    supabase = _require_supabase()
    return await _run(stripe_service.get_payment_method, supabase, current_user)


@router.post("/default")
async def set_default_card(body: DefaultCardRequest, current_user=Depends(get_current_user)):
    """After a card is saved, make it the one on file (older cards are removed)."""
    supabase = _require_supabase()
    return await _run(stripe_service.set_default_payment_method, supabase, current_user, body.payment_method_id)


@router.patch("/card")
async def update_card(body: CardUpdateRequest, current_user=Depends(get_current_user)):
    """Edit the name or expiry on the saved card."""
    supabase = _require_supabase()
    return await _run(
        stripe_service.update_payment_method, supabase, current_user,
        name=body.name, exp_month=body.exp_month, exp_year=body.exp_year,
    )


@router.delete("/card")
async def remove_card(current_user=Depends(get_current_user)):
    """Remove the saved card."""
    supabase = _require_supabase()
    return await _run(stripe_service.remove_payment_method, supabase, current_user)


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
