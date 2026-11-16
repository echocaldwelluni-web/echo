import re
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


class GoogleAuthResponse(BaseModel):
    url: str


class UserProfile(BaseModel):
    id: str
    email: Optional[str] = None
    phone: Optional[str] = None
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    role: str = "client"


class ContactUpdateRequest(BaseModel):
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=16)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and not re.fullmatch(r"\+[1-9]\d{7,14}", value):
            raise ValueError("Enter a phone number in international format, such as +14155552671.")
        return value


class ContactUpdateResponse(BaseModel):
    profile: UserProfile
    phone_number: Optional[str] = None
    email_confirmation_required: bool = False
    phone_confirmation_required: bool = False


class RefreshRequest(BaseModel):
    refresh_token: str


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(default="", max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class SignupResponse(BaseModel):
    """Either a token pair (signed in straight away) or a confirmation notice."""
    needs_confirmation: bool = False
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_type: str = "bearer"


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
