"""Demo App status and reset endpoints."""
from datetime import datetime, timezone
import httpx
from fastapi import APIRouter
from pydantic import BaseModel

from ...config import get_settings

router = APIRouter()
settings = get_settings()

# Tracks backend-side reset metadata for the demo target
_demo_state = {
    "ux_issue_mode": False,
    "last_reset_at": None,
}


class DemoStatusResponse(BaseModel):
    url: str
    reachable: bool
    status_code: int | None = None
    ux_issue_mode: bool
    last_reset_at: str | None = None
    checked_at: str
    error: str | None = None


class DemoResetRequest(BaseModel):
    ux_issue_mode: bool = False


class DemoResetResponse(BaseModel):
    reset: bool
    url: str
    ux_issue_mode: bool
    reset_at: str
    message: str


@router.get("/status", response_model=DemoStatusResponse, summary="Check demo app reachability and status")
async def demo_app_status():
    checked_at = datetime.now(timezone.utc).isoformat()
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(settings.demo_app_url)
            return DemoStatusResponse(
                url=settings.demo_app_url,
                reachable=resp.status_code < 500,
                status_code=resp.status_code,
                ux_issue_mode=_demo_state["ux_issue_mode"],
                last_reset_at=_demo_state["last_reset_at"],
                checked_at=checked_at,
            )
    except Exception as exc:
        return DemoStatusResponse(
            url=settings.demo_app_url,
            reachable=False,
            status_code=None,
            ux_issue_mode=_demo_state["ux_issue_mode"],
            last_reset_at=_demo_state["last_reset_at"],
            checked_at=checked_at,
            error=str(exc),
        )


@router.post("/reset", response_model=DemoResetResponse, summary="Reset demo app state")
async def demo_app_reset(payload: DemoResetRequest | None = None):
    now = datetime.now(timezone.utc).isoformat()
    issue_mode = payload.ux_issue_mode if payload else False
    _demo_state["ux_issue_mode"] = issue_mode
    _demo_state["last_reset_at"] = now
    return DemoResetResponse(
        reset=True,
        url=settings.demo_app_url,
        ux_issue_mode=issue_mode,
        reset_at=now,
        message=f"Demo app state reset (ux_issue_mode={issue_mode}).",
    )
