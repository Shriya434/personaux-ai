"""Findings and Finding Review REST API endpoints."""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from ...database import get_db
from ...schemas.finding import FindingCreate, FindingResponse, ReviewCreate, ReviewRecordResponse
from ...services import finding_service

router = APIRouter()


@router.get("/", response_model=List[FindingResponse], summary="List UX findings")
def list_findings(
    test_run_id: Optional[int] = Query(None),
    severity: Optional[str] = Query(None),
    finding_type: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
):
    return finding_service.get_findings(db, test_run_id, severity, finding_type, status_filter)


@router.get("/{finding_id}", response_model=FindingResponse, summary="Get a finding by ID")
def get_finding(finding_id: int, db: Session = Depends(get_db)):
    return finding_service.get_finding(db, finding_id)


@router.post("/", response_model=FindingResponse, status_code=status.HTTP_201_CREATED, summary="Create a finding")
def create_finding(data: FindingCreate, db: Session = Depends(get_db)):
    return finding_service.create_finding(db, data)


@router.post("/{finding_id}/review", response_model=FindingResponse, summary="Review a finding (accept/reject/fixed/open)")
def review_finding(finding_id: int, review: ReviewCreate, db: Session = Depends(get_db)):
    return finding_service.review_finding(db, finding_id, review)


@router.get("/{finding_id}/reviews", response_model=List[ReviewRecordResponse], summary="Get review history for a finding")
def get_finding_reviews(finding_id: int, db: Session = Depends(get_db)):
    finding = finding_service.get_finding(db, finding_id)
    return finding.reviews
