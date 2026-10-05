from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth, billing, client, health, manualcall, quickcall, scrape, search, session,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(scrape.router)
api_router.include_router(search.router)
api_router.include_router(auth.router)
api_router.include_router(client.router)
api_router.include_router(session.router)
api_router.include_router(billing.router)
api_router.include_router(quickcall.router)
api_router.include_router(manualcall.router)
# static is NOT part of the versioned api — it's registered directly in main.py