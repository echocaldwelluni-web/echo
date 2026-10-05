from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.v1.router import api_router
from app.api.v1.endpoints.static import router as static_router
from app.core.config import settings


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        debug=settings.debug,
        docs_url="/api/docs",
        redoc_url="/api/redoc",
        openapi_url="/api/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_url, "http://localhost:3000", "http://localhost:5173"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


    # Versioned API — all endpoints live under /api/v1


    app.include_router(api_router, prefix="/api/v1")
    # Serve compiled React assets from frontend/dist/assets in production
    

    assets_dir = settings.frontend_path / "dist" / "assets"
    
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")
    
    # SPA catch-all: must be registered last so API routes take priority
    app.include_router(static_router)
    
    return app

app = create_app()
