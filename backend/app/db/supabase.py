from functools import lru_cache
from typing import TYPE_CHECKING, Optional

from app.core.config import settings

if TYPE_CHECKING:
    from supabase import Client


@lru_cache
def get_supabase_client() -> Optional["Client"]:
    """Return a Supabase client when credentials are configured."""
    if not settings.supabase_enabled:
        return None

    from supabase import create_client

    return create_client(settings.supabase_url, settings.supabase_service_role_key)
