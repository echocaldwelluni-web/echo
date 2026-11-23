"""Website-crawling orchestration (Apify + Claude).

After a chat is created with scraped businesses, this crawls each business's
website with the Apify website-content-crawler, summarizes each with Claude, and
persists results — one by one, for live status — into website_summaries.
"""
import asyncio
import logging
import urllib.parse
from datetime import datetime, timezone
from typing import Optional

from app.core.config import settings
from app.integrations import website_reader
from app.integrations.claude_research import ClaudeResearch
from app.integrations.apify_client import TERMINAL, ApifyClient
from app.repositories import client_repository, session_repository
from app.services import assistant_service

logger = logging.getLogger(__name__)

# Sessions currently crawling (guards against duplicate starts), and strong refs
# to background tasks so they aren't garbage-collected mid-run.
_active: set[str] = set()
_tasks: set[asyncio.Task] = set()


def extract_targets(scraped_maps: Optional[dict]) -> list[dict]:
    """Pull unique website URLs (+ business name) out of stored scrape results."""
    results = (scraped_maps or {}).get("results") or []
    targets: list[dict] = []
    seen: set[str] = set()
    for row in results:
        url = (row.get("website") or "").strip()
        if not url or url in seen:
            continue
        seen.add(url)
        targets.append({"business": row.get("title") or url, "url": url})
    return targets


async def start_crawl(supabase, auth_user, session_id: str) -> dict:
    """Kick off (or no-op if already running) the website crawl for a session."""
    client_id = _client_id(supabase, auth_user)
    row = await asyncio.to_thread(session_repository.get_session, supabase, session_id, client_id)
    if not row:
        raise LookupError("Session not found")

    if session_id in _active:
        return row.get("website_summaries") or _empty_summary()

    targets = extract_targets(row.get("scraped_maps"))
    summary = {
        "status": "running" if targets else "done",
        "total": len(targets),
        "completed": 0,
        "started_at": _now(),
        "finished_at": None if targets else _now(),
        "sites": [],
    }
    await asyncio.to_thread(
        session_repository.update_session, supabase, session_id, client_id,
        {"website_summaries": summary, "crawl_timestamp": _now()},
    )

    if targets:
        _active.add(session_id)
        task = asyncio.create_task(_run(supabase, client_id, session_id, targets, summary))
        _tasks.add(task)
        task.add_done_callback(_tasks.discard)

    return summary


def get_crawl_status(supabase, auth_user, session_id: str) -> dict:
    """Return the current website_summaries (progress + crawled sites)."""
    client_id = _client_id(supabase, auth_user)
    row = session_repository.get_session(supabase, session_id, client_id)
    if not row:
        raise LookupError("Session not found")
    summary = row.get("website_summaries")
    return summary if isinstance(summary, dict) and summary else _empty_summary()


# ── background worker ──────────────────────────────────────────────────

async def _run(supabase, client_id: str, session_id: str, targets: list[dict], summary: dict) -> None:
    if settings.website_reader == "apify":
        await _run_apify(supabase, client_id, session_id, targets, summary)
    elif settings.website_reader == "direct":
        await _run_direct(supabase, client_id, session_id, targets, summary)
    else:
        await _run_claude(supabase, client_id, session_id, targets, summary)


_CLAUDE_BATCH = 4


async def _run_claude(supabase, client_id: str, session_id: str, targets: list[dict], summary: dict) -> None:
    """Claude fetches and summarizes the sites itself, a few per request, batches in parallel."""

    async def persist():
        await asyncio.to_thread(
            session_repository.update_session, supabase, session_id, client_id,
            {"website_summaries": summary},
        )

    lock = asyncio.Lock()
    research = ClaudeResearch()

    async def handle(batch: list[dict]) -> None:
        try:
            results = await asyncio.to_thread(research.read_websites, batch)
        except Exception as exc:
            logger.error("claude website read failed for %s: %s", session_id, exc)
            results = [{"url": t["url"], "success": False, "summary": f"(Couldn't read this website: {exc})"} for t in batch]
        async with lock:
            for target, r in zip(batch, results):
                summary["sites"].append({
                    "business": target["business"],
                    "url": r.get("url") or target["url"],
                    "success": bool(r.get("success")),
                    "summary": r.get("summary") or "",
                    "crawled_at": _now(),
                })
            summary["completed"] = len(summary["sites"])
            await persist()

    try:
        if not research.configured:
            raise RuntimeError("Anthropic isn't configured (set ANTHROPIC_API_KEY).")
        batches = [targets[i:i + _CLAUDE_BATCH] for i in range(0, len(targets), _CLAUDE_BATCH)]
        await asyncio.gather(*[handle(b) for b in batches])
        summary["status"] = "done"
        summary["finished_at"] = _now()
        await persist()
    except Exception as exc:
        logger.error("website read failed for session %s: %s", session_id, exc)
        summary["status"] = "error"
        summary["error"] = str(exc)
        try:
            await persist()
        except Exception:
            pass
    finally:
        _active.discard(session_id)


