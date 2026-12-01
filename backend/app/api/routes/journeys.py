"""Journeys REST API endpoints."""
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ...database import get_db
from ...schemas.journey import JourneyCreate, JourneyUpdate, JourneyResponse
from ...services import journey_service

router = APIRouter()


@router.get("/", response_model=List[JourneyResponse], summary="List all journeys")
def list_journeys(db: Session = Depends(get_db)):
    return journey_service.get_journeys(db)


@router.get("/{journey_id}", response_model=JourneyResponse, summary="Get a journey by ID")
def get_journey(journey_id: int, db: Session = Depends(get_db)):
    return journey_service.get_journey(db, journey_id)


@router.post("/", response_model=JourneyResponse, status_code=status.HTTP_201_CREATED, summary="Create a journey")
def create_journey(data: JourneyCreate, db: Session = Depends(get_db)):
    return journey_service.create_journey(db, data)


@router.put("/{journey_id}", response_model=JourneyResponse, summary="Update a journey")
def update_journey(journey_id: int, data: JourneyUpdate, db: Session = Depends(get_db)):
    return journey_service.update_journey(db, journey_id, data)


@router.delete("/{journey_id}", summary="Delete a journey")
def delete_journey(journey_id: int, db: Session = Depends(get_db)):
    return journey_service.delete_journey(db, journey_id)
