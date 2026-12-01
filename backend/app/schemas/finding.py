"""Pydantic schemas for Finding and ReviewRecord."""
from datetime import datetime
from typing import Optional, List, Literal
from pydantic import BaseModel, Field


class FindingBase(BaseModel):
    step_number: Optional[int] = None
    finding_type: Optional[str] = None
    category: Optional[str] = "Interaction"
    severity: Optional[Literal["critical", "high", "medium", "low", "info"]] = "medium"
    title: str = Field(..., min_length=1, max_length=300)
    persona_name: Optional[str] = None
    journey_name: Optional[str] = None
    description: Optional[str] = None
    evidence: Optional[str] = None
    user_impact: Optional[str] = None
    explanation: Optional[str] = None
    suggested_fix: Optional[str] = None
    confidence_score: Optional[float] = 0.85
    screenshot_path: Optional[str] = None
    element_selector: Optional[str] = None
    page_url: Optional[str] = None
    wcag_criteria: Optional[str] = None
    axe_rule_id: Optional[str] = None
    impact_score: Optional[float] = None


class FindingCreate(FindingBase):
    test_run_id: int
    persona_run_id: Optional[int] = None


class FindingUpdate(BaseModel):
    status: Optional[Literal["open", "accepted", "rejected", "fixed"]] = None


class ReviewCreate(BaseModel):
    decision: Literal["open", "accepted", "rejected", "fixed"]
    reviewer_name: str = Field(default="UX Reviewer", min_length=1, max_length=100)
    comment: Optional[str] = None


class ReviewRecordResponse(BaseModel):
    id: int
    finding_id: int
    decision: str
    reviewer_name: str
    comment: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class FindingResponse(FindingBase):
    id: int
    test_run_id: int
    persona_run_id: Optional[int] = None
    status: str
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    reviews: List[ReviewRecordResponse] = []

    class Config:
        from_attributes = True
