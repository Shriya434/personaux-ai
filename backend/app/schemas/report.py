"""Pydantic schemas for Reports and Comparisons."""
from datetime import datetime
from typing import Optional, Dict, List
from pydantic import BaseModel
from .finding import FindingResponse


class ReportSummaryResponse(BaseModel):
    test_run_id: int
    name: str
    target_url: str
    status: str
    ux_issue_mode: int
    ux_score: Optional[float] = None
    accessibility_score: Optional[float] = None
    duration_seconds: Optional[float] = None
    total_findings: int
    severity_counts: Dict[str, int]
    type_counts: Dict[str, int]
    status_counts: Dict[str, int]
    persona_count: int
    summary: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None
    findings: List[FindingResponse] = []


class PersonaPerformanceItem(BaseModel):
    persona_id: int
    persona_name: str
    status: str
    ux_score: Optional[float] = None
    accessibility_score: Optional[float] = None
    completed_steps: int
    total_steps: int
    findings_count: int


class RunComparisonItem(BaseModel):
    test_run_id: int
    name: str
    target_url: str
    ux_issue_mode: int
    status: str
    ux_score: Optional[float] = None
    accessibility_score: Optional[float] = None
    journey_completion_rate: float = 0.0
    test_success_rate: float = 0.0
    total_steps: int = 0
    completed_steps: int = 0
    total_findings: int
    critical_count: int = 0
    high_count: int = 0
    critical_high_count: int
    accessibility_count: int = 0
    severity_counts: Dict[str, int]
    duration_seconds: Optional[float] = None
    persona_performance: List[PersonaPerformanceItem] = []
    created_at: datetime


class ComparisonIssueItem(BaseModel):
    title: str
    severity: str
    category: str
    persona_name: Optional[str] = None
    journey_name: Optional[str] = None


class ComparisonResponse(BaseModel):
    baseline: RunComparisonItem
    candidate: RunComparisonItem
    ux_score_delta: Optional[float] = None
    accessibility_score_delta: Optional[float] = None
    findings_delta: int
    critical_high_delta: int
    completion_rate_delta: float = 0.0
    success_rate_delta: float = 0.0
    resolved_issues: List[ComparisonIssueItem] = []
    remaining_issues: List[ComparisonIssueItem] = []
    new_issues: List[ComparisonIssueItem] = []
    improved_journeys: List[str] = []
    worsened_journeys: List[str] = []
