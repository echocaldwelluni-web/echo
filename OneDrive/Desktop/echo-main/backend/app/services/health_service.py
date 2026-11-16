from app.core.config import settings
from app.schemas.health import HealthResponse


class HealthService:
    async def check(self) -> HealthResponse:
        # "backend" now reflects whether the Apify scraping integration is configured.
        backend_status = "ok" if settings.apify_token else "unconfigured"
        return HealthResponse(server="ok", backend=backend_status)
