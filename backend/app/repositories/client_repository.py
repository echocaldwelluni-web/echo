"""Data access for the clients table (and the users→clients link)."""
from typing import Optional


def get_client_id_for_email(supabase, email: str) -> Optional[str]:
    """Return the client_id linked to a user, looked up by email."""
    res = (
        supabase.table("users")
        .select("client_id")
        .eq("email", email)
        .limit(1)
        .execute()
    )
    if res.data and res.data[0].get("client_id"):
        return res.data[0]["client_id"]
    return None


def get_client_by_id(supabase, client_id: str) -> Optional[dict]:
    """Return a single client row by id, or None."""
    res = (
        supabase.table("clients")
        .select("*")
        .eq("id", client_id)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else None


def update_client(supabase, client_id: str, fields: dict) -> Optional[dict]:
    """Update a client row and return the updated record."""
    res = (
        supabase.table("clients")
        .update(fields)
        .eq("id", client_id)
        .execute()
    )
    return res.data[0] if res.data else None
