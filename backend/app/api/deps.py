from app.services.health_service import HealthService
from app.services.scrape_service import ScrapeService


def get_health_service() -> HealthService:
    return HealthService()


def get_scrape_service() -> ScrapeService:
    return ScrapeService()
