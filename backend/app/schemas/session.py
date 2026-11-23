"""Schemas for chat sessions (the `sessions` table)."""
from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    created_at: Optional[str] = None


class SessionSummary(BaseModel):
    """Lightweight session shape for the sidebar list."""
    id: str
    session_name: str
    status: str = "active"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class SessionDetail(SessionSummary):
    """Full session including its message history and scraped data."""
    chat_history: List[ChatMessage] = Field(default_factory=list)
    scraped_maps: dict = Field(default_factory=dict)


class CreateSessionRequest(BaseModel):
    session_name: Optional[str] = Field(default=None, max_length=200)
    # Optional scrape payload captured at chat-creation time (stored in scraped_maps).
    scraped_maps: Optional[dict] = None












class RenameSessionRequest(BaseModel):
    session_name: str = Field(..., min_length=1, max_length=200)



class SendMessageRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=8000)
    # Where the user is, used only if this message turns out to need a search.
    lat: Optional[float] = None
    lng: Optional[float] = None



class SendMessageResponse(BaseModel):
    message: ChatMessage          # the assistant's reply
    session: SessionSummary       # updated summary (title/updated_at may have changed)

