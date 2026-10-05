"""Schemas for the client profile and onboarding flow."""
from datetime import date
from typing import Optional

from pydantic import BaseModel, Field, field_validator


class ClientProfile(BaseModel):
    """Full client record returned to the frontend."""
    id: str
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    country: Optional[str] = None
    date_of_birth: Optional[date] = None
    phone_number: Optional[str] = None
    # True when every onboarding-required field is filled in.
    onboarding_complete: bool = False


class ClientOnboardingUpdate(BaseModel):
    """Payload submitted from the onboarding modal. All fields required."""
    address: str = Field(..., max_length=255)
    city: str = Field(..., max_length=120)
    state: str = Field(..., max_length=120)
    zip_code: str = Field(..., max_length=20)
    country: str = Field(..., max_length=120)
    date_of_birth: date
    phone_number: str = Field(..., max_length=30)

    @field_validator("address", "city", "state", "zip_code", "country", "phone_number")
    @classmethod
    def _not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("This field is required")
        return v

    @field_validator("date_of_birth")
    @classmethod
    def _not_future(cls, v: date) -> date:
        from datetime import date as _date
        if v > _date.today():
            raise ValueError("Date of birth cannot be in the future")
        return v
