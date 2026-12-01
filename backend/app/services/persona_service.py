"""Persona CRUD service."""
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from ..models.persona import Persona
from ..schemas.persona import PersonaCreate, PersonaUpdate


def get_personas(db: Session):
    return db.query(Persona).order_by(Persona.is_default.desc(), Persona.id.asc()).all()


def get_persona(db: Session, persona_id: int) -> Persona:
    persona = db.query(Persona).filter(Persona.id == persona_id).first()
    if not persona:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Persona {persona_id} not found")
    return persona


def create_persona(db: Session, data: PersonaCreate) -> Persona:
    existing = db.query(Persona).filter(Persona.name == data.name).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Persona '{data.name}' already exists")
    persona = Persona(**data.model_dump(), is_default=0)
    db.add(persona)
    db.commit()
    db.refresh(persona)
    return persona


def update_persona(db: Session, persona_id: int, data: PersonaUpdate) -> Persona:
    persona = get_persona(db, persona_id)
    updates = data.model_dump(exclude_unset=True)
    if "name" in updates and updates["name"] != persona.name:
        dup = db.query(Persona).filter(Persona.name == updates["name"]).first()
        if dup:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Persona '{updates['name']}' already exists")
    for key, value in updates.items():
        setattr(persona, key, value)
    db.commit()
    db.refresh(persona)
    return persona


def delete_persona(db: Session, persona_id: int) -> dict:
    persona = get_persona(db, persona_id)
    db.delete(persona)
    db.commit()
    return {"deleted": True, "id": persona_id}
