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


class AuthError(Exception):
    """A user-facing auth failure (wrong password, email taken, ...)."""


def _auth_client():
    """A throwaway client on the anon key for password sign-in/sign-up.

    Kept separate from the cached service-role client so a user's session
    never replaces the service-role credentials used for table access.
    """
    from supabase import ClientOptions, create_client

    return create_client(
        settings.supabase_url,
        settings.supabase_anon_key,
        options=ClientOptions(auto_refresh_token=False, persist_session=False),
    )


def _friendly(exc: Exception) -> str:
    msg = str(getattr(exc, "message", None) or exc)
    low = msg.lower()
    if "already" in low and "registered" in low or "already exists" in low or "already been registered" in low:
        return "An account with that email already exists. Try signing in."
    if "invalid login credentials" in low or "invalid_credentials" in low:
        return "That email and password don't match."
    if "email not confirmed" in low:
        return "Please confirm your email first, then sign in."
    if "password" in low and ("weak" in low or "at least" in low):
        return "Choose a stronger password (at least 8 characters)."
    if "rate limit" in low or "too many" in low:
        return "Too many attempts. Please wait a minute and try again."
    return msg or "Sign-in failed."


def sign_up_with_password(service_client, email: str, password: str, full_name: str) -> dict:
    """Create an email/password account and return tokens or a confirmation flag."""
    metadata = {"full_name": full_name} if full_name else {}

    if settings.signup_requires_email_confirmation:
        try:
            res = _auth_client().auth.sign_up(
                {"email": email, "password": password, "options": {"data": metadata}}
            )
        except Exception as exc:
            raise AuthError(_friendly(exc)) from exc
        if res.session:
            return {
                "needs_confirmation": False,
                "access_token": res.session.access_token,
                "refresh_token": res.session.refresh_token,
            }
        return {"needs_confirmation": True}

    # Default: confirm on the spot with the service role, then sign in.
    try:
        service_client.auth.admin.create_user(
            {"email": email, "password": password, "email_confirm": True, "user_metadata": metadata}
        )
    except Exception as exc:
        raise AuthError(_friendly(exc)) from exc
    tokens = sign_in_with_password(email, password)
    return {"needs_confirmation": False, **tokens}


def sign_in_with_password(email: str, password: str) -> dict:
    try:
        res = _auth_client().auth.sign_in_with_password({"email": email, "password": password})
    except Exception as exc:
        raise AuthError(_friendly(exc)) from exc
    if not res.session:
        raise AuthError("Sign-in failed.")
    return {"access_token": res.session.access_token, "refresh_token": res.session.refresh_token}


def generate_google_oauth_url() -> str:
    """Build the Supabase Google OAuth URL (implicit flow). Returns the URL."""
    # redirect_to must be present in Supabase's Auth → URL Configuration allowlist.
    encoded_redirect = urllib.parse.quote(settings.oauth_callback_url, safe="")

    # apikey (anon key) is required by Supabase's /auth/v1/authorize endpoint.
    # No code_challenge → Supabase returns tokens in the URL fragment (implicit flow).
    # prompt=select_account is forwarded to Google so it always shows the
    # account chooser instead of silently reusing the last signed-in account.
    return (
        f"{settings.supabase_url}/auth/v1/authorize"
        f"?apikey={settings.supabase_anon_key}"
        f"&provider=google"
        f"&redirect_to={encoded_redirect}"
        f"&prompt=select_account"
    )


def sync_user(supabase, auth_user) -> dict:
    """Create or update the user record in the custom users table. Returns the user row."""
    # Google sign-ins carry a provider identity; email sign-ups do not.
    google_id = None
    provider = "email"
    if auth_user.identities:
        for identity in auth_user.identities:
            if getattr(identity, "provider", None) == "google":
                google_id = str(identity.id)
                provider = "google"
                break

    metadata = auth_user.user_metadata or {}
    now = datetime.now(timezone.utc).isoformat()
    picture = metadata.get("avatar_url") or metadata.get("picture")

    existing = supabase.table("users").select("*").eq("email", auth_user.email).execute()
    if not existing.data and google_id:
        existing = supabase.table("users").select("*").eq("google_id", google_id).execute()
    if existing.data:
        row = existing.data[0]
        update = {"last_login": now, "updated_at": now}
        if picture:
            update["profile_picture_url"] = picture
        if google_id and not row.get("google_id"):
            update["google_id"] = google_id
            update["auth_provider"] = "google"
        supabase.table("users").update(update).eq("id", row["id"]).execute()
        return row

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
        "auth_provider": provider,
        "profile_picture_url": picture,
        "email_verified": bool(getattr(auth_user, "email_confirmed_at", None)),
        "is_active": True,
        "last_login": now,
    }).execute()


    if not user_result.data:
        raise RuntimeError(f"users insert returned no data — check Supabase RLS/permissions: {user_result}")


    return user_result.data[0]
