"""Pydantic schemas for Persona."""
from datetime import datetime
from typing import Optional, List, Literal
from pydantic import BaseModel, Field


class PersonaBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    age: Optional[int] = Field(None, ge=1, le=120)
    occupation: Optional[str] = Field(None, max_length=100)
    tech_savviness: Literal["low", "medium", "high"] = "medium"
    goals: Optional[str] = None
    frustrations: Optional[str] = None
    behaviour_traits: List[str] = []
    accessibility_needs: List[str] = []
    testing_focus: Optional[str] = None
    difficulty_level: Literal["easy", "medium", "hard"] = "medium"
    description: Optional[str] = None
    avatar_emoji: str = "👤"


class PersonaCreate(PersonaBase):
    pass


class PersonaUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    age: Optional[int] = Field(None, ge=1, le=120)
    occupation: Optional[str] = Field(None, max_length=100)
    tech_savviness: Optional[Literal["low", "medium", "high"]] = None
    goals: Optional[str] = None
    frustrations: Optional[str] = None
    behaviour_traits: Optional[List[str]] = None
    accessibility_needs: Optional[List[str]] = None
    testing_focus: Optional[str] = None
    difficulty_level: Optional[Literal["easy", "medium", "hard"]] = None
    description: Optional[str] = None
    avatar_emoji: Optional[str] = None


class PersonaResponse(PersonaBase):
    id: int
    is_default: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
