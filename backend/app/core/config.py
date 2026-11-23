import warnings
from functools import lru_cache
from pathlib import Path
from typing import Optional

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_SUPABASE_BANNED_SUFFIXES = ("/rest/v1", "/auth/v1", "/storage/v1", "/realtime/v1")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Echo"
    debug: bool = False

    # Apify — hosted Google Maps scraping + website content crawling (no Docker).
    apify_token: Optional[str] = Field(default=None, validation_alias="APIFY_TOKEN")
    apify_maps_actor: str = Field(
        default="compass~crawler-google-places",
        validation_alias="APIFY_MAPS_ACTOR",
    )
    apify_website_actor: str = Field(
        default="apify~website-content-crawler",
        validation_alias="APIFY_WEBSITE_ACTOR",
    )

    # Who finds the businesses: "claude" (web search through the Claude API, the
    # default), "places" (Google Places API) or "apify" (hosted Maps scraper).
    research_provider: str = Field(default="claude", validation_alias="RESEARCH_PROVIDER")

    # Google Places API (New) — used when RESEARCH_PROVIDER=places.
    google_places_api_key: Optional[str] = Field(default=None, validation_alias="GOOGLE_PLACES_API_KEY")

    # How business websites are read: "claude" (web fetch through the Claude API,
    # the default), "direct" (fetched by the backend) or "apify" (hosted crawler).
    website_reader: str = Field(default="claude", validation_alias="WEBSITE_READER")

    # Anthropic (Claude) — powers the in-chat business-analysis assistant.
    anthropic_api_key: Optional[str] = Field(default=None, validation_alias="ANTHROPIC_API_KEY")
    anthropic_model: str = Field(default="claude-sonnet-4-6", validation_alias="ANTHROPIC_MODEL")
    # Small, fast model for request parsing and per-website summaries.
    anthropic_fast_model: str = Field(default="claude-haiku-4-5-20251001", validation_alias="ANTHROPIC_FAST_MODEL")
    # Model that does the web research (business lookup, website reading), and how
    # hard it works per request: low = fewer searches and faster answers.
    anthropic_research_model: str = Field(default="claude-opus-5-5", validation_alias="ANTHROPIC_RESEARCH_MODEL")
    anthropic_research_effort: str = Field(default="low", validation_alias="ANTHROPIC_RESEARCH_EFFORT")

    # Bland AI — outbound voice-calling agent (provides the from-number itself).
    bland_api_key: Optional[str] = Field(default=None, validation_alias="BLAND_API_KEY")
    bland_api_url: str = Field(default="https://api.bland.ai", validation_alias="BLAND_API_URL")
    bland_voice: Optional[str] = Field(default=None, validation_alias="BLAND_VOICE")
    # Hard cap on how long any call can run, in minutes.
    bland_max_call_minutes: int = Field(default=1, validation_alias="BLAND_MAX_CALL_MINUTES")

    # Stripe — card-on-file before the calling agent can run.
    stripe_secret_key: Optional[str] = Field(default=None, validation_alias="STRIPE_SECRET_KEY")
    stripe_publishable_key: Optional[str] = Field(default=None, validation_alias="STRIPE_PUBLISHABLE_KEY")

    # Path to the frontend folder (used for production static serving)
    frontend_path: Path = Field(
        default=Path(__file__).resolve().parent.parent.parent.parent / "frontend",
        validation_alias="FRONTEND_PATH",
    )

    # Public URLs — used for CORS headers and OAuth redirect construction
    frontend_url: str = Field(default="http://localhost:5173", validation_alias="FRONTEND_URL")
    public_api_url: str = Field(default="http://localhost:8000", validation_alias="PUBLIC_API_URL")

    # Scrape job polling
    poll_interval_seconds: int = 5
    poll_timeout_seconds: int = 360

    # Email sign-up: when False (default) new accounts are confirmed on the spot
    # and signed in immediately. When True, Supabase sends a confirmation email
    # and the user signs in after clicking it.
    signup_requires_email_confirmation: bool = Field(
        default=False, validation_alias="SIGNUP_REQUIRES_EMAIL_CONFIRMATION"
    )

    # Supabase — required for auth, optional for everything else
    supabase_url: Optional[str] = None
    supabase_service_role_key: Optional[str] = None
    supabase_anon_key: Optional[str] = None
    database_url: Optional[str] = None

    @field_validator("supabase_url", mode="before")
    @classmethod
    def _clean_supabase_url(cls, v: Optional[str]) -> Optional[str]:
        if not v:
            return v
        # Strip trailing slashes
        v = v.rstrip("/")
        # Warn loudly if the user included a path segment — it will break every SDK call
        for suffix in _SUPABASE_BANNED_SUFFIXES:
            if suffix in v:
                warnings.warn(
                    f"SUPABASE_URL appears to include an API path ({suffix!r}). "
                    "It must be the bare project URL, e.g. "
                    "'https://your-ref.supabase.co'. "
                    "Stripping the path now, but please fix your .env.",
                    stacklevel=2,
                )
                v = v[: v.index(suffix)]
                break
        return v.rstrip("/")

    @property
    def supabase_enabled(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)

    @property
    def oauth_callback_url(self) -> str:
        """Frontend URL Supabase redirects to after OAuth. Must be in Supabase's allowed list."""
        return f"{self.frontend_url}/auth/callback"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
