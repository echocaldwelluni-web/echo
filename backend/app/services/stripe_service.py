"""Stripe billing: ensure a customer + card on file before the agent can call.

Card details never touch our server — the frontend collects them with Stripe.js
against a SetupIntent. We only create the customer and check for a saved card.
"""
import logging
from typing import Optional

from app.core.config import settings
from app.repositories import client_repository

logger = logging.getLogger(__name__)


def _require_stripe():
    if not settings.stripe_secret_key:
        raise ValueError("Stripe isn't configured. Set STRIPE_SECRET_KEY in the backend .env.")
    import stripe
    stripe.api_key = settings.stripe_secret_key
    return stripe


def _resolve_client(supabase, auth_user) -> dict:
    email = getattr(auth_user, "email", None)
    if not email:
        raise LookupError("Authenticated user has no email")
    client_id = client_repository.get_client_id_for_email(supabase, email)
    if not client_id:
        raise LookupError("No client linked to this account")
    client = client_repository.get_client_by_id(supabase, client_id)
    if not client:
        raise LookupError("Client record not found")
    return client


def has_payment_method(supabase, auth_user) -> bool:
    """True if the client has a Stripe customer with at least one saved card."""
    client = _resolve_client(supabase, auth_user)
    customer_id = client.get("stripe_customer_id")
    if not customer_id:
        return False

    stripe = _require_stripe()
    try:
        methods = stripe.PaymentMethod.list(customer=customer_id, type="card", limit=1)
        return len(methods.data) > 0
    except Exception as exc:
        logger.error("Stripe payment-method check failed: %s", exc)
        return False


def create_setup_intent(supabase, auth_user) -> dict:
    """Ensure a Stripe customer exists for this client and return a SetupIntent
    client_secret so the frontend can collect a card."""
    stripe = _require_stripe()
    client = _resolve_client(supabase, auth_user)
    customer_id = _find_or_create_customer(stripe, supabase, auth_user, client)

    # Stripe no longer accepts payment_method_types here; which methods are
    # offered is managed in the Dashboard (Settings > Payment methods) and
    # enabled dynamically. The frontend collects a card with the Card Element.
    setup_intent = stripe.SetupIntent.create(
        customer=customer_id,
        automatic_payment_methods={"enabled": True, "allow_redirects": "never"},
        usage="off_session",  # so we can charge later for calls
    )

    return {
        "client_secret": setup_intent.client_secret,
        "publishable_key": settings.stripe_publishable_key,
        "customer_id": customer_id,
    }


def _find_or_create_customer(stripe, supabase, auth_user, client: dict) -> str:
    """Return this client's Stripe customer id, creating one only if none exists.

    Dedupe-proof: (1) reuse the id stored on the client; (2) otherwise look the
    customer up in Stripe by metadata.client_id (catches the case where a prior
    create succeeded but the DB write failed); (3) only then create a new one,
    with an idempotency key so concurrent/retried calls collapse to one.
    """
    client_id = str(client["id"])

    # 1) Already linked in our DB.
    if client.get("stripe_customer_id"):
        return client["stripe_customer_id"]

    # 2) Recover an existing Stripe customer (avoids orphans from failed DB saves).
    try:
        found = stripe.Customer.search(query=f"metadata['client_id']:'{client_id}'", limit=1)
        if found.data:
            customer_id = found.data[0].id
            _persist_customer_id(supabase, client_id, customer_id)
            return customer_id
    except Exception as exc:  # search may be unavailable on some accounts — fall through
        logger.warning("Stripe customer search failed (will create): %s", exc)

    # 3) Create — idempotency key dedupes concurrent/retried first-time calls.
    name = " ".join(p for p in [client.get("first_name"), client.get("last_name")] if p).strip() or None
    customer = stripe.Customer.create(
        email=getattr(auth_user, "email", None),
        name=name,
        metadata={"client_id": client_id},
        idempotency_key=f"client_customer_{client_id}",
    )
    _persist_customer_id(supabase, client_id, customer.id)
    return customer.id


def _persist_customer_id(supabase, client_id: str, customer_id: str) -> None:
    """Save the customer id; log loudly if it fails (e.g. missing column) so we
    notice rather than silently re-creating customers."""
    try:
        client_repository.update_client(supabase, client_id, {"stripe_customer_id": customer_id})
    except Exception as exc:
        logger.error(
            "Failed to save stripe_customer_id on client %s (does clients.stripe_customer_id "
            "exist?): %s", client_id, exc,
        )
