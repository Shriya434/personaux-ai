"""Pydantic schemas for PersonaRun and JourneyStep."""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel


class JourneyStepResponse(BaseModel):
    id: int
    persona_run_id: int
    step_number: int
    action: str
    description: Optional[str] = None
    target_selector: Optional[str] = None
    url: Optional[str] = None
    status: str
    screenshot_path: Optional[str] = None
    duration_ms: Optional[int] = None
    ai_thought: Optional[str] = None
    friction_detected: int
    error_message: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class PersonaRunResponse(BaseModel):
    id: int
    test_run_id: int
    persona_id: int
    status: str
    ux_score: Optional[float] = None
    accessibility_score: Optional[float] = None
    total_steps: int
    completed_steps: int
    duration_seconds: Optional[float] = None
    summary: Optional[str] = None
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    journey_steps: List[JourneyStepResponse] = []

    class Config:
        from_attributes = True
