"""Persona SQLAlchemy model."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, JSON
from sqlalchemy.orm import relationship
from ..database import Base


class Persona(Base):
    __tablename__ = "personas"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    age = Column(Integer)
    occupation = Column(String(100))
    tech_savviness = Column(String(20), default="medium")  # low | medium | high
    goals = Column(Text)
    frustrations = Column(Text)
    behaviour_traits = Column(JSON, default=list)
    accessibility_needs = Column(JSON, default=list)
    testing_focus = Column(Text, default="")
    difficulty_level = Column(String(20), default="medium")  # easy | medium | hard
    description = Column(Text)
    avatar_emoji = Column(String(10), default="👤")
    is_default = Column(Integer, default=0)  # boolean as int for SQLite
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    persona_runs = relationship("PersonaRun", back_populates="persona", cascade="all, delete-orphan")
