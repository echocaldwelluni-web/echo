from pydantic import BaseModel


class HealthResponse(BaseModel):
    server: str
    backend: str
