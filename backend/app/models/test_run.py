"""TestRun SQLAlchemy model."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float, JSON
from sqlalchemy.orm import relationship
from ..database import Base


class TestRun(Base):
    __tablename__ = "test_runs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    target_url = Column(String(500), nullable=False)
    journey_id = Column(Integer, ForeignKey("journeys.id", ondelete="SET NULL"), nullable=True)
    journey_ids = Column(JSON, default=list)
    persona_id = Column(Integer, ForeignKey("personas.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(20), default="pending")  # pending|running|completed|failed|cancelled
    target_mode = Column(String(20), default="demo")  # demo | custom
    ux_issue_mode = Column(Integer, default=0)  # 0=off, 1=on
    capture_screenshots = Column(Integer, default=1)  # 0=off, 1=on
    run_accessibility = Column(Integer, default=1)  # 0=off, 1=on
    run_ai_analysis = Column(Integer, default=1)  # 0=off, 1=on
    max_execution_seconds = Column(Integer, default=120)
    max_steps = Column(Integer, default=15)
    testing_goal = Column(Text, nullable=True)
    journey_description = Column(Text, nullable=True)
    journey_steps = Column(Text)
    total_steps = Column(Integer, default=0)
    completed_steps = Column(Integer, default=0)
    ux_score = Column(Float, nullable=True)
    accessibility_score = Column(Float, nullable=True)
    summary = Column(Text, nullable=True)
    logs = Column(JSON, default=list)
    duration_seconds = Column(Float, nullable=True)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    journey = relationship("Journey", back_populates="test_runs")
    persona = relationship("Persona", backref="test_runs")
    persona_runs = relationship("PersonaRun", back_populates="test_run", cascade="all, delete-orphan")
    findings = relationship("Finding", back_populates="test_run", cascade="all, delete-orphan")
