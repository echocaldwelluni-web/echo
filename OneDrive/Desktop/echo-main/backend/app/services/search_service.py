"""Conversational search: turn a natural-language request into a scraped,
analyzed chat session — no map UI.

Flow: parse the request → scrape Google Maps (named location, or the user's
coords) → create a session with the results → start the website crawl.
"""
import logging
from datetime import datetime, timezone

from app.services import assistant_service, session_service, website_service
from app.services.scrape_service import ScrapeService

logger = logging.getLogger(__name__)


async def run_search(supabase, auth_user, query: str, lat=None, lng=None) -> dict:
    """Returns {needs_location: True} if we can't locate the search; otherwise
    creates a session and returns its id + summary."""
    parsed = assistant_service.parse_search_query(query)
    keyword = parsed["keyword"]
    location = parsed["location"]

    # No place in the request and no coordinates → ask the client for location.
    if not location and (lat is None or lng is None):
        return {"needs_location": True}

    results = await ScrapeService().run_search_scrape(
        keyword=keyword, location=location, lat=lat, lng=lng
    )

    scraped_maps = {
        "keyword": keyword,
        "location": location,
        "intent": parsed.get("intent"),
        "lat": lat,
        "lng": lng,
        "result_count": len(results),
        "results": results,
        "query": query,
        "scraped_at": _now(),
    }

    session_name = (query or keyword).strip()[:80]
    session = await _to_thread(
        session_service.create_session, supabase, auth_user, session_name, scraped_maps
    )

    # Kick off website crawling in the background.
    try:
        await website_service.start_crawl(supabase, auth_user, session.id)
    except Exception as exc:
        logger.error("crawl start failed after search for %s: %s", session.id, exc)

    return {
        "needs_location": False,
        "session_id": session.id,
        "session_name": session.session_name,
        "keyword": keyword,
        "location": location,
        "result_count": len(results),
    }


async def _to_thread(fn, *args):
    import asyncio
    return await asyncio.to_thread(fn, *args)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()
