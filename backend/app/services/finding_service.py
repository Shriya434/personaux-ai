"""Findings, reviews, reports, and comparison service."""
import csv
import io
from datetime import datetime, timezone
from typing import Optional
from fastapi import HTTPException, status
from fpdf import FPDF
from sqlalchemy.orm import Session

from ..models.finding import Finding
from ..models.review_record import ReviewRecord
from ..models.test_run import TestRun
from ..models.persona import Persona
from ..models.journey import Journey
from ..schemas.finding import FindingCreate, ReviewCreate
from ..schemas.report import (
    ReportSummaryResponse,
    RunComparisonItem,
    ComparisonResponse,
    PersonaPerformanceItem,
    ComparisonIssueItem,
)


def get_findings(
    db: Session,
    test_run_id: Optional[int] = None,
    severity: Optional[str] = None,
    finding_type: Optional[str] = None,
    finding_status: Optional[str] = None,
):
    q = db.query(Finding)
    if test_run_id is not None:
        q = q.filter(Finding.test_run_id == test_run_id)
    if severity:
        q = q.filter(Finding.severity == severity)
    if finding_type:
        q = q.filter(Finding.finding_type == finding_type)
    if finding_status:
        q = q.filter(Finding.status == finding_status)
    return q.order_by(Finding.id.desc()).all()


def get_finding(db: Session, finding_id: int) -> Finding:
    finding = db.query(Finding).filter(Finding.id == finding_id).first()
    if not finding:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Finding {finding_id} not found")
    return finding


def create_finding(db: Session, data: FindingCreate) -> Finding:
    tr = db.query(TestRun).filter(TestRun.id == data.test_run_id).first()
    if not tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Test run {data.test_run_id} not found")
    finding = Finding(**data.model_dump())
    db.add(finding)
    db.commit()
    db.refresh(finding)
    return finding


def review_finding(db: Session, finding_id: int, review: ReviewCreate) -> Finding:
    finding = get_finding(db, finding_id)
    now = datetime.now(timezone.utc)
    finding.status = review.decision
    finding.reviewed_at = now

    record = ReviewRecord(
        finding_id=finding.id,
        decision=review.decision,
        reviewer_name=review.reviewer_name,
        comment=review.comment,
    )
    db.add(record)
    db.commit()
    db.refresh(finding)
    return finding


def _build_severity_counts(findings: list[Finding]) -> dict[str, int]:
    counts = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
    for f in findings:
        key = (f.severity or "info").lower()
        counts[key] = counts.get(key, 0) + 1
    return counts


def get_reports(db: Session) -> list[ReportSummaryResponse]:
    runs = db.query(TestRun).order_by(TestRun.created_at.desc(), TestRun.id.desc()).all()
    return [build_report_for_run(tr) for tr in runs]


def get_report(db: Session, test_run_id: int) -> ReportSummaryResponse:
    tr = db.query(TestRun).filter(TestRun.id == test_run_id).first()
    if not tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Test run {test_run_id} not found")
    return build_report_for_run(tr)


def build_report_for_run(tr: TestRun) -> ReportSummaryResponse:
    findings = tr.findings or []
    severity_counts = _build_severity_counts(findings)
    type_counts: dict[str, int] = {}
    status_counts = {"open": 0, "accepted": 0, "rejected": 0, "fixed": 0}

    for f in findings:
        ftype = (f.finding_type or "usability").lower()
        type_counts[ftype] = type_counts.get(ftype, 0) + 1
        st = (f.status or "open").lower()
        status_counts[st] = status_counts.get(st, 0) + 1

    return ReportSummaryResponse(
        test_run_id=tr.id,
        name=tr.name,
        target_url=tr.target_url,
        status=tr.status,
        ux_issue_mode=tr.ux_issue_mode,
        ux_score=tr.ux_score,
        accessibility_score=tr.accessibility_score,
        duration_seconds=tr.duration_seconds,
        total_findings=len(findings),
        severity_counts=severity_counts,
        type_counts=type_counts,
        status_counts=status_counts,
        persona_count=len(tr.persona_runs or []),
        summary=tr.summary,
        created_at=tr.created_at,
        completed_at=tr.completed_at,
        findings=findings,
    )