async def _run_direct(supabase, client_id: str, session_id: str, targets: list[dict], summary: dict) -> None:
    """Fetch every site at once, then summarize each on its own thread as it lands."""

    async def persist():
        await asyncio.to_thread(
            session_repository.update_session, supabase, session_id, client_id,
            {"website_summaries": summary},
        )

    lock = asyncio.Lock()

    async def handle(target: dict) -> None:
        text, final_url = await website_reader.fetch_page(target["url"])
        if text:
            site_summary = await asyncio.to_thread(
                assistant_service.summarize_website, target["business"], target["url"], text
            )
        else:
            site_summary = "(Couldn't read this website.)"
        async with lock:
            summary["sites"].append({
                "business": target["business"],
                "url": final_url or target["url"],
                "success": bool(text),
                "summary": site_summary,
                "crawled_at": _now(),
            })
            summary["completed"] = len(summary["sites"])
            await persist()

    try:
        await asyncio.gather(*[handle(t) for t in targets])
        summary["status"] = "done"
        summary["finished_at"] = _now()
        await persist()
    except Exception as exc:
        logger.error("website read failed for session %s: %s", session_id, exc)
        summary["status"] = "error"
        summary["error"] = str(exc)
        try:
            await persist()
        except Exception:
            pass
    finally:
        _active.discard(session_id)


async def _run_apify(supabase, client_id: str, session_id: str, targets: list[dict], summary: dict) -> None:
    apify = ApifyClient()

    async def persist():
        await asyncio.to_thread(
            session_repository.update_session, supabase, session_id, client_id,
            {"website_summaries": summary},
        )

    try:
        if not apify.configured:
            raise RuntimeError("Apify isn't configured (set APIFY_TOKEN).")

        run = await apify.start_actor(settings.apify_website_actor, {
            "startUrls": [{"url": t["url"]} for t in targets],
            "maxCrawlDepth": 0,      # only the given pages, no following links
            "maxCrawlPages": len(targets),
            "saveMarkdown": True,
        })
        run_id = run["id"]
        dataset_id = run.get("defaultDatasetId")
        target_by_url = {_norm_url(t["url"]): t for t in targets}
        seen: set[str] = set()

        while True:
            info = await apify.get_run(run_id)
            status = info.get("status", "")
            items = await apify.get_dataset_items(dataset_id) if dataset_id else []

            # Every page that arrived since the last poll is summarized at the
            # same time, each on its own thread, instead of one after another.
            batch = []
            for item in items:
                key = _norm_url(item.get("url") or item.get("loadedUrl") or "")
                if not key or key in seen:
                    continue
                seen.add(key)
                target = target_by_url.get(key) or {"business": item.get("url"), "url": item.get("url")}
                content = item.get("text") or item.get("markdown") or ""
                batch.append((target, content))

            if batch:
                summaries = await asyncio.gather(*[
                    asyncio.to_thread(
                        assistant_service.summarize_website, t["business"], t["url"], c
                    )
                    for t, c in batch
                ])
                for (target, content), site_summary in zip(batch, summaries):
                    summary["sites"].append({
                        "business": target["business"],
                        "url": target["url"],
                        "success": bool(content),
                        "summary": site_summary,
                        "crawled_at": _now(),
                    })
                summary["completed"] = len(summary["sites"])
                await persist()

            if status in TERMINAL:
                break
            await asyncio.sleep(3)

        summary["status"] = "done"
        summary["finished_at"] = _now()
        await persist()
    except Exception as exc:
        logger.error("website crawl failed for session %s: %s", session_id, exc)
        summary["status"] = "error"
        summary["error"] = str(exc)
        try:
            await persist()
        except Exception:
            pass
    finally:
        _active.discard(session_id)


def _norm_url(url: str) -> str:
    """Normalize a URL for matching (drop scheme, www, trailing slash)."""
    if not url:
        return ""
    u = url.strip().lower()
    u = urllib.parse.urlsplit(u)._replace(scheme="", query="", fragment="").geturl().lstrip("/")
    if u.startswith("www."):
        u = u[4:]
    return u.rstrip("/")


# ── helpers ────────────────────────────────────────────────────────────

def _client_id(supabase, auth_user) -> str:
    email = getattr(auth_user, "email", None)
    if not email:
        raise LookupError("Authenticated user has no email")
    client_id = client_repository.get_client_id_for_email(supabase, email)
    if not client_id:
        raise LookupError("No client linked to this account")
    return client_id


def _empty_summary() -> dict:
    return {"status": "idle", "total": 0, "completed": 0, "sites": []}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()
