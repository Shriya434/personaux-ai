"""Pydantic schemas for Journey."""
from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, Field


class JourneyBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = None
    start_url: str = Field(..., min_length=1, max_length=500)
    optional_url: Optional[str] = Field(None, max_length=500)
    steps: List[Any] = Field(default_factory=list)
    expected_outcome: Optional[str] = None
    interaction_hints: Optional[str] = None


class JourneyCreate(JourneyBase):
    pass


class JourneyUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    description: Optional[str] = None
    start_url: Optional[str] = Field(None, min_length=1, max_length=500)
    optional_url: Optional[str] = Field(None, max_length=500)
    steps: Optional[List[Any]] = None
    expected_outcome: Optional[str] = None
    interaction_hints: Optional[str] = None


class JourneyResponse(JourneyBase):
    id: int
    is_default: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
