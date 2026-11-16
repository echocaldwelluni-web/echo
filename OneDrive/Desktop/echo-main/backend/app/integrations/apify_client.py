"""Thin async client for the Apify REST API.

Runs actors, polls run status, and reads dataset items (including while a run is
still in progress, which is what lets us stream results in). No Docker, no local
services — everything is a hosted API call.
"""
from typing import Any, Optional

import httpx

from app.core.config import settings

_BASE = "https://api.apify.com/v2"

# Terminal Apify run statuses.
TERMINAL = {"SUCCEEDED", "FAILED", "TIMED-OUT", "ABORTED"}


class ApifyClient:
    def __init__(self, token: Optional[str] = None) -> None:
        self.token = token or settings.apify_token

    @property
    def configured(self) -> bool:
        return bool(self.token)

    async def start_actor(self, actor_id: str, run_input: dict) -> dict[str, Any]:
        """Start an actor run (async). Returns the run object (id, defaultDatasetId, status)."""
        # Actor ids use `~` instead of `/` in the REST path (e.g. compass~crawler-google-places).
        url = f"{_BASE}/acts/{actor_id}/runs"
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, params={"token": self.token}, json=run_input)
        resp.raise_for_status()
        return resp.json()["data"]

    async def get_run(self, run_id: str) -> dict[str, Any]:
        url = f"{_BASE}/actor-runs/{run_id}"
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(url, params={"token": self.token})
        resp.raise_for_status()
        return resp.json()["data"]

    async def get_dataset_items(self, dataset_id: str, limit: Optional[int] = None) -> list[dict]:
        """Fetch dataset items (works mid-run for streaming)."""
        params: dict[str, Any] = {"token": self.token, "clean": "true"}
        if limit:
            params["limit"] = limit
        url = f"{_BASE}/datasets/{dataset_id}/items"
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(url, params=params)
        resp.raise_for_status()
        data = resp.json()
        return data if isinstance(data, list) else []
