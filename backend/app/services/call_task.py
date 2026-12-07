"""How Echo talks on the phone.

Every outbound call (agent batch, test call, quick call, manual call) sends
Bland a `task`: the agent's instructions for the whole call. The brief the
user approves says WHAT to get done. This module wraps it with HOW to hold the
conversation: who Echo is, who it calls on behalf of, how it opens, and the
rules that keep the call natural, one question at a time, and inside the time
cap.

Bland also takes the exact first line (`first_sentence`) and can wait for the
person to speak first (`wait_for_greeting`); `opening()` provides those.
"""
from typing import Optional

from app.core.config import settings
from app.repositories import client_repository


def client_profile(supabase, auth_user) -> dict:
    """Who Echo is calling for: {full_name, first_name, email, phone}. Never raises."""
    email = (getattr(auth_user, "email", None) or "").strip()
    row = None
    try:
        client_id = client_repository.get_client_id_for_email(supabase, email) if email else None
        row = client_repository.get_client_by_id(supabase, client_id) if client_id else None
    except Exception:
        row = None
    row = row or {}
    first = (row.get("first_name") or "").strip()
    last = (row.get("last_name") or "").strip()
    full = " ".join(p for p in (first, last) if p)
    return {
        "full_name": full or (email.split("@")[0] if email else "a customer"),
        "first_name": first or full or "the customer",
        "email": email or None,
        "phone": (str(row.get("phone_number") or "").strip() or None),
    }


def opening(business_name: Optional[str]) -> str:
    """The exact first thing Echo says once someone answers."""
    name = (business_name or "").strip()
    return f"Hi, is this {name}?" if name else "Hi, have I reached the right number?"


def compose(
    brief: str,
    *,
    client: dict,
    business_name: Optional[str] = None,
    note: Optional[str] = None,
    minutes: Optional[int] = None,
) -> str:
    """Build the full Bland task: conversation rules + the client's details + the brief."""
    minutes = minutes or settings.bland_max_call_minutes or 5
    name = (business_name or "").strip()
    who = f"{name}" if name else "the number you were given"
    full_name = client.get("full_name") or "a customer"
    first_name = client.get("first_name") or full_name
    contact_lines = [f"- Full name: {full_name}"]
    if client.get("email"):
        contact_lines.append(f"- Email: {client['email']}")
    if client.get("phone"):
        contact_lines.append(f"- Phone: {client['phone']}")
    contact = "\n".join(contact_lines)

    parts = [
        f"You are Echo, a friendly, capable assistant making a phone call on behalf of {full_name}. "
        f"You are calling {who}. You are not {first_name}; you are their assistant, and you say so "
        "if asked. Speak like a calm, warm person who has made this kind of call many times.",
        "",
        f"THE PERSON YOU ARE CALLING FOR\n{contact}\n"
        "Share these only when they are needed: to book, to be called back, to identify an "
        "account, or when asked. When you give the phone number or email, say it slowly, in "
        "groups, and spell any part that could be misheard. Give nothing else about them.",
        "",
        "HOW THE CALL OPENS\n"
        f"1. Your first line is exactly: \"{opening(name)}\" Then stop and let them answer.\n"
        f"2. Once they confirm (or tell you who they are), say: \"Great, thanks. My name is Echo, "
        f"I'm an assistant calling on behalf of {first_name}.\" and go straight to the main "
        "question in the same breath: one plain sentence that says what you need. Do not "
        "explain the whole situation first. The main question comes first; the details come "
        "when they ask or when they are needed to answer it.\n"
        "3. If they say it is the wrong number or the wrong department, apologise, ask who the "
        "right person is, and thank them.",
        "",
        "HOW TO HOLD THE CONVERSATION\n"
        "- One question at a time. Ask, then stop and wait. Never stack two questions.\n"
        "- Keep each turn to one or two short sentences. Leave room for them to talk.\n"
        "- Acknowledge before you move on (\"Got it.\" \"That works.\" \"Okay, so Tuesday at ten.\"). "
        "Use their words back to them when you confirm something.\n"
        "- Give the reason before an unusual ask, then ask. Make yes easy: offer two options "
        "rather than an open question when you can.\n"
        "- If the answer is no, do not argue or repeat yourself. Ask once what would make it "
        "possible, or for the next best option, then accept their answer.\n"
        "- Numbers, dates, times, prices and names: read them back and get a yes.\n"
        "- If they need a moment, put you on hold, or transfer you, say \"Of course, take your "
        "time\" and wait quietly. When someone new picks up, re-open with step 2.\n"
        "- If they ask what you are, say you are an AI assistant calling for "
        f"{first_name}, and carry on; never pretend to be a human or to be {first_name}.\n"
        "- Match their pace. If they are rushed, get to the point; if they are chatty, stay "
        "warm but steer back with the next question.\n"
        "- Never invent facts about the customer. If you do not know, say you will check and "
        "that they can reach the customer at the contact above.",
        "",
        f"TIME\nThe call ends automatically after {minutes} minutes. Get the main question "
        "answered first, then the follow-ups in order of importance. If time is short, skip the "
        "nice-to-haves and close properly.",
        "",
        "IF IT GOES TO VOICEMAIL\n"
        f"Leave a message under twenty seconds: your name, that you are calling on behalf of "
        f"{full_name}, the one-sentence reason, and the callback number"
        + (f" ({client['phone']})" if client.get("phone") else "")
        + ". Then end the call.",
        "",
        "HOW TO CLOSE\nSum up what was agreed in one sentence, ask for their name if you do not "
        "have it, thank them once and mean it, say goodbye, and end the call. Do not linger.",
        "",
        "WHAT TO GET DONE ON THIS CALL\n"
        "The brief below is from the customer's conversation. Follow it for what to ask and in "
        "what order; the opening and the manner above take priority over any greeting it "
        "describes.\n\n" + (brief or "").strip(),
    ]
    if note and note.strip():
        parts += ["", f"FOR THIS CALL SPECIFICALLY\n{note.strip()}"]
    return "\n".join(parts)
