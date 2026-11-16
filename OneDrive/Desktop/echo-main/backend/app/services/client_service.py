"""Client profile and onboarding business logic."""
from datetime import datetime, timezone

from app.repositories import client_repository
from app.schemas.client import ClientOnboardingUpdate, ClientProfile

# Every one of these must be filled for a client to be considered onboarded.
ONBOARDING_REQUIRED_FIELDS = (
    "address",
    "city",
    "state",
    "zip_code",
    "country",
    "date_of_birth",
    "phone_number",
)


def is_onboarding_complete(client: dict) -> bool:
    """True only when all required onboarding fields have a non-empty value."""
    return all(_has_value(client.get(field)) for field in ONBOARDING_REQUIRED_FIELDS)


def get_client_profile(supabase, auth_user) -> ClientProfile:
    """Resolve and return the authenticated user's client profile."""
    client = _resolve_client(supabase, auth_user)
    return _to_profile(client)


def complete_onboarding(supabase, auth_user, data: ClientOnboardingUpdate) -> ClientProfile:
    """Persist onboarding details onto the user's client record."""
    client = _resolve_client(supabase, auth_user)

    fields = {
        "address": data.address,
        "city": data.city,
        "state": data.state,
        "zip_code": data.zip_code,
        "country": data.country,
        "date_of_birth": data.date_of_birth.isoformat(),
        "phone_number": data.phone_number,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    updated = client_repository.update_client(supabase, client["id"], fields)
    if not updated:
        raise RuntimeError("Client update returned no data — check Supabase permissions")
    return _to_profile(updated)


def update_phone_number(supabase, auth_user, phone_number: str) -> ClientProfile:
    """Update the authenticated client's contact number."""
    client = _resolve_client(supabase, auth_user)
    updated = client_repository.update_client(
        supabase,
        client["id"],
        {
            "phone_number": phone_number,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        },
    )
    if not updated:
        raise RuntimeError("Client update returned no data — check Supabase permissions")
    return _to_profile(updated)


# ── internals ──────────────────────────────────────────────────────────

def _resolve_client(supabase, auth_user) -> dict:
    """Find the client row linked to the authenticated user."""
    email = getattr(auth_user, "email", None)
    if not email:
        raise LookupError("Authenticated user has no email")

    client_id = client_repository.get_client_id_for_email(supabase, email)
    if not client_id:
        raise LookupError("No client is linked to this account")

    client = client_repository.get_client_by_id(supabase, client_id)
    if not client:
        raise LookupError("Client record not found")
    return client


def _to_profile(client: dict) -> ClientProfile:
    return ClientProfile(
        id=str(client["id"]),
        first_name=client.get("first_name"),
        last_name=client.get("last_name"),
        address=client.get("address"),
        city=client.get("city"),
        state=client.get("state"),
        zip_code=client.get("zip_code"),
        country=client.get("country"),
        date_of_birth=client.get("date_of_birth"),
        phone_number=client.get("phone_number"),
        onboarding_complete=is_onboarding_complete(client),
    )


def _has_value(value) -> bool:
    return value is not None and str(value).strip() != ""
