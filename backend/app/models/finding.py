"""Finding SQLAlchemy model."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from ..database import Base


class Finding(Base):
    __tablename__ = "findings"

    id = Column(Integer, primary_key=True, index=True)
    test_run_id = Column(Integer, ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False)
    persona_run_id = Column(Integer, ForeignKey("persona_runs.id", ondelete="SET NULL"), nullable=True)
    step_number = Column(Integer)
    finding_type = Column(String(30))   # usability|accessibility|performance|content
    category = Column(String(50), default="Interaction")  # Navigation|Form usability|Interaction|Content clarity|Trust|Journey efficiency|Accessibility
    severity = Column(String(20))       # critical|high|medium|low|info
    title = Column(String(300), nullable=False)
    persona_name = Column(String(120), nullable=True)
    journey_name = Column(String(150), nullable=True)
    description = Column(Text)
    evidence = Column(Text, nullable=True)
    user_impact = Column(Text, nullable=True)
    explanation = Column(Text)
    suggested_fix = Column(Text)
    confidence_score = Column(Float, default=0.85)
    screenshot_path = Column(String(500))
    element_selector = Column(String(500))
    page_url = Column(String(500))
    wcag_criteria = Column(String(100))  # e.g. WCAG 2.1 AA 1.1.1
    axe_rule_id = Column(String(100))
    impact_score = Column(Float)
    status = Column(String(20), default="open")  # open|accepted|rejected|fixed
    reviewed_at = Column(DateTime)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    test_run = relationship("TestRun", back_populates="findings")
    persona_run = relationship("PersonaRun", back_populates="findings")
    reviews = relationship("ReviewRecord", back_populates="finding", cascade="all, delete-orphan")
