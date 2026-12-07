"""Google Maps scraping via the Apify hosted API (no Docker).

Runs the Apify Google Maps actor, then polls the run — reading dataset items as
they arrive so results still stream into the UI one by one.
"""
import asyncio
import logging
import urllib.parse
from typing import Any, Optional

from app.core.config import settings
from app.integrations.apify_client import TERMINAL, ApifyClient
from app.integrations.claude_research import ClaudeResearch
from app.integrations.google_places import GooglePlacesClient
from app.schemas.scrape import ScrapeRequest, ScrapeStatusResponse

logger = logging.getLogger(__name__)

# Cap on businesses returned per scrape (Apify enforces this server-side too).
MAX_RESULTS = 10
_POLL_INTERVAL = 1.5
_MAX_POLLS = 60  # ~90s ceiling after the initial wait
# Apify holds the start request open this long; most Maps runs finish inside it.
_RUN_WAIT_S = 45


class ScrapeService:
    def __init__(self, client: Optional[ApifyClient] = None, places: Optional[GooglePlacesClient] = None) -> None:
        self.apify = client or ApifyClient()
        self.places = places or GooglePlacesClient()

    def _build_input(self, req: ScrapeRequest) -> dict[str, Any]:
        # A Google Maps search URL centered on the exact lat/lng/zoom the user picked.
        search_url = (
            f"https://www.google.com/maps/search/{urllib.parse.quote(req.keyword)}/"
            f"@{req.lat},{req.lng},{req.zoom}z"
        )
        return {
            "startUrls": [{"url": search_url}],
            "maxCrawledPlacesPerSearch": MAX_RESULTS,
            "language": req.lang,
            "skipClosedPlaces": True,
            "scrapeReviewsPersonalData": False,
            "maxReviews": 0,
            "maxImages": 0,
        }

    async def start_scrape(self, req: ScrapeRequest) -> str:
        """Start an Apify run and return its id (used as the job id)."""
        if not self.apify.configured:
            raise ValueError("Apify isn't configured. Set APIFY_TOKEN in the backend .env.")
        run = await self.apify.start_actor(settings.apify_maps_actor, self._build_input(req))
        return run["id"]

    async def run_search_scrape(
        self,
        *,
        keyword: str,
        location: Optional[str] = None,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        limit: int = MAX_RESULTS,
    ) -> list[dict]:
        """Run a Maps scrape to completion for a natural-language search.

        Uses a named location if given; otherwise centers on the user's coords.
        `limit` trims the run (a quick call only needs the top match).
        Returns the mapped, capped results.

        Apify (the default) runs a hosted Google Maps scraper and returns the
        listing details: name, phone, address, rating, hours, website.
        """
        limit = max(1, min(limit, MAX_RESULTS))

        if settings.research_provider == "claude":
            research = ClaudeResearch()
            if not research.configured:
                raise ValueError("Set ANTHROPIC_API_KEY so Claude can look up businesses.")
            if not location and (lat is None or lng is None):
                raise ValueError("A location is required (none in the request and no coordinates).")
            return await asyncio.to_thread(
                research.find_businesses, keyword, location=location, lat=lat, lng=lng, limit=limit
            )

        if settings.research_provider == "places" and self.places.configured:
            if not location and (lat is None or lng is None):
                raise ValueError("A location is required (none in the request and no coordinates).")
            return await self.places.search(keyword, location=location, lat=lat, lng=lng, limit=limit)

        if not self.apify.configured:
            raise ValueError("Apify isn't configured. Set APIFY_TOKEN in the backend .env.")

        if location:
            run_input = {
                "searchStringsArray": [keyword],
                "locationQuery": location,
                "maxCrawledPlacesPerSearch": limit,
                "language": "en",
                "skipClosedPlaces": True,
                "maxReviews": 0,
                "maxImages": 0,
            }
        elif lat is not None and lng is not None:
            url = (
                f"https://www.google.com/maps/search/{urllib.parse.quote(keyword)}/"
                f"@{lat},{lng},13z"
            )
            run_input = {
                "startUrls": [{"url": url}],
                "maxCrawledPlacesPerSearch": limit,
                "language": "en",
                "skipClosedPlaces": True,
                "maxReviews": 0,
                "maxImages": 0,
            }
        else:
            raise ValueError("A location is required (none in the request and no coordinates).")

        run = await self.apify.start_actor(settings.apify_maps_actor, run_input, wait_s=_RUN_WAIT_S)
        run_id, dataset_id = run["id"], run.get("defaultDatasetId")

        if run.get("status") not in TERMINAL:
            for _ in range(_MAX_POLLS):
                info = await self.apify.get_run(run_id)
                if info.get("status") in TERMINAL:
                    break
                await asyncio.sleep(_POLL_INTERVAL)

        items = await self.apify.get_dataset_items(dataset_id, limit=limit) if dataset_id else []
        return [_map_place(p) for p in items][:limit]

    async def get_status(self, job_id: str) -> ScrapeStatusResponse:
        """Return run status + whatever places have been scraped so far."""
        run = await self.apify.get_run(job_id)
        status = run.get("status", "")
        dataset_id = run.get("defaultDatasetId")

        results: list[dict] = []
        if dataset_id:
            items = await self.apify.get_dataset_items(dataset_id, limit=MAX_RESULTS)
            results = [_map_place(p) for p in items][:MAX_RESULTS]

        if status == "SUCCEEDED":
            return ScrapeStatusResponse(job_id=job_id, status="done",
                                        result_count=len(results), results=results)
        if status in TERMINAL:  # FAILED / TIMED-OUT / ABORTED
            return ScrapeStatusResponse(job_id=job_id, status="failed",
                                        result_count=len(results), results=results)
        # READY / RUNNING — stream partial results.
        return ScrapeStatusResponse(job_id=job_id, status="running",
                                    result_count=len(results), results=results)


def _map_place(p: dict) -> dict:
    """Map an Apify Google Maps place onto the shape the frontend/table expects."""
    return {
        "title": p.get("title"),
        "category": p.get("categoryName"),
        "address": p.get("address"),
        # phoneUnformatted is E.164 — prefer it, since this is the number we dial.
        "phone": p.get("phoneUnformatted") or p.get("phone"),
        "website": p.get("website"),
        "review_rating": p.get("totalScore"),
        "review_count": p.get("reviewsCount"),
        "lat": (p.get("location") or {}).get("lat"),
        "lng": (p.get("location") or {}).get("lng"),
        # Listing details that used to come from reading the website.
        "hours": [
            f"{h.get('day')}: {h.get('hours')}"
            for h in (p.get("openingHours") or [])
            if isinstance(h, dict) and h.get("day") and h.get("hours")
        ] or None,
        "description": p.get("description") or None,
        "price": p.get("price") or None,
        "temporarily_closed": bool(p.get("temporarilyClosed")) or None,
    }
