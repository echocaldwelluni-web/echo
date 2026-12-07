"""Direct website reader: fetch a page over HTTPS and reduce it to readable text.

Used only on request, when the user asks what a business's website says. No
model is involved in the fetch, so there is nothing to refuse; a short timeout
and a rendering proxy fallback keep one stubborn site from holding things up.
"""
import asyncio
import logging
import re
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)
_STRIP_TAGS = ("script", "style", "noscript", "svg", "iframe", "nav", "footer", "header", "form")


def html_to_text(html: str, max_chars: int = 12000) -> str:
    """Strip markup and boilerplate; keep headings and body text, whitespace-collapsed."""
    try:
        from bs4 import BeautifulSoup

        soup = BeautifulSoup(html, "html.parser")
        for tag in soup(_STRIP_TAGS):
            tag.decompose()
        title = soup.title.get_text(" ", strip=True) if soup.title else ""
        desc = ""
        meta = soup.find("meta", attrs={"name": "description"})
        if meta and meta.get("content"):
            desc = str(meta["content"]).strip()
        body = soup.body.get_text("\n", strip=True) if soup.body else soup.get_text("\n", strip=True)
    except Exception:
        title, desc = "", ""
        body = re.sub(r"<[^>]+>", " ", html)
    lines = [ln.strip() for ln in body.splitlines()]
    lines = [ln for ln in lines if len(ln) > 1]
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text)
    head = "\n".join(x for x in (title, desc) if x)
    out = (head + "\n\n" + text).strip() if head else text
    return out[:max_chars]


_READER_PROXY = "https://r.jina.ai/"


async def fetch_page(url: str, timeout_s: float = 5.0, proxy_timeout_s: float = 7.0) -> tuple[Optional[str], Optional[str]]:
    """Return (text, final_url) or (None, final_url) when the page can't be read.

    Tries a plain fetch first. Sites that block it (403, bot walls, JS-only
    pages) are retried through a rendering reader proxy with its own short
    timeout, so one stubborn site never holds up the batch for long.
    """
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    final = None
    try:
        async with httpx.AsyncClient(
            timeout=timeout_s, follow_redirects=True, headers={"User-Agent": _UA, "Accept": "text/html,*/*"}
        ) as client:
            resp = await client.get(url)
        final = str(resp.url)
        ctype = resp.headers.get("content-type", "")
        if resp.status_code < 400 and ("html" in ctype or "text" in ctype):
            text = html_to_text(resp.text)
            if len(text) > 80:
                return text, final
    except Exception as exc:
        logger.info("direct fetch failed for %s: %s", url, exc)

    try:
        async with httpx.AsyncClient(timeout=proxy_timeout_s, headers={"Accept": "text/plain"}) as client:
            resp = await client.get(_READER_PROXY + url)
        if resp.status_code < 400 and len(resp.text) > 80:
            return resp.text[:12000], final or url
    except Exception as exc:
        logger.info("reader proxy failed for %s: %s", url, exc)
    return None, final


async def fetch_many(urls: list[str], timeout_s: float = 6.0, concurrency: int = 10) -> list[tuple[Optional[str], Optional[str]]]:
    """Fetch all urls at once (bounded concurrency). Order matches the input."""
    sem = asyncio.Semaphore(concurrency)

    async def one(u: str):
        async with sem:
            return await fetch_page(u, timeout_s)

    return await asyncio.gather(*[one(u) for u in urls])
