"""Personas REST API endpoints."""
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ...database import get_db
from ...schemas.persona import PersonaCreate, PersonaUpdate, PersonaResponse
from ...services import persona_service

router = APIRouter()


@router.get("/", response_model=List[PersonaResponse], summary="List all personas")
def list_personas(db: Session = Depends(get_db)):
    return persona_service.get_personas(db)


@router.get("/{persona_id}", response_model=PersonaResponse, summary="Get a persona by ID")
def get_persona(persona_id: int, db: Session = Depends(get_db)):
    return persona_service.get_persona(db, persona_id)


@router.post("/", response_model=PersonaResponse, status_code=status.HTTP_201_CREATED, summary="Create a persona")
def create_persona(data: PersonaCreate, db: Session = Depends(get_db)):
    return persona_service.create_persona(db, data)


@router.put("/{persona_id}", response_model=PersonaResponse, summary="Update a persona")
def update_persona(persona_id: int, data: PersonaUpdate, db: Session = Depends(get_db)):
    return persona_service.update_persona(db, persona_id, data)


@router.delete("/{persona_id}", summary="Delete a persona")
def delete_persona(persona_id: int, db: Session = Depends(get_db)):
    return persona_service.delete_persona(db, persona_id)
