"""Google OAuth (implicit flow) helpers and user sync.

Supabase's /auth/v1/authorize endpoint manages PKCE and the OAuth `state`
internally — any code_challenge/state we pass is ignored. So we use the implicit
flow: Supabase redirects back to the frontend with the tokens in the URL fragment
(#access_token=...&refresh_token=...). The frontend reads them directly; no
server-side code exchange or verifier storage is needed.
"""
import urllib.parse
from datetime import datetime, timezone

from app.core.config import settings


def generate_google_oauth_url() -> str:
    """Build the Supabase Google OAuth URL (implicit flow). Returns the URL."""
    # redirect_to must be present in Supabase's Auth → URL Configuration allowlist.
    encoded_redirect = urllib.parse.quote(settings.oauth_callback_url, safe="")

    # apikey (anon key) is required by Supabase's /auth/v1/authorize endpoint.
    # No code_challenge → Supabase returns tokens in the URL fragment (implicit flow).
    return (
        f"{settings.supabase_url}/auth/v1/authorize"
        f"?apikey={settings.supabase_anon_key}"
        f"&provider=google"
        f"&redirect_to={encoded_redirect}"
    )


def sync_user(supabase, auth_user) -> dict:
    """Create or update the user record in the custom users table. Returns the user row."""
    # Use the Google provider identity ID as google_id when available
    google_id = str(auth_user.id)
    if auth_user.identities:
        for identity in auth_user.identities:
            if getattr(identity, "provider", None) == "google":
                google_id = str(identity.id)
                break

    metadata = auth_user.user_metadata or {}
    now = datetime.now(timezone.utc).isoformat()

    existing = supabase.table("users").select("*").eq("google_id", google_id).execute()
    if existing.data:
        supabase.table("users").update({
            "last_login": now,
            "updated_at": now,
            # Refresh picture in case it changed in Google account
            "profile_picture_url": metadata.get("avatar_url") or metadata.get("picture"),
        }).eq("google_id", google_id).execute()
        return existing.data[0]

    # First login — derive name fields from Google metadata
    given_name = (metadata.get("given_name") or "").strip()
    family_name = (metadata.get("family_name") or "").strip()
    if not given_name and not family_name:
        full = (metadata.get("full_name") or metadata.get("name") or "").strip()
        parts = full.split(" ", 1)
        given_name = parts[0]
        family_name = parts[1] if len(parts) > 1 else ""


    # Auto-create a clients row so the FK constraint is satisfied
    client_result = supabase.table("clients").insert({
        "first_name": given_name or "Unknown",
        "last_name": family_name or "User",
    }).execute()
    if not client_result.data:
        raise RuntimeError(f"clients insert returned no data — check Supabase RLS/permissions: {client_result}")


    client_id = client_result.data[0]["id"]


    user_result = supabase.table("users").insert({
        "email": auth_user.email,
        "role": "client",
        "client_id": client_id,
        "admin_id": None,
        "google_id": google_id,
        "auth_provider": "google",
        "profile_picture_url": metadata.get("avatar_url") or metadata.get("picture"),
        "email_verified": True,
        "is_active": True,
        "last_login": now,
    }).execute()


    if not user_result.data:
        raise RuntimeError(f"users insert returned no data — check Supabase RLS/permissions: {user_result}")


    return user_result.data[0]
