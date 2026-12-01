"""Journey SQLAlchemy model."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, JSON
from sqlalchemy.orm import relationship
from ..database import Base


class Journey(Base):
    __tablename__ = "journeys"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, unique=True)
    description = Column(Text)
    start_url = Column(String(500), nullable=False)
    optional_url = Column(String(500), nullable=True)
    steps = Column(JSON, default=list)  # list of step dicts/strings
    expected_outcome = Column(Text)
    interaction_hints = Column(Text, nullable=True)
    is_default = Column(Integer, default=0)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    test_runs = relationship("TestRun", back_populates="journey")
