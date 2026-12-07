"""HTTP client for the Bland AI outbound calling API.

Places a call via POST /v1/calls. The AI brief is passed as `task` — Bland uses
it directly as the agent's instructions for the call. Bland supplies the outbound
number itself, so no "from" number is required.

Docs: https://docs.bland.ai/api-v1/post/calls
Note: Bland's auth header is the raw API key (no "Bearer" prefix).
"""
from typing import Any, Optional

import httpx

from app.core.config import settings

_PATH = "/v1/calls"


class BlandClient:
    def __init__(self, base_url: Optional[str] = None, api_key: Optional[str] = None) -> None:
        self.base_url = (base_url or settings.bland_api_url).rstrip("/")
        self.api_key = api_key or settings.bland_api_key

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    async def send_call(
        self,
        *,
        phone_number: str,
        task: str,
        voice: Optional[str] = None,
        max_duration: Optional[int] = None,
        metadata: Optional[dict] = None,
        first_sentence: Optional[str] = None,
        wait_for_greeting: bool = True,
    ) -> dict[str, Any]:
        """Place an outbound call. Returns Bland's response (dict).

        max_duration caps the call length in minutes (Bland ends it automatically).
        first_sentence is said verbatim once someone answers; wait_for_greeting
        makes the agent let the person speak first instead of talking over the
        pick-up.
        """
        payload: dict[str, Any] = {
            "phone_number": phone_number,
            "task": task,
            "wait_for_greeting": bool(wait_for_greeting),
        }
        if first_sentence:
            payload["first_sentence"] = first_sentence
        if voice:
            payload["voice"] = voice
        if max_duration:
            payload["max_duration"] = max_duration
        if metadata:
            payload["metadata"] = metadata

        headers = {
            "authorization": self.api_key,  # Bland uses the raw key, not Bearer
            "Content-Type": "application/json",
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(f"{self.base_url}{_PATH}", headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()

        # Bland returns HTTP 200 even for logical errors — surface them.
        if isinstance(data, dict) and data.get("status") == "error":
            raise RuntimeError(data.get("message") or "Bland call failed")
        return data

    async def get_call(self, call_id: str) -> dict[str, Any]:
        """Fetch a call's details (status, transcripts, length, …)."""
        headers = {"authorization": self.api_key}
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(f"{self.base_url}/v1/calls/{call_id}", headers=headers)
        resp.raise_for_status()
        return resp.json()

    async def stop_call(self, call_id: str) -> dict[str, Any]:
        """Hang up an active call. Bland ends it and marks it completed."""
        headers = {"authorization": self.api_key}
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(f"{self.base_url}/v1/calls/{call_id}/stop", headers=headers)
        resp.raise_for_status()
        data = resp.json()
        if isinstance(data, dict) and data.get("status") == "error":
            raise RuntimeError(data.get("message") or "Bland could not stop the call")
        return data

    @staticmethod
    def extract_call_id(response: dict[str, Any]) -> Optional[str]:
        return response.get("call_id") or response.get("id")
