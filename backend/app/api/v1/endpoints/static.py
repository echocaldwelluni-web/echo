from fastapi import APIRouter
from fastapi.responses import FileResponse, HTMLResponse

from app.core.config import settings

router = APIRouter(include_in_schema=False)

_DEV_MESSAGE = """
<html><body style="font-family:sans-serif;padding:40px">
  <h2>Backend is running</h2>
  <p>The frontend is not built yet. In development, run the Vite dev server:</p>
  <pre>cd frontend && npm install && npm run dev</pre>
  <p>For production, build first:</p>
  <pre>cd frontend && npm run build</pre>
  <p>API docs: <a href="/api/docs">/api/docs</a></p>
</body></html>
"""


@router.get("/{full_path:path}")
async def spa_fallback(full_path: str = ""):
    # Return proper 404 JSON for unknown API paths instead of silently serving index.html
    if full_path.startswith("api/"):
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Not found")

    dist_index = settings.frontend_path / "dist" / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)

    return HTMLResponse(_DEV_MESSAGE, status_code=200)
