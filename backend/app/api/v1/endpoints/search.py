"""Conversational search endpoint — replaces the map/scrape modal."""
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.db.supabase import get_supabase_client
from app.services import search_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/search", tags=["search"])


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=1)
    lat: Optional[float] = None
    lng: Optional[float] = None


@router.post("")
async def run_search(body: SearchRequest, current_user=Depends(get_current_user)):
    """Parse the request, scrape matching businesses, and open a chat session.

    Returns {needs_location: true} when the request names no place and no
    coordinates were provided — the client should then request geolocation.
    """
    supabase = get_supabase_client()
    if not supabase:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Auth not configured")
    try:
        return await search_service.run_search(
            supabase, current_user, body.query, body.lat, body.lng
        )
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        logger.error("search failed: %s", exc)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Search failed: {exc}")
