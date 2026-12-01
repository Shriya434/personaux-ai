"""Pydantic schemas for TestRun."""
from datetime import datetime
from typing import Optional, List, Any, Literal
from pydantic import BaseModel, Field
from .finding import FindingResponse
from .persona_run import PersonaRunResponse


class TestRunCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    target_url: str = Field(..., min_length=1, max_length=500)
    journey_id: Optional[int] = None
    journey_ids: List[int] = Field(default_factory=list)
    persona_id: Optional[int] = None
    persona_ids: List[int] = Field(default_factory=list)
    target_mode: Literal["demo", "custom"] = "demo"
    ux_issue_mode: bool = False
    capture_screenshots: bool = True
    run_accessibility: bool = True
    run_ai_analysis: bool = True
    max_execution_seconds: int = Field(120, ge=15, le=1800)
    max_steps: int = Field(15, ge=3, le=30)
    testing_goal: Optional[str] = Field(None, max_length=1000)
    journey_description: Optional[str] = Field(None, max_length=2000)
    journey_steps: Optional[str] = None


class PlanJourneyRequest(BaseModel):
    target_url: str = Field(..., min_length=1, max_length=500)
    target_mode: Literal["demo", "custom"] = "custom"
    testing_goal: Optional[str] = Field(None, max_length=1000)
    journey_description: Optional[str] = Field(None, max_length=2000)
    max_steps: int = Field(8, ge=3, le=20)


class PlannedStepSchema(BaseModel):
    step: int
    action: str
    description: str
    target_text: Optional[str] = None
    selector: Optional[str] = None
    url: Optional[str] = None
    hint: Optional[str] = None


class PlanJourneyResponse(BaseModel):
    target_url: str
    website_title: str
    detected_purpose: str
    testable: bool = True
    testability_reason: Optional[str] = None
    auth_required: bool = False
    captcha_detected: bool = False
    suggested_goals: List[str] = []
    planned_steps: List[PlannedStepSchema] = []
    planner_engine: str = "dom+rule_based"


class TestRunResponse(BaseModel):
    id: int
    name: str
    target_url: str
    journey_id: Optional[int] = None
    journey_ids: List[int] = []
    persona_id: Optional[int] = None
    status: str
    target_mode: str = "demo"
    ux_issue_mode: int
    capture_screenshots: int = 1
    run_accessibility: int = 1
    run_ai_analysis: int = 1
    max_execution_seconds: int = 120
    max_steps: int = 15
    testing_goal: Optional[str] = None
    journey_description: Optional[str] = None
    journey_steps: Optional[str] = None
    total_steps: int
    completed_steps: int
    ux_score: Optional[float] = None
    accessibility_score: Optional[float] = None
    summary: Optional[str] = None
    logs: List[Any] = []
    duration_seconds: Optional[float] = None
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    persona_runs: List[PersonaRunResponse] = []
    findings: List[FindingResponse] = []

    class Config:
        from_attributes = True


class TestStatusResponse(BaseModel):
    id: int
    name: str
    status: str
    total_steps: int
    completed_steps: int
    progress_percent: float
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    error_message: Optional[str] = None


class TestLogsResponse(BaseModel):
    id: int
    status: str
    logs: List[Any] = []
