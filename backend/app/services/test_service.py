"""Test run service (creation, status, logs, persona runs, journey steps)."""
import json
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from ..models.test_run import TestRun
from ..models.persona_run import PersonaRun
from ..models.journey_step import JourneyStep
from ..models.persona import Persona
from ..models.journey import Journey
from ..schemas.test_run import TestRunCreate, TestStatusResponse, TestLogsResponse
from ..security.url_validator import validate_target_url


def get_test_runs(db: Session):
    return db.query(TestRun).order_by(TestRun.created_at.desc(), TestRun.id.desc()).all()


def get_test_run(db: Session, test_run_id: int) -> TestRun:
    test_run = db.query(TestRun).filter(TestRun.id == test_run_id).first()
    if not test_run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Test run {test_run_id} not found")
    return test_run


def create_test_run(db: Session, data: TestRunCreate) -> TestRun:
    raw_url = (data.target_url or "").strip()
    is_demo_url = "localhost:3001" in raw_url.lower() or "127.0.0.1:3001" in raw_url.lower()
    effective_mode = "demo" if (data.target_mode == "demo" and is_demo_url) else "custom"

    try:
        validated_url = validate_target_url(raw_url, effective_mode)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    # Resolve journey IDs (only attach ShopEasy journeys when testing the ShopEasy demo URL)
    journey_ids = list(dict.fromkeys(data.journey_ids)) if effective_mode == "demo" else []
    if effective_mode == "demo" and data.journey_id is not None and data.journey_id not in journey_ids:
        journey_ids.insert(0, data.journey_id)

    journeys = []
    for jid in journey_ids:
        journey = db.query(Journey).filter(Journey.id == jid).first()
        if not journey:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Journey {jid} not found")
        journeys.append(journey)

    # Resolve persona IDs
    persona_ids = list(dict.fromkeys(data.persona_ids))
    if data.persona_id is not None and data.persona_id not in persona_ids:
        persona_ids.insert(0, data.persona_id)

    for pid in persona_ids:
        if not db.query(Persona).filter(Persona.id == pid).first():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Persona {pid} not found")

    combined_steps = []
    for j in journeys:
        if j.steps:
            combined_steps.extend(j.steps)

    steps_json = data.journey_steps
    custom_steps_list = []
    if steps_json:
        try:
            parsed_steps = json.loads(steps_json)
            if isinstance(parsed_steps, list):
                custom_steps_list = parsed_steps
        except Exception:
            custom_steps_list = []

    if custom_steps_list:
        steps_per_persona = min(len(custom_steps_list), data.max_steps)
    elif combined_steps:
        steps_per_persona = min(len(combined_steps), data.max_steps)
        steps_json = json.dumps(combined_steps)
    else:
        # Universal goal-based test: will be dynamically inspected & planned at execution start
        steps_per_persona = min(5, data.max_steps)

    total_steps = steps_per_persona * max(1, len(persona_ids))

    now_iso = datetime.now(timezone.utc).isoformat()
    test_run = TestRun(
        name=data.name,
        target_url=validated_url,
        journey_id=journey_ids[0] if journey_ids else None,
        journey_ids=journey_ids,
        persona_id=persona_ids[0] if persona_ids else None,
        status="pending",
        target_mode=effective_mode,
        ux_issue_mode=1 if (effective_mode == "demo" and data.ux_issue_mode) else 0,
        capture_screenshots=1 if data.capture_screenshots else 0,
        run_accessibility=1 if data.run_accessibility else 0,
        run_ai_analysis=1 if data.run_ai_analysis else 0,
        max_execution_seconds=data.max_execution_seconds,
        max_steps=data.max_steps,
        testing_goal=data.testing_goal,
        journey_description=data.journey_description,
        journey_steps=steps_json,
        total_steps=total_steps,
        completed_steps=0,
        logs=[
            {
                "timestamp": now_iso,
                "level": "info",
                "message": (
                    f"Test run '{data.name}' created with status=pending "
                    f"(mode={data.target_mode}, journeys={len(journey_ids)}, personas={len(persona_ids)}, "
                    f"screenshots={data.capture_screenshots}, a11y={data.run_accessibility}, "
                    f"ai={data.run_ai_analysis}, max_time={data.max_execution_seconds}s)"
                ),
            }
        ],
    )
    db.add(test_run)
    db.flush()

    for pid in persona_ids:
        p_run = PersonaRun(
            test_run_id=test_run.id,
            persona_id=pid,
            status="pending",
            total_steps=steps_per_persona,
            completed_steps=0,
        )
        db.add(p_run)

    db.commit()
    db.refresh(test_run)
    return test_run


def delete_test_run(db: Session, test_run_id: int) -> dict:
    test_run = get_test_run(db, test_run_id)
    db.delete(test_run)
    db.commit()
    return {"deleted": True, "id": test_run_id}


def get_test_status(db: Session, test_run_id: int) -> TestStatusResponse:
    tr = get_test_run(db, test_run_id)
    pct = (tr.completed_steps / tr.total_steps * 100.0) if tr.total_steps > 0 else 0.0
    return TestStatusResponse(
        id=tr.id,
        name=tr.name,
        status=tr.status,
        total_steps=tr.total_steps,
        completed_steps=tr.completed_steps,
        progress_percent=round(pct, 1),
        started_at=tr.started_at,
        completed_at=tr.completed_at,
        error_message=tr.error_message,
    )


def get_test_logs(db: Session, test_run_id: int) -> TestLogsResponse:
    tr = get_test_run(db, test_run_id)
    return TestLogsResponse(id=tr.id, status=tr.status, logs=tr.logs or [])


def get_persona_runs(db: Session, test_run_id: int):
    get_test_run(db, test_run_id)
    return db.query(PersonaRun).filter(PersonaRun.test_run_id == test_run_id).all()


def get_persona_run(db: Session, persona_run_id: int) -> PersonaRun:
    pr = db.query(PersonaRun).filter(PersonaRun.id == persona_run_id).first()
    if not pr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"PersonaRun {persona_run_id} not found")
    return pr


def get_journey_steps(db: Session, persona_run_id: int):
    get_persona_run(db, persona_run_id)
    return (
        db.query(JourneyStep)
        .filter(JourneyStep.persona_run_id == persona_run_id)
        .order_by(JourneyStep.step_number.asc())
        .all()
    )
