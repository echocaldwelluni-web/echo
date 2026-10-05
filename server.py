import asyncio
import csv
import io
import time
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, field_validator

BACKEND_URL = "http://localhost:8080"
POLL_INTERVAL = 5   # seconds
POLL_TIMEOUT = 360  # 6 minutes

app = FastAPI(title="Echo", description="Lat/Lng interface for google-maps-scraper")

HTML_FORM = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Echo</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, sans-serif; background: #f0f2f5; min-height: 100vh; padding: 2rem; }
    .card { background: white; border-radius: 12px; padding: 2rem; max-width: 600px; margin: 0 auto 2rem; box-shadow: 0 2px 12px rgba(0,0,0,.08); }
    h1 { font-size: 1.5rem; margin-bottom: 1.5rem; color: #1a1a2e; }
    label { display: block; font-size: .85rem; font-weight: 600; color: #555; margin-bottom: .3rem; }
    input { width: 100%; padding: .55rem .75rem; border: 1px solid #ddd; border-radius: 8px; font-size: .95rem; margin-bottom: 1rem; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    button { width: 100%; padding: .7rem; background: #4361ee; color: white; border: none; border-radius: 8px; font-size: 1rem; font-weight: 600; cursor: pointer; }
    button:disabled { background: #aaa; cursor: not-allowed; }
    #status { margin-top: 1rem; font-size: .9rem; color: #555; min-height: 1.5rem; }
    #results-card { display: none; }
    table { width: 100%; border-collapse: collapse; font-size: .85rem; }
    th { background: #4361ee; color: white; padding: .5rem .75rem; text-align: left; }
    td { padding: .45rem .75rem; border-bottom: 1px solid #eee; vertical-align: top; }
    tr.data-row { cursor: pointer; }
    tr.data-row:hover td { background: #f7f8ff; }
    tr.reviews-row td { background: #f9f9ff; padding: 0; border-bottom: 2px solid #dde; }
    .reviews-panel { display: none; padding: .75rem 1rem; }
    .reviews-panel.open { display: block; }
    .review { border-left: 3px solid #4361ee; padding: .5rem .75rem; margin-bottom: .6rem; background: white; border-radius: 4px; }
    .review-header { display: flex; align-items: center; gap: .5rem; margin-bottom: .3rem; }
    .review-name { font-weight: 600; font-size: .85rem; }
    .review-stars { color: #f5a623; font-size: .85rem; }
    .review-date { font-size: .75rem; color: #999; margin-left: auto; }
    .review-text { font-size: .82rem; color: #333; line-height: 1.45; white-space: pre-wrap; }
    .tag { font-size: .75rem; color: #777; }
    .error { color: #c0392b; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Echo</h1>
    <label>Address or City</label>
    <input id="address" type="text" placeholder="e.g. Newark, NJ or 123 Main St, Hoboken NJ" />
    <label>Keyword</label>
    <input id="keyword" type="text" value="lawyers" placeholder="e.g. personal injury lawyers" />
    <div class="row">
      <div>
        <label>Radius (km)</label>
        <input id="radius" type="number" value="10" min="1" max="50" />
      </div>
      <div>
        <label>Zoom (1–21)</label>
        <input id="zoom" type="number" value="15" min="1" max="21" />
      </div>
    </div>
    <button id="btn" onclick="submit()">Scrape</button>
    <div id="status"></div>
  </div>

  <div class="card" id="results-card">
    <h1>Results <span id="count" class="tag"></span></h1>
    <div style="overflow-x:auto"><table id="table">
      <thead><tr><th>Name</th><th>Phone</th><th>Rating</th><th>Reviews</th><th>Address</th><th>Website</th><th>↕</th></tr></thead>
      <tbody id="tbody"></tbody>
    </table></div>
  </div>

<script>
async function submit() {
  const address = document.getElementById('address').value.trim();
  const keyword = document.getElementById('keyword').value.trim();
  const radius_km = parseFloat(document.getElementById('radius').value);
  const zoom = parseInt(document.getElementById('zoom').value);

  if (!address) { setStatus('Enter an address or city.', true); return; }
  if (!keyword) { setStatus('Enter a keyword.', true); return; }

  const btn = document.getElementById('btn');
  btn.disabled = true;
  document.getElementById('results-card').style.display = 'none';

  setStatus('Looking up address...');
  let lat, lng;
  try {
    const geo = await fetch(
      'https://nominatim.openstreetmap.org/search?' +
      new URLSearchParams({q: address, format: 'json', limit: 1}),
      {headers: {'Accept-Language': 'en'}}
    );
    const places = await geo.json();
    if (!places.length) { setStatus('Address not found. Try a more specific location.', true); btn.disabled = false; return; }
    lat = parseFloat(places[0].lat);
    lng = parseFloat(places[0].lon);
    setStatus(`Found: ${places[0].display_name} — submitting job...`);
  } catch(e) {
    setStatus('Geocoding failed: ' + e.message, true); btn.disabled = false; return;
  }

  try {
    const resp = await fetch('/scrape', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({lat, lng, keyword, radius_km, zoom})
    });
    const data = await resp.json();
    if (!resp.ok) {
      setStatus((data.detail || data.error || 'Unknown error'), true);
    } else {
      setStatus(`Done in ${data.elapsed_seconds.toFixed(1)}s — ${data.result_count} result(s) found.`);
      renderTable(data.results);
    }
  } catch(e) {
    setStatus('Request failed: ' + e.message, true);
  } finally {
    btn.disabled = false;
  }
}

function setStatus(msg, isError=false) {
  const el = document.getElementById('status');
  el.textContent = msg;
  el.className = isError ? 'error' : '';
}

function stars(n) { return '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)); }

function renderTable(rows) {
  const tbody = document.getElementById('tbody');
  tbody.innerHTML = '';
  document.getElementById('count').textContent = `(${rows.length})`;

  rows.forEach((r, i) => {
    // Main data row
    const tr = document.createElement('tr');
    tr.className = 'data-row';
    const reviews = parseReviews(r.user_reviews || r.user_reviews_extended);
    const hasReviews = reviews.length > 0;
    tr.innerHTML = `
      <td>${esc(r.title)}</td>
      <td>${esc(r.phone)}</td>
      <td>${esc(r.review_rating)}</td>
      <td>${esc(r.review_count)}</td>
      <td>${esc(r.address)}</td>
      <td>${r.web_site ? '<a href="' + esc(r.web_site) + '" target="_blank">link</a>' : ''}</td>
      <td style="text-align:center;color:#aaa">${hasReviews ? '▶' : ''}</td>
    `;

    // Expandable reviews row
    const revRow = document.createElement('tr');
    revRow.className = 'reviews-row';
    const revCell = document.createElement('td');
    revCell.colSpan = 7;
    const panel = document.createElement('div');
    panel.className = 'reviews-panel';
    panel.id = 'panel-' + i;

    if (hasReviews) {
      panel.innerHTML = reviews.map(rv => `
        <div class="review">
          <div class="review-header">
            <span class="review-name">${esc(rv.Name)}</span>
            <span class="review-stars">${stars(rv.Rating || 0)}</span>
            <span class="review-date">${esc(rv.When)}</span>
          </div>
          <div class="review-text">${esc(rv.Description)}</div>
        </div>
      `).join('');

      tr.addEventListener('click', () => {
        const open = panel.classList.toggle('open');
        tr.querySelector('td:last-child').textContent = open ? '▼' : '▶';
      });
    }

    revCell.appendChild(panel);
    revRow.appendChild(revCell);
    tbody.appendChild(tr);
    tbody.appendChild(revRow);
  });

  document.getElementById('results-card').style.display = 'block';
}

function parseReviews(val) {
  if (!val) return [];
  try { return JSON.parse(val); } catch { return []; }
}

function esc(s) {
  if (!s) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
</script>
</body>
</html>"""


class ScrapeRequest(BaseModel):
    lat: float
    lng: float
    keyword: str = "lawyers"
    radius_km: float = 10.0
    zoom: int = 15
    depth: int = 1
    fast_mode: bool = False
    lang: str = "en"
    max_time_seconds: int = 300

    @field_validator("lat")
    @classmethod
    def validate_lat(cls, v: float) -> float:
        if not -90 <= v <= 90:
            raise ValueError("lat must be between -90 and 90")
        return v

    @field_validator("lng")
    @classmethod
    def validate_lng(cls, v: float) -> float:
        if not -180 <= v <= 180:
            raise ValueError("lng must be between -180 and 180")
        return v

    @field_validator("zoom")
    @classmethod
    def validate_zoom(cls, v: int) -> int:
        if not 1 <= v <= 21:
            raise ValueError("zoom must be between 1 and 21")
        return v


class ScrapeResponse(BaseModel):
    job_id: str
    status: str
    result_count: int
    results: list[dict[str, Any]]
    keyword: str
    geo_coordinates: str
    elapsed_seconds: float


@app.get("/", response_class=HTMLResponse)
async def index() -> str:
    return HTML_FORM


@app.get("/health")
async def health() -> dict[str, str]:
    backend_status = "unreachable"
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(f"{BACKEND_URL}/api/v1/jobs?limit=1")
            if r.status_code < 500:
                backend_status = "ok"
    except Exception:
        pass
    return {"server": "ok", "backend": backend_status}


@app.get("/jobs/{job_id}")
async def get_job(job_id: str) -> dict:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            r = await client.get(f"{BACKEND_URL}/api/v1/jobs/{job_id}")
            r.raise_for_status()
            return r.json()
    except httpx.ConnectError:
        raise HTTPException(503, detail="Backend not running. Start it with: docker run -v \"$PWD/gmapsdata:/gmapsdata\" -p 8080:8080 gosom/google-maps-scraper -data-folder /gmapsdata")
    except httpx.HTTPStatusError as e:
        raise HTTPException(e.response.status_code, detail=str(e))


@app.post("/scrape", response_model=ScrapeResponse)
async def scrape(req: ScrapeRequest) -> ScrapeResponse:
    start = time.monotonic()
    geo = f"{req.lat},{req.lng}"

    payload = {
        "name": f"{req.keyword} @ {geo}",
        "keywords": [req.keyword],
        "lang": req.lang,
        "zoom": req.zoom,
        "lat": str(req.lat),
        "lon": str(req.lng),
        "fast_mode": req.fast_mode,
        "radius": int(req.radius_km * 1000),
        "depth": req.depth,
        "email": False,
        "max_time": max(req.max_time_seconds, 180),
        "reviews": 20,
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        # Submit the job
        try:
            resp = await client.post(f"{BACKEND_URL}/api/v1/jobs", json=payload)
        except httpx.ConnectError:
            raise HTTPException(
                503,
                detail=(
                    "Backend not running. Start it with:\n"
                    'docker run -v "$PWD/gmapsdata:/gmapsdata" -p 8080:8080 '
                    "gosom/google-maps-scraper -data-folder /gmapsdata"
                ),
            )

        if resp.status_code >= 400:
            raise HTTPException(502, detail=f"Backend rejected job: {resp.text}")

        job_id: str = resp.json()["id"]

        # Poll until done or timeout
        poll_client = httpx.AsyncClient(timeout=15.0)
        try:
            while True:
                elapsed = time.monotonic() - start
                if elapsed > POLL_TIMEOUT:
                    raise HTTPException(504, detail=f"Job timed out after {int(elapsed)}s")

                await asyncio.sleep(POLL_INTERVAL)

                status_resp = await poll_client.get(f"{BACKEND_URL}/api/v1/jobs/{job_id}")
                job = status_resp.json()
                status = job.get("status", "")

                if status == "ok":
                    break
                if status == "failed":
                    raise HTTPException(502, detail="Scrape job failed on backend")
        finally:
            await poll_client.aclose()

        # Download CSV results
        dl = await client.get(f"{BACKEND_URL}/api/v1/jobs/{job_id}/download")
        dl.raise_for_status()

    csv_text = dl.text
    reader = csv.DictReader(io.StringIO(csv_text))
    results = [dict(row) for row in reader]

    return ScrapeResponse(
        job_id=job_id,
        status="ok",
        result_count=len(results),
        results=results,
        keyword=req.keyword,
        geo_coordinates=geo,
        elapsed_seconds=round(time.monotonic() - start, 2),
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=True)
