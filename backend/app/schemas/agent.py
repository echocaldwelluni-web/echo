"""Schemas for the calling-agent feature."""
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator


class AgentBusiness(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    website: Optional[str] = None
    rating: Optional[str] = None
    callable: bool = False

    @field_validator("rating", mode="before")
    @classmethod
    def _rating_to_str(cls, v):
        # Apify returns rating as a number; the UI treats it as a string.
        return None if v is None else str(v)


class AgentData(BaseModel):
    """What the Agent-mode popup needs: the derived call context + the businesses."""
    call_context: str
    businesses: List[AgentBusiness]
    # False when the stored context predates the latest messages and a refresh
    # is running in the background; the client may re-fetch shortly.
    fresh: bool = True


class AgentInitiateBusiness(BaseModel):
    name: Optional[str] = None
    phone: str
    # Anything specific to this contact (e.g. "ask for Maria", "mention order #42").
    note: Optional[str] = Field(default=None, max_length=600)


class AgentInitiateRequest(BaseModel):
    call_context: str = Field(..., min_length=1)
    businesses: List[AgentInitiateBusiness]


class InitiatedCall(BaseModel):
    name: Optional[str] = None
    phone: str
    call_id: Optional[str] = None
    status: str                 # initiated | failed
    error: Optional[str] = None


class AgentInitiateResponse(BaseModel):
    initiated: int
    failed: int
    calls: List[InitiatedCall]
    message: str


class AgentTestCallRequest(BaseModel):
    call_context: str = Field(..., min_length=1)


class AgentTestCallResponse(BaseModel):
    status: str
    phone_number: str
    call_id: Optional[str] = None
    message: str


class CallTranscriptLine(BaseModel):
    role: str          # "user" | "assistant"
    text: str


class StopCallsRequest(BaseModel):
    call_ids: List[str] = Field(..., min_length=1, max_length=50)


class StoppedCall(BaseModel):
    call_id: str
    stopped: bool
    error: Optional[str] = None


class StopCallsResponse(BaseModel):
    results: List[StoppedCall]
    stopped: int
    failed: int


class CallStatusResponse(BaseModel):
    call_id: str
    status: str                 # queued | ringing | in_progress | completed | failed | …
    completed: bool = False
    transcript: List[CallTranscriptLine] = []
    duration_seconds: Optional[int] = None
    error: Optional[str] = None
