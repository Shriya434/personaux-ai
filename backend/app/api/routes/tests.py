"""Test runs, status, logs, execution, cancel, SSE events, and persona runs REST API endpoints."""
import asyncio
import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ...database import get_db
from ...schemas.test_run import (
    TestRunCreate,
    TestRunResponse,
    TestStatusResponse,
    TestLogsResponse,
    PlanJourneyRequest,
    PlanJourneyResponse,
)
from ...schemas.persona_run import PersonaRunResponse, JourneyStepResponse
from ...services import test_service
from ...browser.automation import execution_manager
from ...browser.inspector import inspect_url_sync
from ...ai.gemini_client import gemini_client

router = APIRouter()


@router.post("/plan-journey", response_model=PlanJourneyResponse, summary="Inspect a website and generate an editable journey plan")
async def plan_journey(data: PlanJourneyRequest):
    try:
        snapshot = await asyncio.to_thread(inspect_url_sync, data.target_url, data.target_mode)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Could not inspect website: {exc}") from exc

    suggested_goals, planned_steps, engine = await asyncio.to_thread(
        gemini_client.plan_journey_sync,
        snapshot,
        data.testing_goal,
        data.journey_description,
        data.max_steps,
    )
    captcha_detected = bool(snapshot.get("captcha_detected"))
    auth_required = bool(snapshot.get("hasPasswordField"))
    text_len = int(snapshot.get("textLength") or 0)

    if captcha_detected:
        testable = False
        reason = "Not testable: blocked by CAPTCHA or anti-bot protection."
    elif text_len == 0:
        testable = False
        reason = "Not testable: page rendered empty or blocked automated access."
    elif auth_required:
        testable = True
        reason = "Testable (authentication detected for protected flows; public pages accessible)."
    else:
        testable = True
        reason = "Testable: website is reachable and interactive elements were detected."

    return PlanJourneyResponse(
        target_url=snapshot.get("url") or data.target_url,
        website_title=snapshot.get("title") or data.target_url,
        detected_purpose=snapshot.get("detected_purpose") or "Web Application",
        testable=testable,
        testability_reason=reason,
        auth_required=auth_required,
        captcha_detected=captcha_detected,
        suggested_goals=suggested_goals,
        planned_steps=planned_steps,
        planner_engine=engine,
    )


@router.get("/", response_model=List[TestRunResponse], summary="List all test runs")
def list_tests(db: Session = Depends(get_db)):
    return test_service.get_test_runs(db)


@router.post("/", response_model=TestRunResponse, status_code=status.HTTP_201_CREATED, summary="Create a test run")
def create_test(data: TestRunCreate, db: Session = Depends(get_db)):
    return test_service.create_test_run(db, data)


@router.get("/{test_run_id}", response_model=TestRunResponse, summary="Get test run details")
def get_test(test_run_id: int, db: Session = Depends(get_db)):
    return test_service.get_test_run(db, test_run_id)


@router.delete("/{test_run_id}", summary="Delete a test run")
def delete_test(test_run_id: int, db: Session = Depends(get_db)):
    return test_service.delete_test_run(db, test_run_id)


@router.get("/{test_run_id}/status", response_model=TestStatusResponse, summary="Get test run status")
def get_test_status(test_run_id: int, db: Session = Depends(get_db)):
    return test_service.get_test_status(db, test_run_id)


@router.get("/{test_run_id}/logs", response_model=TestLogsResponse, summary="Get test run logs")
def get_test_logs(test_run_id: int, db: Session = Depends(get_db)):
    return test_service.get_test_logs(db, test_run_id)


@router.get("/{test_run_id}/persona-runs", response_model=List[PersonaRunResponse], summary="List persona runs for a test run")
def list_persona_runs(test_run_id: int, db: Session = Depends(get_db)):
    return test_service.get_persona_runs(db, test_run_id)


@router.get("/persona-runs/{persona_run_id}", response_model=PersonaRunResponse, summary="Get a persona run by ID")
def get_persona_run(persona_run_id: int, db: Session = Depends(get_db)):
    return test_service.get_persona_run(db, persona_run_id)


@router.get("/persona-runs/{persona_run_id}/steps", response_model=List[JourneyStepResponse], summary="List journey steps for a persona run")
def list_journey_steps(persona_run_id: int, db: Session = Depends(get_db)):
    return test_service.get_journey_steps(db, persona_run_id)


@router.post("/{test_run_id}/run", summary="Start real Playwright browser execution for a test run")
async def run_test(test_run_id: int, db: Session = Depends(get_db)):
    tr = test_service.get_test_run(db, test_run_id)
    await execution_manager.start_execution(test_run_id)
    return {"started": True, "test_run_id": tr.id, "status": "running"}


@router.post("/{test_run_id}/cancel", summary="Cancel a running or pending test run")
def cancel_test(test_run_id: int, db: Session = Depends(get_db)):
    tr = test_service.get_test_run(db, test_run_id)
    signalled = execution_manager.request_cancel(test_run_id)
    if not signalled and tr.status in ("pending", "running"):
        tr.status = "cancelled"
        for pr in tr.persona_runs:
            if pr.status in ("pending", "running"):
                pr.status = "cancelled"
        db.commit()
    return {"cancelled": True, "test_run_id": tr.id, "signalled": signalled}


@router.get("/{test_run_id}/events", summary="Stream live test execution updates via Server-Sent Events")
async def stream_test_events(test_run_id: int, db: Session = Depends(get_db)):
    tr = test_service.get_test_run(db, test_run_id)

    async def event_generator():
        q = execution_manager.subscribe(test_run_id)
        try:
            # Send initial snapshot immediately
            snapshot = execution_manager.live_state.get(test_run_id) or {
                "event": "test_status",
                "test_run_id": tr.id,
                "status": tr.status,
                "total_steps": tr.total_steps,
                "completed_steps": tr.completed_steps,
                "progress_percent": round((tr.completed_steps / tr.total_steps * 100.0), 1) if tr.total_steps else 0.0,
                "current_url": tr.target_url,
                "logs": tr.logs or [],
            }
            yield f"data: {json.dumps(snapshot)}\n\n"

            if tr.status in ("completed", "failed", "cancelled") and not execution_manager.is_running(test_run_id):
                return

            while True:
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=15.0)
                    yield f"data: {json.dumps(msg)}\n\n"
                    if msg.get("event") == "test_completed":
                        break
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            execution_manager.unsubscribe(test_run_id, q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