def compare_test_runs(db: Session, baseline_id: int, candidate_id: int) -> ComparisonResponse:
    base_tr = db.query(TestRun).filter(TestRun.id == baseline_id).first()
    if not base_tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Baseline test run {baseline_id} not found")
    cand_tr = db.query(TestRun).filter(TestRun.id == candidate_id).first()
    if not cand_tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Candidate test run {candidate_id} not found")

    persona_names = {p.id: p.name for p in db.query(Persona).all()}

    def to_item(tr: TestRun) -> RunComparisonItem:
        findings = tr.findings or []
        sev = _build_severity_counts(findings)
        a11y_count = sum(1 for f in findings if f.finding_type == "accessibility" or f.category == "Accessibility")
        comp_rate = round((tr.completed_steps / tr.total_steps * 100.0), 1) if tr.total_steps else 0.0

        all_steps = [js for pr in (tr.persona_runs or []) for js in (pr.journey_steps or [])]
        passed_steps = sum(1 for js in all_steps if js.status == "passed")
        succ_rate = round((passed_steps / len(all_steps) * 100.0), 1) if all_steps else 0.0

        perf: list[PersonaPerformanceItem] = []
        for pr in (tr.persona_runs or []):
            pr_findings = sum(1 for f in findings if f.persona_run_id == pr.id)
            perf.append(PersonaPerformanceItem(
                persona_id=pr.persona_id,
                persona_name=persona_names.get(pr.persona_id, f"Persona #{pr.persona_id}"),
                status=pr.status,
                ux_score=pr.ux_score,
                accessibility_score=pr.accessibility_score,
                completed_steps=pr.completed_steps,
                total_steps=pr.total_steps,
                findings_count=pr_findings,
            ))

        return RunComparisonItem(
            test_run_id=tr.id,
            name=tr.name,
            target_url=tr.target_url,
            ux_issue_mode=tr.ux_issue_mode,
            status=tr.status,
            ux_score=tr.ux_score,
            accessibility_score=tr.accessibility_score,
            journey_completion_rate=comp_rate,
            test_success_rate=succ_rate,
            total_steps=tr.total_steps,
            completed_steps=tr.completed_steps,
            total_findings=len(findings),
            critical_count=sev["critical"],
            high_count=sev["high"],
            critical_high_count=sev["critical"] + sev["high"],
            accessibility_count=a11y_count,
            severity_counts=sev,
            duration_seconds=tr.duration_seconds,
            persona_performance=perf,
            created_at=tr.created_at,
        )

    base_item = to_item(base_tr)
    cand_item = to_item(cand_tr)

    def issue_key(f: Finding) -> tuple[str, str]:
        return ((f.title or "").strip().lower(), (f.category or "Interaction").strip().lower())

    base_map: dict[tuple[str, str], Finding] = {}
    for f in (base_tr.findings or []):
        base_map.setdefault(issue_key(f), f)
    cand_map: dict[tuple[str, str], Finding] = {}
    for f in (cand_tr.findings or []):
        cand_map.setdefault(issue_key(f), f)

    def to_issue_item(f: Finding) -> ComparisonIssueItem:
        return ComparisonIssueItem(
            title=f.title,
            severity=f.severity or "medium",
            category=f.category or "Interaction",
            persona_name=f.persona_name,
            journey_name=f.journey_name,
        )

    resolved_issues = [to_issue_item(f) for k, f in base_map.items() if k not in cand_map]
    remaining_issues = [to_issue_item(f) for k, f in cand_map.items() if k in base_map]
    new_issues = [to_issue_item(f) for k, f in cand_map.items() if k not in base_map]

    # Compare per-journey finding counts
    base_j_counts: dict[str, int] = {}
    for f in (base_tr.findings or []):
        jn = f.journey_name or "Default Journey"
        base_j_counts[jn] = base_j_counts.get(jn, 0) + 1
    cand_j_counts: dict[str, int] = {}
    for f in (cand_tr.findings or []):
        jn = f.journey_name or "Default Journey"
        cand_j_counts[jn] = cand_j_counts.get(jn, 0) + 1

    all_journeys = set(base_j_counts.keys()) | set(cand_j_counts.keys())
    improved_journeys = [j for j in sorted(all_journeys) if cand_j_counts.get(j, 0) < base_j_counts.get(j, 0)]
    worsened_journeys = [j for j in sorted(all_journeys) if cand_j_counts.get(j, 0) > base_j_counts.get(j, 0)]

    ux_delta = (
        round(cand_item.ux_score - base_item.ux_score, 2)
        if cand_item.ux_score is not None and base_item.ux_score is not None
        else None
    )
    a11y_delta = (
        round(cand_item.accessibility_score - base_item.accessibility_score, 2)
        if cand_item.accessibility_score is not None and base_item.accessibility_score is not None
        else None
    )

    return ComparisonResponse(
        baseline=base_item,
        candidate=cand_item,
        ux_score_delta=ux_delta,
        accessibility_score_delta=a11y_delta,
        findings_delta=cand_item.total_findings - base_item.total_findings,
        critical_high_delta=cand_item.critical_high_count - base_item.critical_high_count,
        completion_rate_delta=round(cand_item.journey_completion_rate - base_item.journey_completion_rate, 1),
        success_rate_delta=round(cand_item.test_success_rate - base_item.test_success_rate, 1),
        resolved_issues=resolved_issues,
        remaining_issues=remaining_issues,
        new_issues=new_issues,
        improved_journeys=improved_journeys,
        worsened_journeys=worsened_journeys,
    )


