"""Client profile + onboarding endpoints."""
import asyncio
import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user
from app.db.supabase import get_supabase_client
from app.schemas.client import ClientOnboardingUpdate, ClientProfile
from app.services import client_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/client", tags=["client"])


def _require_supabase():
    supabase = get_supabase_client()
    if not supabase:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth not configured",
        )
    return supabase


@router.get("/profile", response_model=ClientProfile)
async def get_profile(current_user=Depends(get_current_user)):
    """Return the current user's client profile, including onboarding status."""
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            client_service.get_client_profile, supabase, current_user
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))


@router.put("/onboarding", response_model=ClientProfile)
async def complete_onboarding(
    body: ClientOnboardingUpdate,
    current_user=Depends(get_current_user),
):
    """Save the onboarding details and return the updated profile."""
    supabase = _require_supabase()
    try:
        return await asyncio.to_thread(
            client_service.complete_onboarding, supabase, current_user, body
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except Exception as exc:
        logger.error("onboarding update failed for %s: %s", getattr(current_user, "email", "?"), exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save onboarding information",
        )
