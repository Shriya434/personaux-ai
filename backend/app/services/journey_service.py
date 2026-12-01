"""Journey CRUD service."""
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from ..models.journey import Journey
from ..schemas.journey import JourneyCreate, JourneyUpdate


def get_journeys(db: Session):
    return db.query(Journey).order_by(Journey.is_default.desc(), Journey.id.asc()).all()


def get_journey(db: Session, journey_id: int) -> Journey:
    journey = db.query(Journey).filter(Journey.id == journey_id).first()
    if not journey:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Journey {journey_id} not found")
    return journey


def create_journey(db: Session, data: JourneyCreate) -> Journey:
    existing = db.query(Journey).filter(Journey.name == data.name).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Journey '{data.name}' already exists")
    journey = Journey(**data.model_dump(), is_default=0)
    db.add(journey)
    db.commit()
    db.refresh(journey)
    return journey


def update_journey(db: Session, journey_id: int, data: JourneyUpdate) -> Journey:
    journey = get_journey(db, journey_id)
    updates = data.model_dump(exclude_unset=True)
    if "name" in updates and updates["name"] != journey.name:
        dup = db.query(Journey).filter(Journey.name == updates["name"]).first()
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Journey '{updates['name']}' already exists")
    for key, value in updates.items():
        setattr(journey, key, value)
    db.commit()
    db.refresh(journey)
    return journey


def delete_journey(db: Session, journey_id: int) -> dict:
    journey = get_journey(db, journey_id)
    db.delete(journey)
    db.commit()
    return {"deleted": True, "id": journey_id}
