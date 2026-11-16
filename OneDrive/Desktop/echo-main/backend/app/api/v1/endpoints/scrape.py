"""Async Google Maps scraping endpoints.

The client submits a job (returns immediately) then polls the status endpoint
until the scrape finishes. Both require authentication.
"""
from fastapi import APIRouter, Depends

from app.api.deps import get_scrape_service
from app.core.security import get_current_user
from app.schemas.scrape import (
    ScrapeJobCreated,
    ScrapeRequest,
    ScrapeStatusResponse,
)
from app.services.scrape_service import ScrapeService

router = APIRouter(prefix="/scrape", tags=["scrape"])


@router.post("", response_model=ScrapeJobCreated)
async def start_scrape(
    req: ScrapeRequest,
    service: ScrapeService = Depends(get_scrape_service),
    _user=Depends(get_current_user),
) -> ScrapeJobCreated:
    """Submit a scrape job; returns a job_id to poll."""
    job_id = await service.start_scrape(req)
    return ScrapeJobCreated(job_id=job_id)


@router.get("/{job_id}", response_model=ScrapeStatusResponse)
async def scrape_status(
    job_id: str,
    service: ScrapeService = Depends(get_scrape_service),
    _user=Depends(get_current_user),
) -> ScrapeStatusResponse:
    """Poll a scrape job; returns results once status is 'done'."""
    return await service.get_status(job_id)
