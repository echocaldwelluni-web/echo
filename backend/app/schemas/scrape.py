from typing import Any, List, Literal

from pydantic import BaseModel, field_validator


class ScrapeRequest(BaseModel):
    lat: float
    lng: float
    keyword: str = "lawyers"
    radius_km: float = 10.0
    zoom: int = 15
    depth: int = 1
    # fast_mode OFF: gosom visits each business one at a time and appends it to the
    # CSV as it goes, which is what lets us stream results into the UI one by one.
    # (fast_mode=true returns everything at once — faster, but nothing to stream.)
    fast_mode: bool = False
    lang: str = "en"
    max_time_seconds: int = 180

    @field_validator("lat")
    @classmethod
    def validate_lat(cls, v: float) -> float:
        if not -90 <= v <= 90:
            raise ValueError("lat must be between -90 and 90")
        return v

    @field_validator("lng")
    @classmethod
    def validate_lng(cls, v: float) -> float:
        if not -180 <= v <= 180:
            raise ValueError("lng must be between -180 and 180")
        return v

    @field_validator("zoom")
    @classmethod
    def validate_zoom(cls, v: int) -> int:
        if not 1 <= v <= 21:
            raise ValueError("zoom must be between 1 and 21")
        return v

    @field_validator("keyword")
    @classmethod
    def validate_keyword(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("keyword is required")
        return v


class ScrapeJobCreated(BaseModel):
    """Returned immediately after submitting a scrape — the client then polls status."""
    job_id: str
    status: Literal["running"] = "running"


class ScrapeStatusResponse(BaseModel):
    """Polled by the client until status is 'done' or 'failed'."""
    job_id: str
    status: Literal["running", "done", "failed"]
    result_count: int = 0
    results: List[dict] = []


# Kept for the synchronous one-shot endpoint / backwards compatibility.
class ScrapeResponse(BaseModel):
    job_id: str
    status: str
    result_count: int
    results: List[dict[str, Any]]
    keyword: str
    geo_coordinates: str
    elapsed_seconds: float
