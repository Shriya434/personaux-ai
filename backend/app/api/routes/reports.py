"""Reports and Test Run Comparison REST API endpoints."""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ...database import get_db
from ...schemas.report import ReportSummaryResponse, ComparisonResponse
from ...services import finding_service

router = APIRouter()


@router.get("/", response_model=List[ReportSummaryResponse], summary="List all test run reports")
def list_reports(db: Session = Depends(get_db)):
    return finding_service.get_reports(db)


@router.get("/compare", response_model=ComparisonResponse, summary="Compare two test runs")
def compare_runs(
    baseline_id: int = Query(..., description="Baseline test run ID"),
    candidate_id: int = Query(..., description="Candidate test run ID"),
    db: Session = Depends(get_db),
):
    return finding_service.compare_test_runs(db, baseline_id, candidate_id)


@router.get("/export/csv", summary="Export findings as CSV")
def export_csv(
    test_run_id: Optional[int] = Query(None, description="Optional test run ID filter"),
    db: Session = Depends(get_db),
):
    csv_data = finding_service.export_findings_csv(db, test_run_id)
    filename = f"personaux-findings-run-{test_run_id}.csv" if test_run_id else "personaux-findings-all.csv"
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{test_run_id}/export/pdf", summary="Export test run report as PDF")
def export_pdf(test_run_id: int, db: Session = Depends(get_db)):
    pdf_bytes = finding_service.export_report_pdf(db, test_run_id)
    filename = f"personaux-report-run-{test_run_id}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{test_run_id}", response_model=ReportSummaryResponse, summary="Get report for a test run")
def get_report(test_run_id: int, db: Session = Depends(get_db)):
    return finding_service.get_report(db, test_run_id)
