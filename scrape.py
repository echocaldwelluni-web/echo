"""
Usage (address mode):
    python scrape.py --address "Newark, NJ" --keyword "personal injury lawyers"
    python scrape.py --address "123 Main St, Hoboken NJ"

Usage (lat/lng mode — calls the local FastAPI server):
    python scrape.py --lat 40.7128 --lng -74.0060 --keyword "personal injury lawyers"
    python scrape.py --lat 40.7128 --lng -74.0060 --keyword "lawyers" --radius 5 --zoom 14

Usage (URL mode — crawl4ai scraper, original behavior):
    python scrape.py --url https://example.com
    python scrape.py                              # scrapes the default attorney site
"""

import argparse
import asyncio
import json
import sys
import urllib.error
import urllib.parse
import urllib.request


DEFAULT_URL = "https://nyc-injury-attorneys.com/"
DEFAULT_SERVER = "http://localhost:8000"


def geocode_address(address: str) -> tuple[float, float]:
    """Convert a street address to (lat, lng) using OpenStreetMap Nominatim (free, no API key)."""
    params = urllib.parse.urlencode({"q": address, "format": "json", "limit": 1})
    req = urllib.request.Request(
        f"https://nominatim.openstreetmap.org/search?{params}",
        headers={"User-Agent": "echo-cli/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            results = json.loads(resp.read())
    except urllib.error.URLError as e:
        print(f"Geocoding failed: {e}", file=sys.stderr)
        sys.exit(1)

    if not results:
        print(f"Could not find coordinates for: {address!r}", file=sys.stderr)
        sys.exit(1)

    lat = float(results[0]["lat"])
    lng = float(results[0]["lon"])
    display = results[0].get("display_name", address)
    print(f"Resolved address: {display}")
    print(f"Coordinates: {lat}, {lng}\n")
    return lat, lng


def scrape_latlong(lat: float, lng: float, keyword: str, radius_km: float,
                   zoom: int, server: str) -> None:
    payload = json.dumps({
        "lat": lat,
        "lng": lng,
        "keyword": keyword,
        "radius_km": radius_km,
        "zoom": zoom,
    }).encode()

    req = urllib.request.Request(
        f"{server}/api/v1/scrape",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    print(f"Submitting job: '{keyword}' at {lat},{lng} (radius {radius_km} km)...")
    print(f"This may take 3–6 minutes while the backend scrapes Google Maps.\n")

    try:
        with urllib.request.urlopen(req, timeout=400) as resp:
            data = json.loads(resp.read())
    except urllib.error.HTTPError as e:
        body = json.loads(e.read())
        print(f"Error {e.code}: {body.get('detail', body)}", file=sys.stderr)
        sys.exit(1)
    except urllib.error.URLError as e:
        print(
            f"Could not reach server at {server}.\n"
            "Make sure the API is running:  cd backend && uvicorn app.main:app --port 8000",
            file=sys.stderr,
        )
        sys.exit(1)

    results = data.get("results", [])
    print(f"Done in {data.get('elapsed_seconds', '?')}s — {data.get('result_count', 0)} result(s)\n")

    if not results:
        print("No results returned.")
        return

    # Print a readable table
    col_widths = {"title": 30, "phone": 18, "review_rating": 6, "address": 35}
    header = (
        f"{'Name':<30}  {'Phone':<18}  {'Rating':<6}  {'Address':<35}"
    )
    print(header)
    print("-" * len(header))
    for row in results:
        print(
            f"{(row.get('title') or '')[:30]:<30}  "
            f"{(row.get('phone') or '')[:18]:<18}  "
            f"{(row.get('review_rating') or ''):<6}  "
            f"{(row.get('address') or '')[:35]:<35}"
        )

    print(f"\nFull JSON saved to stdout — pipe to a file if needed:")
    print("  python scrape.py --lat ... --lng ... > results.json")


async def scrape_url(url: str) -> None:
    from crawl4ai import AsyncWebCrawler
    async with AsyncWebCrawler() as crawler:
        result = await crawler.arun(url=url)
        print(result.markdown)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Scrape Google Maps by lat/lng or crawl a URL.",
        add_help=True,
    )
    parser.add_argument("--address", type=str, default=None,
                        help="Street address or city to search around (geocoded automatically)")
    parser.add_argument("--lat", type=float, help="Latitude (-90 to 90)")
    parser.add_argument("--lng", type=float, help="Longitude (-180 to 180)")
    parser.add_argument("--keyword", type=str, default=None,
                        help="Search keyword (e.g. 'personal injury lawyers')")
    parser.add_argument("--radius", type=float, default=10.0,
                        help="Search radius in km (default: 10)")
    parser.add_argument("--zoom", type=int, default=15,
                        help="Map zoom level 1-21 (default: 15)")
    parser.add_argument("--server", type=str, default=DEFAULT_SERVER,
                        help=f"FastAPI server URL (default: {DEFAULT_SERVER})")
    parser.add_argument("--url", type=str, default=None,
                        help="URL to crawl with crawl4ai instead of Maps scraping")

    args = parser.parse_args()

    lat, lng = args.lat, args.lng
    if args.address and (lat is None or lng is None):
        lat, lng = geocode_address(args.address)

    if lat is not None and lng is not None:
        keyword = args.keyword or input("What are you searching for? ").strip() or "lawyers"
        scrape_latlong(lat, lng, keyword, args.radius, args.zoom, args.server)
    elif args.url is not None:
        asyncio.run(scrape_url(args.url))
    else:
        # Default: original crawl4ai behavior
        asyncio.run(scrape_url(DEFAULT_URL))


if __name__ == "__main__":
    main()
