"""Health-check endpoint."""
import platform
import sys
from datetime import datetime, timezone

from fastapi import APIRouter
from pydantic import BaseModel

from ...config import get_settings

router = APIRouter()
settings = get_settings()


class HealthResponse(BaseModel):
    status: str
    app_name: str
    version: str
    timestamp: str
    python_version: str
    platform: str
    database: str
    gemini_configured: bool


@router.get("/health", response_model=HealthResponse, summary="Health check")
async def health_check():
    """Returns application health status and runtime information."""
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        version=settings.app_version,
        timestamp=datetime.now(timezone.utc).isoformat(),
        python_version=sys.version,
        platform=platform.platform(),
        database=settings.database_url,
        gemini_configured=bool(settings.gemini_api_key),
    )
