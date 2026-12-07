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


def _field(obj, key, default=None):
    """Read a key from a Stripe object or a plain dict.

    stripe-python 13+ objects are not mappings any more: `.get()` raises, and
    a missing key raises KeyError. Both shapes are handled here."""
    if obj is None:
        return default
    try:
        value = obj[key]
    except (KeyError, TypeError):
        value = getattr(obj, key, default)
    return default if value is None else value


def _card_summary(pm) -> dict:
    card = _field(pm, "card")
    billing = _field(pm, "billing_details")
    return {
        "id": pm.id,
        "brand": _field(card, "brand"),
        "last4": _field(card, "last4"),
        "exp_month": _field(card, "exp_month"),
        "exp_year": _field(card, "exp_year"),
        "name": _field(billing, "name"),
    }


def _default_or_latest_card(stripe, customer_id: str):
    """The customer's default card if set, else the most recently added one."""
    customer = stripe.Customer.retrieve(customer_id, expand=["invoice_settings.default_payment_method"])
    default = _field(_field(customer, "invoice_settings"), "default_payment_method")
    if default and not isinstance(default, str) and _field(default, "type") == "card":
        return default
    methods = stripe.PaymentMethod.list(customer=customer_id, type="card", limit=1)
    return methods.data[0] if methods.data else None


def get_payment_method(supabase, auth_user) -> dict:
    """Card on file, for the settings page: {has_payment_method, card}."""
    client = _resolve_client(supabase, auth_user)
    customer_id = (client.get("stripe_customer_id") or "").strip()
    stripe = _require_stripe()
    if not customer_id:
        # The id can go missing from the row (an older DB reset, a blank
        # write). Recover it from Stripe by client metadata before deciding
        # the user has no card, so they are not asked for it again.
        customer_id = _recover_customer_id(stripe, supabase, str(client["id"]))
        if not customer_id:
            return {"has_payment_method": False, "card": None}
    try:
        pm = _default_or_latest_card(stripe, customer_id)
    except Exception as exc:
        logger.error("Stripe card lookup failed: %s", exc)
        return {"has_payment_method": False, "card": None}
    return {"has_payment_method": pm is not None, "card": _card_summary(pm) if pm else None}


def set_default_payment_method(supabase, auth_user, payment_method_id: str) -> dict:
    """Make a just-saved card the default, and drop older cards so only one is on file."""
    stripe = _require_stripe()
    client = _resolve_client(supabase, auth_user)
    customer_id = client.get("stripe_customer_id")
    if not customer_id:
        raise ValueError("No billing account yet.")
    pm = stripe.PaymentMethod.retrieve(payment_method_id)
    if pm.customer != customer_id:
        raise ValueError("That card does not belong to this account.")
    stripe.Customer.modify(customer_id, invoice_settings={"default_payment_method": payment_method_id})
    for other in stripe.PaymentMethod.list(customer=customer_id, type="card", limit=20).data:
        if other.id != payment_method_id:
            try:
                stripe.PaymentMethod.detach(other.id)
            except Exception as exc:
                logger.warning("could not detach old card %s: %s", other.id, exc)
    return {"has_payment_method": True, "card": _card_summary(pm)}


def update_payment_method(supabase, auth_user, *, name=None, exp_month=None, exp_year=None) -> dict:
    """Edit what Stripe allows on a saved card: the name and the expiry date.
    The number itself can't be changed; the user replaces the card for that."""
    stripe = _require_stripe()
    client = _resolve_client(supabase, auth_user)
    customer_id = client.get("stripe_customer_id")
    if not customer_id:
        raise ValueError("No card on file.")
    pm = _default_or_latest_card(stripe, customer_id)
    if not pm:
        raise ValueError("No card on file.")
    params = {}
    if name is not None:
        params["billing_details"] = {"name": name.strip()}
    if exp_month or exp_year:
        card = {}
        if exp_month:
            card["exp_month"] = int(exp_month)
        if exp_year:
            card["exp_year"] = int(exp_year)
        params["card"] = card
    if not params:
        return {"has_payment_method": True, "card": _card_summary(pm)}
    updated = stripe.PaymentMethod.modify(pm.id, **params)
    return {"has_payment_method": True, "card": _card_summary(updated)}


def remove_payment_method(supabase, auth_user) -> dict:
    """Detach every saved card so nothing can be charged until a new one is added."""
    stripe = _require_stripe()
    client = _resolve_client(supabase, auth_user)
    customer_id = client.get("stripe_customer_id")
    if not customer_id:
        return {"has_payment_method": False, "card": None}
    for pm in stripe.PaymentMethod.list(customer=customer_id, type="card", limit=20).data:
        stripe.PaymentMethod.detach(pm.id)
    return {"has_payment_method": False, "card": None}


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


def _recover_customer_id(stripe, supabase, client_id: str):
    """Find this client's Stripe customer by metadata and save the id. None if absent."""
    try:
        found = stripe.Customer.search(query=f"metadata['client_id']:'{client_id}'", limit=1)
    except Exception as exc:
        logger.warning("Stripe customer search failed: %s", exc)
        return None
    if not found.data:
        return None
    customer_id = found.data[0].id
    _persist_customer_id(supabase, client_id, customer_id)
    return customer_id


def _find_or_create_customer(stripe, supabase, auth_user, client: dict) -> str:
    """Return this client's Stripe customer id, creating one only if none exists.

    Dedupe-proof: (1) reuse the id stored on the client; (2) otherwise look the
    customer up in Stripe by metadata.client_id (catches the case where a prior
    create succeeded but the DB write failed); (3) only then create a new one,
    with an idempotency key so concurrent/retried calls collapse to one.
    """
    client_id = str(client["id"])

    # 1) Already linked in our DB.
    if (client.get("stripe_customer_id") or "").strip():
        return client["stripe_customer_id"].strip()

    # 2) Recover an existing Stripe customer (avoids orphans from failed DB saves).
    recovered = _recover_customer_id(stripe, supabase, client_id)
    if recovered:
        return recovered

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
