"""PersonaRun SQLAlchemy model."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from ..database import Base


class PersonaRun(Base):
    __tablename__ = "persona_runs"

    id = Column(Integer, primary_key=True, index=True)
    test_run_id = Column(Integer, ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False)
    persona_id = Column(Integer, ForeignKey("personas.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(20), default="pending")  # pending|running|completed|failed
    ux_score = Column(Float, nullable=True)
    accessibility_score = Column(Float, nullable=True)
    total_steps = Column(Integer, default=0)
    completed_steps = Column(Integer, default=0)
    duration_seconds = Column(Float, nullable=True)
    summary = Column(Text, nullable=True)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    test_run = relationship("TestRun", back_populates="persona_runs")
    persona = relationship("Persona", back_populates="persona_runs")
    journey_steps = relationship("JourneyStep", back_populates="persona_run", cascade="all, delete-orphan", order_by="JourneyStep.step_number")
    findings = relationship("Finding", back_populates="persona_run")
