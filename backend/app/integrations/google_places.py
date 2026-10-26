"""Google Places API (New) text search.

One HTTPS call returns up to 10 businesses with name, address, phone, website,
rating and review count in well under a second. Used for the business lookup
whenever GOOGLE_PLACES_API_KEY is set; the Apify scraper remains the fallback.
"""
from typing import Any, Optional

import httpx

from app.core.config import settings

_URL = "https://places.googleapis.com/v1/places:searchText"
_FIELDS = ",".join([
    "places.id",
    "places.displayName",
    "places.primaryTypeDisplayName",
    "places.formattedAddress",
    "places.internationalPhoneNumber",
    "places.nationalPhoneNumber",
    "places.websiteUri",
    "places.rating",
    "places.userRatingCount",
    "places.location",
    "places.currentOpeningHours.openNow",
    "places.regularOpeningHours.weekdayDescriptions",
])


class GooglePlacesClient:
    def __init__(self, api_key: Optional[str] = None) -> None:
        self.api_key = api_key or settings.google_places_api_key

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    async def search(
        self,
        keyword: str,
        *,
        location: Optional[str] = None,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        limit: int = 10,
        radius_m: int = 8000,
    ) -> list[dict]:
        """Text search; a named place goes in the query, coordinates become a bias."""
        text = f"{keyword} in {location}" if location else keyword
        body: dict[str, Any] = {
            "textQuery": text,
            "maxResultCount": max(1, min(limit, 20)),
            "languageCode": "en",
        }
        if lat is not None and lng is not None:
            body["locationBias"] = {
                "circle": {"center": {"latitude": lat, "longitude": lng}, "radius": radius_m}
            }
        headers = {
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": _FIELDS,
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(_URL, json=body, headers=headers)
        if resp.status_code >= 400:
            detail = resp.json().get("error", {}).get("message", resp.text) if resp.content else resp.text
            raise RuntimeError(f"Google Places error {resp.status_code}: {detail}")
        return [map_place(p) for p in resp.json().get("places", [])][:limit]


def map_place(p: dict) -> dict:
    """Map a Places (New) result onto the shape the rest of the app expects."""
    loc = p.get("location") or {}
    phone = (p.get("internationalPhoneNumber") or p.get("nationalPhoneNumber") or "").strip()
    hours = (p.get("regularOpeningHours") or {}).get("weekdayDescriptions") or []
    return {
        "place_id": p.get("id"),
        "title": (p.get("displayName") or {}).get("text"),
        "category": (p.get("primaryTypeDisplayName") or {}).get("text"),
        "address": p.get("formattedAddress"),
        "phone": phone.replace(" ", "").replace("-", "") if phone.startswith("+") else phone or None,
        "website": p.get("websiteUri"),
        "review_rating": p.get("rating"),
        "review_count": p.get("userRatingCount"),
        "lat": loc.get("latitude"),
        "lng": loc.get("longitude"),
        "open_now": (p.get("currentOpeningHours") or {}).get("openNow"),
        "hours": hours[:7] or None,
    }