def _safe_pdf_text(val: object) -> str:
    """Sanitize text for FPDF built-in Helvetica (latin-1)."""
    if val is None:
        return "-"
    s = str(val)
    replacements = {
        "\u2014": "-",
        "\u2013": "-",
        "\u2026": "...",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2022": "*",
        "\u2192": "->",
    }
    for k, v in replacements.items():
        s = s.replace(k, v)
    return s.encode("latin-1", "replace").decode("latin-1")


def export_findings_csv(db: Session, test_run_id: Optional[int] = None) -> str:
    q = db.query(Finding).order_by(Finding.id.asc())
    if test_run_id is not None:
        q = q.filter(Finding.test_run_id == test_run_id)
    findings = q.all()
    run_names = {tr.id: tr.name for tr in db.query(TestRun).all()}

    status_labels = {
        "open": "Pending Review",
        "accepted": "Accepted",
        "rejected": "Rejected",
        "fixed": "Resolved",
    }

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Finding ID",
        "Test Run ID",
        "Test Run Name",
        "Title",
        "Severity",
        "Category",
        "Finding Type",
        "Persona",
        "Journey",
        "Step Number",
        "Review Status",
        "Confidence",
        "WCAG Criteria",
        "Page URL",
        "Evidence",
        "Description",
        "User Impact",
        "Why It Occurs",
        "Recommended Fix",
        "Screenshot Path",
        "Created At",
    ])
    for f in findings:
        writer.writerow([
            f.id,
            f.test_run_id,
            run_names.get(f.test_run_id, f"Run #{f.test_run_id}"),
            f.title,
            f.severity or "",
            f.category or "",
            f.finding_type or "",
            f.persona_name or "",
            f.journey_name or "",
            f.step_number if f.step_number is not None else "",
            status_labels.get((f.status or "open").lower(), f.status or "open"),
            f"{round((f.confidence_score or 0) * 100)}%" if f.confidence_score is not None else "",
            f.wcag_criteria or "",
            f.page_url or "",
            f.evidence or "",
            f.description or "",
            f.user_impact or "",
            f.explanation or "",
            f.suggested_fix or "",
            f.screenshot_path or "",
            f.created_at.isoformat() if f.created_at else "",
        ])
    return output.getvalue()


