"""Google OAuth endpoints via Supabase Auth (implicit flow).

Flow:
  1. GET  /auth/google   → returns {url}. Frontend navigates to it.
  2. Supabase → Google → Supabase → redirects to the FRONTEND /auth/callback
     with #access_token=...&refresh_token=... in the URL fragment.
  3. Frontend reads the tokens from the fragment and stores them.
  4. POST /auth/sync      → frontend calls this once (with the Bearer token) so the
     backend can create/update the matching row in the users table.
  5. GET  /auth/me        → returns the current user profile (requires Bearer token).

Email/password:
  POST /auth/signup {email, password, full_name} → tokens (or needs_confirmation)
  POST /auth/login  {email, password}            → tokens
  Both are followed by POST /auth/sync from the frontend, exactly like OAuth.
  6. POST /auth/refresh   → exchanges a refresh token for a new pair.
  7. POST /auth/logout    → signals logout (client discards tokens).
"""
import asyncio
import logging

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import settings
from app.core.security import get_current_user
from app.db.supabase import get_supabase_client
from app.schemas.auth import (
    GoogleAuthResponse,
    ContactUpdateRequest,
    ContactUpdateResponse,
    LoginRequest,
    RefreshRequest,
    SignupRequest,
    SignupResponse,
    TokenResponse,
    UserProfile,
)
from app.services import client_service
from app.services import auth_service
from app.services.auth_service import AuthError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])


def _profile_from_user(auth_user) -> UserProfile:
    metadata = auth_user.user_metadata or {}
    return UserProfile(
        id=str(auth_user.id),
        email=auth_user.email,
        phone=getattr(auth_user, "phone", None),
        full_name=metadata.get("full_name") or metadata.get("name"),
        avatar_url=metadata.get("avatar_url") or metadata.get("picture"),
        role="client",
    )


@router.get("/google", response_model=GoogleAuthResponse)
async def google_login():
    """Returns the Google OAuth URL the frontend should navigate to."""
    if not settings.supabase_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth not configured — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY",
        )
    if not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth not configured — set SUPABASE_ANON_KEY",
        )
    return {"url": auth_service.generate_google_oauth_url()}


def _require_auth():
    if not settings.supabase_enabled or not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth not configured — set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY",
        )
    return get_supabase_client()


@router.post("/signup", response_model=SignupResponse)
async def signup(body: SignupRequest):
    """Create an email/password account. Returns tokens, or a confirmation notice."""
    supabase = _require_auth()
    try:
        return await asyncio.to_thread(
            auth_service.sign_up_with_password, supabase, body.email, body.password, body.full_name
        )
    except AuthError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    """Sign in with email and password."""
    _require_auth()
    try:
        tokens = await asyncio.to_thread(auth_service.sign_in_with_password, body.email, body.password)
    except AuthError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc))
    return TokenResponse(**tokens)


@router.post("/sync", response_model=UserProfile)
async def sync_session(current_user=Depends(get_current_user)):
    """Create/update the user's row in the custom users table after login.

    The frontend calls this once, right after it stores the tokens from the
    OAuth redirect. The Bearer token proves the user is authenticated.
    """
    supabase = get_supabase_client()
    if not supabase:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Auth not configured")

    try:
        await asyncio.to_thread(auth_service.sync_user, supabase, current_user)
    except Exception as exc:
        logger.error("sync_user failed for %s: %s", getattr(current_user, "email", "?"), exc)

    return _profile_from_user(current_user)


@router.get("/me", response_model=UserProfile)
async def get_me(current_user=Depends(get_current_user)):
    """Returns the currently authenticated user's profile."""
    return _profile_from_user(current_user)


@router.patch("/contact", response_model=ContactUpdateResponse)
async def update_contact(
    body: ContactUpdateRequest,
    current_user=Depends(get_current_user),
):
    """Request an update to the authenticated user's email address or phone number."""
    supabase = _require_auth()
    provided = body.model_fields_set
    if not provided:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide an email address or phone number to update",
        )
    updates = {}

    if "email" in provided:
        if body.email is None:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Email address cannot be empty")
        requested_email = str(body.email)
        if requested_email.casefold() != (getattr(current_user, "email", "") or "").casefold():
            updates["email"] = requested_email

    if "phone" in provided:
        if body.phone is None:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Phone number cannot be empty")
        updates["phone"] = body.phone

    if not updates:
        return ContactUpdateResponse(profile=_profile_from_user(current_user))

    try:
        response = await asyncio.to_thread(
            supabase.auth.admin.update_user_by_id,
            str(current_user.id),
            updates,
        )
    except Exception as exc:
        logger.error("contact update failed for user %s: %s", current_user.id, exc)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to update contact information. Check the email or phone number and try again.",
        )

    updated_user = getattr(response, "user", None) or current_user
    client_profile = None
    if "phone" in updates:
        try:
            client_profile = await asyncio.to_thread(
                client_service.update_phone_number,
                supabase,
                current_user,
                updates["phone"],
            )
        except LookupError as exc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
        except Exception as exc:
            logger.error("client phone update failed for user %s: %s", current_user.id, exc)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="The account phone number could not be saved. Please try again.",
            )

    updated_email = getattr(updated_user, "email", None)
    user_record_updates = {}
    if "phone" in updates:
        user_record_updates["phone_number"] = updates["phone"]
    if "email" in updates and updated_email == updates["email"]:
        user_record_updates["email"] = updated_email

    if user_record_updates:
        try:
            user_record_update = await asyncio.to_thread(
                lambda: supabase.table("users")
                .update(user_record_updates)
                .eq("email", current_user.email)
                .execute()
            )
            if not user_record_update.data:
                raise RuntimeError("No matching user record was updated")
        except Exception as exc:
            logger.error("user contact sync failed for user %s: %s", current_user.id, exc)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Contact details were updated, but account records could not be synchronized. Please contact support.",
            )

    return ContactUpdateResponse(
        profile=_profile_from_user(updated_user),
        phone_number=client_profile.phone_number if client_profile else None,
        email_confirmation_required="email" in updates,
        phone_confirmation_required="phone" in updates,
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(body: RefreshRequest):
    """Exchange a valid refresh token for a new access + refresh token pair."""
    supabase = get_supabase_client()
    if not supabase:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Auth not configured")

    try:
        session_response = await asyncio.to_thread(
            supabase.auth.refresh_session, body.refresh_token
        )
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Token refresh failed: {exc}")

    return TokenResponse(
        access_token=session_response.session.access_token,
        refresh_token=session_response.session.refresh_token,
    )


@router.post("/logout", status_code=200)
async def logout(current_user=Depends(get_current_user)):
    """Signals logout. The client must discard its stored tokens."""
    return {"message": "Logged out successfully"}
