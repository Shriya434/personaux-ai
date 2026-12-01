"""JourneyStep SQLAlchemy model."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from ..database import Base


class JourneyStep(Base):
    __tablename__ = "journey_steps"

    id = Column(Integer, primary_key=True, index=True)
    persona_run_id = Column(Integer, ForeignKey("persona_runs.id", ondelete="CASCADE"), nullable=False)
    step_number = Column(Integer, nullable=False)
    action = Column(String(50), nullable=False)  # navigate|click|fill|verify|screenshot
    description = Column(Text)
    target_selector = Column(String(500))
    url = Column(String(500))
    status = Column(String(20), default="pending")  # pending|passed|failed|warning
    screenshot_path = Column(String(500))
    duration_ms = Column(Integer)
    ai_thought = Column(Text)
    friction_detected = Column(Integer, default=0)
    error_message = Column(Text)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    persona_run = relationship("PersonaRun", back_populates="journey_steps")
