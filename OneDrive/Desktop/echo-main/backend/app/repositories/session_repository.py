"""Data access for the sessions table.

Every query is scoped by client_id so a user can only ever touch their own
sessions — this is the authorization boundary for the chat feature.
"""
from typing import Optional

_SUMMARY_COLS = "id, session_name, status, created_at, updated_at"


def list_sessions(supabase, client_id: str) -> list[dict]:
    """Return all sessions for a client, most recently updated first."""
    res = (
        supabase.table("sessions")
        .select(_SUMMARY_COLS)
        .eq("client_id", client_id)
        .order("updated_at", desc=True)
        .execute()
    )
    return res.data or []


def create_session(
    supabase,
    client_id: str,
    session_name: str,
    scraped_maps: Optional[dict] = None,
) -> Optional[dict]:
    row = {"client_id": client_id, "session_name": session_name}
    if scraped_maps is not None:
        row["scraped_maps"] = scraped_maps
    res = supabase.table("sessions").insert(row).execute()
    return res.data[0] if res.data else None


def get_session(supabase, session_id: str, client_id: str) -> Optional[dict]:
    res = (
        supabase.table("sessions")
        .select("*")
        .eq("id", session_id)
        .eq("client_id", client_id)
        .limit(1)
        .execute()
    )
    return res.data[0] if res.data else None


def update_session(supabase, session_id: str, client_id: str, fields: dict) -> Optional[dict]:
    res = (
        supabase.table("sessions")
        .update(fields)
        .eq("id", session_id)
        .eq("client_id", client_id)
        .execute()
    )
    return res.data[0] if res.data else None


def delete_session(supabase, session_id: str, client_id: str) -> bool:
    res = (
        supabase.table("sessions")
        .delete()
        .eq("id", session_id)
        .eq("client_id", client_id)
        .execute()
    )
    return bool(res.data)