def export_report_pdf(db: Session, test_run_id: int) -> bytes:
    tr = db.query(TestRun).filter(TestRun.id == test_run_id).first()
    if not tr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Test run {test_run_id} not found")

    findings = tr.findings or []
    sev = _build_severity_counts(findings)
    status_counts = {"open": 0, "accepted": 0, "rejected": 0, "fixed": 0}
    for f in findings:
        st = (f.status or "open").lower()
        status_counts[st] = status_counts.get(st, 0) + 1

    persona_names = {p.id: p.name for p in db.query(Persona).all()}
    journey_names = {j.id: j.name for j in db.query(Journey).all()}
    j_ids = tr.journey_ids or ([tr.journey_id] if tr.journey_id else [])
    tested_journeys = [journey_names.get(jid, f"Journey #{jid}") for jid in j_ids]
    comp_rate = round((tr.completed_steps / tr.total_steps * 100.0), 1) if tr.total_steps else 0.0

    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Header
    pdf.set_font("Helvetica", "B", 18)
    pdf.cell(0, 10, _safe_pdf_text("PersonaUX AI - UX & Accessibility Report"), new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 11)
    pdf.set_text_color(80, 80, 95)
    pdf.cell(0, 6, _safe_pdf_text(f"Test Run #{tr.id}: {tr.name}"), new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)

    # Test Summary
    pdf.set_text_color(15, 23, 42)
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, "1. Test Summary", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 10)
    summary_rows = [
        f"Target URL: {tr.target_url} (Mode: {tr.target_mode or 'demo'})",
        f"Testing Goal: {tr.testing_goal or 'Standard Journey Execution'}",
        f"Status: {tr.status} | UX Issue Mode: {'ON' if tr.ux_issue_mode else 'OFF'} | Duration: {tr.duration_seconds or 0:.1f}s",
        f"Completion: {tr.completed_steps}/{tr.total_steps} steps ({comp_rate}%)",
        f"UX Score: {tr.ux_score if tr.ux_score is not None else 'N/A'} | Accessibility Score: {tr.accessibility_score if tr.accessibility_score is not None else 'N/A'}",
        f"Journeys Tested: {', '.join(tested_journeys) if tested_journeys else (tr.testing_goal or 'Dynamic Goal')}",
    ]
    for line in summary_rows:
        pdf.multi_cell(0, 5.5, _safe_pdf_text(line), new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)

    # Personas Tested
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, "2. Personas Tested", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 10)
    if not tr.persona_runs:
        pdf.cell(0, 6, "No personas recorded.", new_x="LMARGIN", new_y="NEXT")
    else:
        for pr in tr.persona_runs:
            pname = persona_names.get(pr.persona_id, f"Persona #{pr.persona_id}")
            line = (
                f"- {pname}: Status={pr.status}, Steps={pr.completed_steps}/{pr.total_steps}, "
                f"UX={pr.ux_score if pr.ux_score is not None else 'N/A'}, "
                f"A11y={pr.accessibility_score if pr.accessibility_score is not None else 'N/A'}"
            )
            pdf.multi_cell(0, 5.5, _safe_pdf_text(line), new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)

    # Finding Statistics
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, "3. Finding Statistics", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 10)
    pdf.multi_cell(
        0,
        5.5,
        _safe_pdf_text(
            f"Total Findings: {len(findings)} | Critical: {sev['critical']} | High: {sev['high']} | "
            f"Medium: {sev['medium']} | Low: {sev['low']}"
        ),
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.multi_cell(
        0,
        5.5,
        _safe_pdf_text(
            f"Review Summary -> Pending Review: {status_counts['open']} | Accepted: {status_counts['accepted']} | "
            f"Rejected: {status_counts['rejected']} | Resolved: {status_counts['fixed']}"
        ),
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.ln(3)

    # Detailed Findings
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(0, 8, "4. Detailed Findings", new_x="LMARGIN", new_y="NEXT")
    status_labels = {"open": "Pending Review", "accepted": "Accepted", "rejected": "Rejected", "fixed": "Resolved"}

    if not findings:
        pdf.set_font("Helvetica", "", 10)
        pdf.cell(0, 6, "No findings recorded for this test run.", new_x="LMARGIN", new_y="NEXT")
    else:
        for idx, f in enumerate(findings, start=1):
            pdf.set_font("Helvetica", "B", 10.5)
            rev_label = status_labels.get((f.status or "open").lower(), f.status or "open")
            header = f"{idx}. [{(f.severity or 'medium').upper()}] {f.title} ({rev_label})"
            pdf.multi_cell(0, 5.5, _safe_pdf_text(header), new_x="LMARGIN", new_y="NEXT")
            pdf.set_font("Helvetica", "", 9.5)
            meta = (
                f"Category: {f.category or '-'} | Persona: {f.persona_name or '-'} | "
                f"Journey: {f.journey_name or '-'} | Step: {f.step_number or '-'}"
            )
            pdf.multi_cell(0, 5, _safe_pdf_text(meta), new_x="LMARGIN", new_y="NEXT")
            if f.description:
                pdf.multi_cell(0, 5, _safe_pdf_text(f"Description: {f.description}"), new_x="LMARGIN", new_y="NEXT")
            if f.evidence:
                pdf.multi_cell(0, 5, _safe_pdf_text(f"Evidence: {f.evidence}"), new_x="LMARGIN", new_y="NEXT")
            if f.screenshot_path:
                pdf.multi_cell(0, 5, _safe_pdf_text(f"Screenshot Ref: {f.screenshot_path}"), new_x="LMARGIN", new_y="NEXT")
            if f.suggested_fix:
                pdf.multi_cell(0, 5, _safe_pdf_text(f"Recommended Fix: {f.suggested_fix}"), new_x="LMARGIN", new_y="NEXT")
            pdf.ln(2)

    return bytes(pdf.output())
