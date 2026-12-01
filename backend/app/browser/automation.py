"""Playwright Chromium persona-based browser automation engine."""
import asyncio
import json
import os
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from playwright.sync_api import sync_playwright, Page, BrowserContext
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import SessionLocal
from ..models.test_run import TestRun
from ..models.persona_run import PersonaRun
from ..models.journey_step import JourneyStep
from ..models.persona import Persona
from ..models.journey import Journey
from ..models.finding import Finding
from ..accessibility.axe_runner import axe_runner
from ..ai.gemini_client import gemini_client
from ..security.url_validator import (
    validate_target_url,
    is_unsafe_action_text,
    detect_captcha_or_bot_wall,
)
from .inspector import (
    dismiss_cookie_banner_sync,
    extract_rich_dom_snapshot_sync,
    infer_website_purpose,
)

settings = get_settings()

MAX_STEPS_LIMIT = 30

PERSONA_PROFILES: Dict[str, Dict[str, Any]] = {
    "First-Time User": {
        "style": "careful_explorer",
        "step_delay_ms": 250,
        "instructions": "Explore carefully, read instructions, prefer clear and obvious actions, detect confusing labels and navigation.",
    },
    "Elderly User": {
        "style": "careful_reader",
        "step_delay_ms": 350,
        "instructions": "Read visible content carefully, avoid complex interactions, detect small text and difficult controls, prefer clear instructions.",
    },
    "User with Low Vision": {
        "style": "accessibility_focused",
        "step_delay_ms": 300,
        "instructions": "Check readability, prefer accessible controls, use keyboard navigation where appropriate, detect visual and accessibility barriers.",
    },
    "Impatient Power User": {
        "style": "fast_direct",
        "step_delay_ms": 100,
        "instructions": "Attempt the fastest path, avoid unnecessary steps, identify repeated actions, prefer direct and efficient navigation.",
    },
    "Non-Native English Speaker": {
        "style": "plain_language",
        "step_delay_ms": 250,
        "instructions": "Prefer simple language, identify technical words, detect ambiguous wording and unclear instructions.",
    },
}


class TestExecutionManager:
    """Manages active Playwright test executions, cancellation events, and SSE live streams."""

    def __init__(self):
        self.active_tasks: Dict[int, asyncio.Task] = {}
        self.cancel_events: Dict[int, threading.Event] = {}
        self.auth_events: Dict[int, threading.Event] = {}
        self.auth_decisions: Dict[int, str] = {}
        self.subscribers: Dict[int, List[asyncio.Queue]] = {}
        self.live_state: Dict[int, Dict[str, Any]] = {}

    def subscribe(self, test_run_id: int) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        self.subscribers.setdefault(test_run_id, []).append(q)
        return q

    def unsubscribe(self, test_run_id: int, q: asyncio.Queue) -> None:
        if test_run_id in self.subscribers and q in self.subscribers[test_run_id]:
            self.subscribers[test_run_id].remove(q)

    def _emit(self, test_run_id: int, event_type: str, payload: Dict[str, Any]) -> None:
        state = {
            "event": event_type,
            "test_run_id": test_run_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            **payload,
        }
        self.live_state[test_run_id] = state
        for q in list(self.subscribers.get(test_run_id, [])):
            q.put_nowait(state)

    def _emit_threadsafe(
        self,
        loop: asyncio.AbstractEventLoop,
        test_run_id: int,
        event_type: str,
        payload: Dict[str, Any],
    ) -> None:
        loop.call_soon_threadsafe(self._emit, test_run_id, event_type, payload)

    def is_running(self, test_run_id: int) -> bool:
        task = self.active_tasks.get(test_run_id)
        return task is not None and not task.done()

    def request_cancel(self, test_run_id: int) -> bool:
        ev = self.cancel_events.get(test_run_id)
        if ev:
            ev.set()
            auth_ev = self.auth_events.get(test_run_id)
            if auth_ev:
                self.auth_decisions[test_run_id] = "cancelled"
                auth_ev.set()
            return True
        return False

    def resolve_auth_pause(self, test_run_id: int, decision: str) -> bool:
        auth_ev = self.auth_events.get(test_run_id)
        if auth_ev:
            self.auth_decisions[test_run_id] = decision
            auth_ev.set()
            return True
        return False

    async def start_execution(self, test_run_id: int) -> None:
        if self.is_running(test_run_id):
            return
        cancel_event = threading.Event()
        self.cancel_events[test_run_id] = cancel_event
        loop = asyncio.get_running_loop()
        task = asyncio.create_task(self._run_in_thread(test_run_id, cancel_event, loop))
        self.active_tasks[test_run_id] = task

    async def _run_in_thread(
        self,
        test_run_id: int,
        cancel_event: threading.Event,
        loop: asyncio.AbstractEventLoop,
    ) -> None:
        try:
            await asyncio.to_thread(self._run_test_pipeline_sync, test_run_id, cancel_event, loop)
        finally:
            self.cancel_events.pop(test_run_id, None)
            self.active_tasks.pop(test_run_id, None)

    def _run_test_pipeline_sync(
        self,
        test_run_id: int,
        cancel_event: threading.Event,
        loop: asyncio.AbstractEventLoop,
    ) -> None:
        """Run Playwright sync_playwright in a dedicated worker thread (safe on Windows + Uvicorn)."""
        db: Session = SessionLocal()
        start_ts = time.monotonic()
        try:
            test_run = db.query(TestRun).filter(TestRun.id == test_run_id).first()
            if not test_run:
                return

            test_run.status = "running"
            test_run.started_at = datetime.now(timezone.utc)
            test_run.completed_steps = 0
            test_run.error_message = None
            self._append_log(test_run, "info", f"Starting Playwright Chromium execution for '{test_run.name}'")
            db.commit()

            journey_ids = list(test_run.journey_ids or [])
            if not journey_ids and test_run.journey_id:
                journey_ids = [test_run.journey_id]

            journeys = (
                db.query(Journey).filter(Journey.id.in_(journey_ids)).all()
                if journey_ids
                else []
            )
            journey_map = {j.id: j for j in journeys}
            ordered_journeys = [journey_map[jid] for jid in journey_ids if jid in journey_map]

            is_demo_target = "localhost:3001" in test_run.target_url.lower() or "127.0.0.1:3001" in test_run.target_url.lower()
            effective_mode = "demo" if ((test_run.target_mode or "demo") == "demo" and is_demo_target) else "custom"

            planned_steps: List[Dict[str, Any]] = []
            if effective_mode == "demo":
                for j in ordered_journeys:
                    for raw_step in (j.steps or []):
                        step_dict = dict(raw_step) if isinstance(raw_step, dict) else {"action": "verify", "description": str(raw_step)}
                        step_dict["_journey_name"] = j.name
                        step_dict["_journey_start_url"] = j.start_url
                        planned_steps.append(step_dict)

            if not planned_steps and test_run.journey_steps:
                try:
                    raw_list = json.loads(test_run.journey_steps)
                    for raw_step in raw_list:
                        step_dict = dict(raw_step) if isinstance(raw_step, dict) else {"action": "verify", "description": str(raw_step)}
                        step_dict["_journey_name"] = "Custom Journey"
                        step_dict["_journey_start_url"] = test_run.target_url
                        planned_steps.append(step_dict)
                except Exception:
                    pass

            if not planned_steps:
                # Universal fallback: inspect target URL and plan from testing_goal
                try:
                    from .inspector import inspect_url_sync  # noqa: PLC0415
                    snap = inspect_url_sync(test_run.target_url, test_run.target_mode or "custom")
                    _goals, auto_steps, _eng = gemini_client.plan_journey_sync(
                        dom_snapshot=snap,
                        testing_goal=test_run.testing_goal,
                        journey_description=test_run.journey_description,
                        max_steps=min(test_run.max_steps or 10, MAX_STEPS_LIMIT),
                    )
                    for raw_step in auto_steps:
                        step_dict = dict(raw_step)
                        step_dict["_journey_name"] = test_run.testing_goal or "Dynamic Goal Journey"
                        step_dict["_journey_start_url"] = test_run.target_url
                        planned_steps.append(step_dict)
                except Exception:
                    planned_steps = [
                        {
                            "step": 1,
                            "action": "navigate",
                            "description": f"Open {test_run.target_url}",
                            "url": test_run.target_url,
                            "_journey_name": test_run.testing_goal or "Default Exploration",
                            "_journey_start_url": test_run.target_url,
                        }
                    ]

            effective_max_steps = min(test_run.max_steps or MAX_STEPS_LIMIT, MAX_STEPS_LIMIT)
            planned_steps = planned_steps[:effective_max_steps]
            persona_runs = db.query(PersonaRun).filter(PersonaRun.test_run_id == test_run.id).all()
            test_run.total_steps = len(planned_steps) * max(1, len(persona_runs))
            db.commit()

            self._emit_threadsafe(loop, test_run_id, "test_status", {
                "status": "running",
                "total_steps": test_run.total_steps,
                "completed_steps": 0,
                "progress_percent": 0.0,
                "current_persona": None,
                "current_journey": ordered_journeys[0].name if ordered_journeys else "Custom",
                "current_url": test_run.target_url,
                "current_action": "Launching Chromium",
                "current_step": 0,
                "logs": test_run.logs or [],
            })

            run_screenshots_dir = os.path.join(settings.screenshots_dir, f"run_{test_run.id}")
            os.makedirs(run_screenshots_dir, exist_ok=True)

            max_seconds = test_run.max_execution_seconds or 120
            capture_screenshots = bool(test_run.capture_screenshots if test_run.capture_screenshots is not None else 1)
            run_a11y = bool(test_run.run_accessibility if test_run.run_accessibility is not None else 1)
            run_ai = bool(test_run.run_ai_analysis if test_run.run_ai_analysis is not None else 1)

            # Clear previous findings for this test run on re-run
            db.query(Finding).filter(Finding.test_run_id == test_run.id).delete()
            db.commit()

            if hasattr(asyncio, "WindowsProactorEventLoopPolicy"):
                asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

            with sync_playwright() as p:
                browser = p.chromium.launch(headless=settings.browser_headless)
                try:
                    for p_run in persona_runs:
                        if cancel_event.is_set():
                            p_run.status = "cancelled"
                            db.commit()
                            continue

                        if (time.monotonic() - start_ts) > max_seconds:
                            p_run.status = "abandoned"
                            p_run.error_message = f"Max execution time ({max_seconds}s) exceeded."
                            db.commit()
                            continue

                        persona = db.query(Persona).filter(Persona.id == p_run.persona_id).first()
                        persona_name = persona.name if persona else f"Persona #{p_run.persona_id}"

                        db.query(JourneyStep).filter(JourneyStep.persona_run_id == p_run.id).delete()
                        p_run.status = "running"
                        p_run.started_at = datetime.now(timezone.utc)
                        p_run.total_steps = len(planned_steps)
                        p_run.completed_steps = 0
                        self._append_log(test_run, "info", f"[{persona_name}] Starting journey execution ({len(planned_steps)} steps)")
                        db.commit()

                        context: BrowserContext = browser.new_context(viewport={"width": 1280, "height": 800})
                        if (test_run.target_mode or "demo") == "demo":
                            mode_str = "true" if test_run.ux_issue_mode else "false"
                            context.add_init_script(f"localStorage.setItem('ux-issue-mode', '{mode_str}');")

                        page: Page = context.new_page()
                        page.set_default_timeout(min(settings.browser_timeout, 15000))

                        console_errors: List[str] = []
                        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
                        page.on("pageerror", lambda err: console_errors.append(str(err)))

                        p_start = time.monotonic()
                        passed_count = 0
                        failed_count = 0
                        friction_count = 0
                        collected_steps: List[Dict[str, Any]] = []
                        dom_signals: List[Dict[str, Any]] = []
                        all_console_errors: List[str] = []
                        a11y_findings_raw: List[Dict[str, Any]] = []
                        scanned_urls = set()
                        seen_a11y_keys = set()
                        last_screenshot_abs: Optional[str] = None

                        try:
                            for idx, step_def in enumerate(planned_steps, start=1):
                                if cancel_event.is_set():
                                    break
                                if (time.monotonic() - start_ts) > max_seconds:
                                    self._append_log(test_run, "warning", f"[{persona_name}] Timeout reached ({max_seconds}s)")
                                    break

                                action = (step_def.get("action") or "verify").lower()
                                description = step_def.get("description") or f"Step {idx}"
                                selector = step_def.get("selector") or ""
                                target_text = step_def.get("target_text") or ""
                                step_url = step_def.get("url") or ""
                                journey_name = step_def.get("_journey_name") or (test_run.testing_goal or "Journey")
                                journey_start_url = step_def.get("_journey_start_url") or test_run.target_url

                                self._emit_threadsafe(loop, test_run_id, "test_status", {
                                    "status": "running",
                                    "total_steps": test_run.total_steps,
                                    "completed_steps": test_run.completed_steps,
                                    "progress_percent": round((test_run.completed_steps / max(1, test_run.total_steps)) * 100, 1),
                                    "current_persona": persona_name,
                                    "current_journey": journey_name,
                                    "current_url": page.url if page.url != "about:blank" else journey_start_url,
                                    "current_action": f"{action.upper()}: {description}",
                                    "current_step": idx,
                                    "logs": test_run.logs or [],
                                })

                                step_t0 = time.monotonic()
                                step_status = "passed"
                                err_msg: Optional[str] = None
                                console_errors.clear()

                                try:
                                    self._execute_step_action_sync(
                                        page=page,
                                        action=action,
                                        selector=selector,
                                        target_text=target_text,
                                        description=description,
                                        step_url=step_url,
                                        journey_start_url=journey_start_url,
                                        target_url=test_run.target_url,
                                        target_mode=test_run.target_mode or "demo",
                                        persona_name=persona_name,
                                    )
                                except Exception as exc:
                                    step_status = "failed"
                                    err_msg = repr(exc)[:400]

                                if (test_run.target_mode or "demo") == "custom" and page.url != "about:blank":
                                    dismiss_cookie_banner_sync(page)

                                dom_info = self._inspect_page_sync(page)
                                if dom_info.get("captcha_detected"):
                                    step_status = "failed"
                                    err_msg = "Blocked by CAPTCHA / anti-bot verification. Automation stopped safely."
                                    self._append_log(test_run, "warning", f"[{persona_name}] CAPTCHA/bot gate detected at {page.url}; stopping safely.")
                                    db.commit()
                                ai_thought, friction = self._evaluate_persona_step(
                                    persona=persona,
                                    step_def=step_def,
                                    dom_info=dom_info,
                                    console_errors=list(console_errors),
                                    step_failed=(step_status == "failed"),
                                    err_msg=err_msg,
                                )

                                if step_status == "passed":
                                    passed_count += 1
                                else:
                                    failed_count += 1
                                if friction:
                                    friction_count += 1

                                screenshot_rel: Optional[str] = None
                                if capture_screenshots:
                                    filename = f"persona_{p_run.id}_step_{idx}.png"
                                    abs_path = os.path.join(run_screenshots_dir, filename)
                                    try:
                                        page.screenshot(path=abs_path, full_page=False)
                                        screenshot_rel = f"/screenshots/run_{test_run.id}/{filename}"
                                        last_screenshot_abs = abs_path
                                    except Exception:
                                        screenshot_rel = None

                                # Collect concrete DOM signals & run axe-core on newly visited URLs
                                all_console_errors.extend(console_errors)
                                dom_signals.extend(self._extract_dom_signals(dom_info, idx, page.url, screenshot_rel))
                                if run_a11y and page.url not in scanned_urls and page.url != "about:blank":
                                    scanned_urls.add(page.url)
                                    for af in axe_runner.run_sync(page):
                                        akey = (af.get("axe_rule_id"), af.get("element_selector"))
                                        if akey not in seen_a11y_keys:
                                            seen_a11y_keys.add(akey)
                                            af["persona_name"] = persona_name
                                            af["journey_name"] = journey_name
                                            af["step_number"] = idx
                                            af["screenshot_path"] = screenshot_rel
                                            a11y_findings_raw.append(af)

                                duration_ms = int((time.monotonic() - step_t0) * 1000)
                                j_step = JourneyStep(
                                    persona_run_id=p_run.id,
                                    step_number=idx,
                                    action=action,
                                    description=description,
                                    target_selector=selector or None,
                                    url=page.url,
                                    status=step_status,
                                    screenshot_path=screenshot_rel,
                                    duration_ms=duration_ms,
                                    ai_thought=ai_thought,
                                    friction_detected=1 if friction else 0,
                                    error_message=err_msg,
                                )
                                db.add(j_step)
                                collected_steps.append({
                                    "step_number": idx,
                                    "action": action,
                                    "description": description,
                                    "target_selector": selector or None,
                                    "url": page.url,
                                    "status": step_status,
                                    "error_message": err_msg,
                                    "ai_thought": ai_thought,
                                    "screenshot_path": screenshot_rel,
                                })

                                p_run.completed_steps += 1
                                test_run.completed_steps += 1
                                level = "warning" if step_status == "failed" or friction else "info"
                                self._append_log(
                                    test_run,
                                    level,
                                    f"[{persona_name}] Step {idx}/{len(planned_steps)} ({action}) -> {step_status.upper()} | {page.url}",
                                )
                                db.commit()

                                self._emit_threadsafe(loop, test_run_id, "step_completed", {
                                    "status": "running",
                                    "total_steps": test_run.total_steps,
                                    "completed_steps": test_run.completed_steps,
                                    "progress_percent": round((test_run.completed_steps / max(1, test_run.total_steps)) * 100, 1),
                                    "current_persona": persona_name,
                                    "current_journey": journey_name,
                                    "current_url": page.url,
                                    "current_action": f"{action.upper()}: {description}",
                                    "current_step": idx,
                                    "latest_screenshot": screenshot_rel,
                                    "step": {
                                        "persona_run_id": p_run.id,
                                        "persona_name": persona_name,
                                        "step_number": idx,
                                        "action": action,
                                        "description": description,
                                        "url": page.url,
                                        "status": step_status,
                                        "screenshot_path": screenshot_rel,
                                        "ai_thought": ai_thought,
                                        "friction_detected": 1 if friction else 0,
                                        "duration_ms": duration_ms,
                                    },
                                    "logs": test_run.logs or [],
                                })

                                delay_ms = PERSONA_PROFILES.get(persona_name, {}).get("step_delay_ms", 200)
                                time.sleep(delay_ms / 1000.0)

                        finally:
                            context.close()

                        p_run.duration_seconds = round(time.monotonic() - p_start, 2)
                        p_run.completed_at = datetime.now(timezone.utc)
                        if cancel_event.is_set():
                            p_run.status = "cancelled"
                        elif (time.monotonic() - start_ts) > max_seconds and p_run.completed_steps < p_run.total_steps:
                            p_run.status = "abandoned"
                        elif failed_count == 0:
                            p_run.status = "completed"
                        elif passed_count > 0:
                            p_run.status = "partially_completed"
                        else:
                            p_run.status = "failed"

                        p_run.summary = (
                            f"{persona_name}: {passed_count}/{p_run.total_steps} steps passed, "
                            f"{failed_count} failed, {friction_count} UX friction signals observed."
                        )

                        # Run AI + rule-based analysis on collected evidence & store findings
                        journey_label = ordered_journeys[0].name if ordered_journeys else (test_run.testing_goal or "Custom Journey")
                        journey_goal = (
                            test_run.testing_goal
                            or (ordered_journeys[0].expected_outcome if ordered_journeys and ordered_journeys[0].expected_outcome else None)
                            or "Complete user journey without usability or accessibility barriers."
                        )
                        website_purpose = infer_website_purpose(dom_info) if "dom_info" in locals() else "Web Application"
                        persona_dict = {
                            "name": persona_name,
                            "age": persona.age if persona else None,
                            "occupation": persona.occupation if persona else None,
                            "tech_savviness": persona.tech_savviness if persona else "medium",
                            "difficulty_level": persona.difficulty_level if persona else "medium",
                            "testing_focus": persona.testing_focus if persona else "",
                            "goals": persona.goals if persona else "",
                            "frustrations": persona.frustrations if persona else "",
                            "accessibility_needs": persona.accessibility_needs if persona else [],
                        }
                        ux_findings, engine_used = gemini_client.analyze_evidence_sync(
                            persona=persona_dict,
                            journey_name=journey_label,
                            journey_goal=journey_goal,
                            steps=collected_steps,
                            dom_signals=dom_signals,
                            console_errors=all_console_errors,
                            completion_status=p_run.status,
                            axe_summary=[{"rule": a.get("axe_rule_id"), "severity": a.get("severity"), "title": a.get("title")} for a in a11y_findings_raw],
                            use_ai=run_ai,
                            screenshot_abs_path=last_screenshot_abs,
                            target_url=test_run.target_url,
                            website_purpose=website_purpose,
                        )
                        combined_findings = a11y_findings_raw + ux_findings
                        for f_dict in combined_findings:
                            db.add(Finding(
                                test_run_id=test_run.id,
                                persona_run_id=p_run.id,
                                step_number=f_dict.get("step_number"),
                                finding_type=f_dict.get("finding_type", "usability"),
                                category=f_dict.get("category", "Interaction"),
                                severity=f_dict.get("severity", "medium"),
                                title=f_dict["title"][:299],
                                persona_name=f_dict.get("persona_name") or persona_name,
                                journey_name=f_dict.get("journey_name") or journey_label,
                                description=f_dict.get("description"),
                                evidence=f_dict.get("evidence"),
                                user_impact=f_dict.get("user_impact"),
                                explanation=f_dict.get("explanation"),
                                suggested_fix=f_dict.get("suggested_fix"),
                                confidence_score=f_dict.get("confidence_score", 0.85),
                                screenshot_path=f_dict.get("screenshot_path"),
                                element_selector=f_dict.get("element_selector"),
                                page_url=f_dict.get("page_url"),
                                wcag_criteria=f_dict.get("wcag_criteria"),
                                axe_rule_id=f_dict.get("axe_rule_id"),
                                impact_score=f_dict.get("impact_score"),
                                status="open",
                            ))

                        ux_sc, a11y_sc = self._compute_scores(ux_findings, a11y_findings_raw)
                        p_run.ux_score = ux_sc
                        p_run.accessibility_score = a11y_sc
                        self._append_log(
                            test_run,
                            "info",
                            f"[{persona_name}] Analysis ({engine_used}): {len(a11y_findings_raw)} a11y + {len(ux_findings)} UX findings | UX={ux_sc}, A11y={a11y_sc}",
                        )
                        db.commit()

                        self._emit_threadsafe(loop, test_run_id, "persona_completed", {
                            "persona_run_id": p_run.id,
                            "persona_name": persona_name,
                            "persona_status": p_run.status,
                            "summary": p_run.summary,
                        })
                finally:
                    browser.close()

            test_run.duration_seconds = round(time.monotonic() - start_ts, 2)
            test_run.completed_at = datetime.now(timezone.utc)
            if cancel_event.is_set():
                test_run.status = "cancelled"
                self._append_log(test_run, "warning", "Test run cancelled safely by user.")
            else:
                statuses = {pr.status for pr in persona_runs}
                if "completed" in statuses or "partially_completed" in statuses:
                    test_run.status = "completed"
                else:
                    test_run.status = "failed"
                self._append_log(test_run, "info", f"Execution finished with status={test_run.status} in {test_run.duration_seconds}s")

            ux_scores = [pr.ux_score for pr in persona_runs if pr.ux_score is not None]
            a11y_scores = [pr.accessibility_score for pr in persona_runs if pr.accessibility_score is not None]
            test_run.ux_score = round(sum(ux_scores) / len(ux_scores), 1) if ux_scores else None
            test_run.accessibility_score = round(sum(a11y_scores) / len(a11y_scores), 1) if a11y_scores else None
            test_run.summary = f"Executed {len(persona_runs)} persona run(s) across {len(planned_steps)} step(s) in {test_run.duration_seconds}s."
            db.commit()

            self._emit_threadsafe(loop, test_run_id, "test_completed", {
                "status": test_run.status,
                "total_steps": test_run.total_steps,
                "completed_steps": test_run.completed_steps,
                "progress_percent": round((test_run.completed_steps / test_run.total_steps * 100.0), 1) if test_run.total_steps else 0.0,
                "summary": test_run.summary,
                "logs": test_run.logs or [],
            })

        except Exception as exc:
            err_text = f"{type(exc).__name__}: {exc}"
            test_run = db.query(TestRun).filter(TestRun.id == test_run_id).first()
            if test_run:
                test_run.status = "failed"
                test_run.error_message = err_text
                test_run.completed_at = datetime.now(timezone.utc)
                self._append_log(test_run, "error", f"Execution crashed: {err_text}")
                db.commit()
            self._emit_threadsafe(loop, test_run_id, "test_completed", {
                "status": "failed",
                "error_message": err_text,
                "logs": test_run.logs if test_run else [],
            })
        finally:
            db.close()

    @staticmethod
    def _append_log(test_run: TestRun, level: str, message: str) -> None:
        logs = list(test_run.logs or [])
        logs.append({
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": level,
            "message": message,
        })
        test_run.logs = logs

    def _execute_step_action_sync(
        self,
        page: Page,
        action: str,
        selector: str,
        target_text: str,
        description: str,
        step_url: str,
        journey_start_url: str,
        target_url: str,
        target_mode: str,
        persona_name: str,
    ) -> None:
        if action == "navigate":
            dest = step_url or journey_start_url or target_url
            validate_target_url(dest, target_mode)
            if page.url != "about:blank" and selector:
                loc = page.locator(selector).first
                if loc.count() > 0:
                    loc.click(timeout=6000)
                    page.wait_for_load_state("domcontentloaded")
                    return
            page.goto(dest, wait_until="domcontentloaded", timeout=15000)
            page.wait_for_timeout(400)
            return

        if page.url == "about:blank":
            validate_target_url(journey_start_url or target_url, target_mode)
            page.goto(journey_start_url or target_url, wait_until="domcontentloaded", timeout=15000)
            page.wait_for_timeout(300)

        if action == "click":
            if target_mode == "custom" and (is_unsafe_action_text(target_text) or is_unsafe_action_text(description)):
                raise RuntimeError(f"Blocked unsafe/destructive action in custom mode: '{target_text or description}'")

            # 1. Explicit CSS selector
            if selector:
                loc = page.locator(selector).first
                if loc.count() > 0:
                    if target_mode == "custom" and is_unsafe_action_text(loc.inner_text() or ""):
                        raise RuntimeError("Blocked unsafe/destructive target button in custom mode.")
                    loc.scroll_into_view_if_needed()
                    loc.click(timeout=6000)
                    page.wait_for_timeout(350)
                    return

            # 2. Semantic accessible role / visible text resolution (works on any website)
            candidates = [t for t in [target_text] if t]
            # Add semantic synonyms if target_text or description hints at common actions
            desc_lower = f"{target_text} {description}".lower()
            if any(k in desc_lower for k in ("cart", "bag", "buy")):
                candidates.extend(["Add to Cart", "Add to Bag", "Buy Now", "Add"])
            elif any(k in desc_lower for k in ("continue", "next", "proceed", "submit")):
                candidates.extend(["Continue", "Proceed", "Next", "Submit"])
            elif any(k in desc_lower for k in ("search", "find")):
                candidates.extend(["Search", "Find", "Go"])

            for label in candidates:
                for role in ("button", "link"):
                    loc = page.get_by_role(role, name=label).first
                    if loc.count() > 0 and loc.is_visible():
                        if target_mode == "custom" and is_unsafe_action_text(loc.inner_text() or label):
                            raise RuntimeError(f"Blocked unsafe/destructive action '{label}' in custom mode.")
                        loc.scroll_into_view_if_needed()
                        loc.click(timeout=6000)
                        page.wait_for_timeout(350)
                        return

            # 3. Safe fallback: first visible non-destructive link/button
            fallback_btns = page.locator("main a:visible, main button:visible, a:visible, button:visible")
            for i in range(min(fallback_btns.count(), 12)):
                cand = fallback_btns.nth(i)
                txt = (cand.inner_text() or "").strip()
                if not txt or (target_mode == "custom" and is_unsafe_action_text(txt)):
                    continue
                cand.scroll_into_view_if_needed()
                cand.click(timeout=5000)
                page.wait_for_timeout(300)
                return
            raise RuntimeError(f"Clickable control not found for '{target_text or selector or description}'")

        if action == "fill":
            self._smart_fill_sync(page, selector, target_text, description, persona_name)
            return

        if action == "verify":
            if selector:
                loc = page.locator(selector).first
                loc.wait_for(state="visible", timeout=7000)
                return
            body_len = page.evaluate("document.body ? document.body.innerText.trim().length : 0")
            if body_len == 0:
                raise RuntimeError("Page body rendered empty")

    def _smart_fill_sync(self, page: Page, selector: str, target_text: str, description: str, persona_name: str) -> None:
        sample_email = f"{persona_name.lower().replace(' ', '.')}@example.com"
        target = page.locator(selector).first if selector else None
        if (target is None or target.count() == 0) and target_text:
            for finder in (page.get_by_label(target_text).first, page.get_by_placeholder(target_text).first):
                if finder.count() > 0:
                    target = finder
                    break
        if target is None or target.count() == 0:
            target = page.locator("form").first
        if target.count() == 0:
            target = page.locator("input:visible, textarea:visible").first

        if target.count() == 0:
            raise RuntimeError(f"Form or input not found for '{selector}'")

        tag = target.evaluate("el => el.tagName.toLowerCase()")
        if tag in ("input", "textarea"):
            input_type = target.get_attribute("type") or "text"
            val = "headphones" if "search" in (selector + description).lower() else "Test Input"
            if input_type == "email":
                val = sample_email
            target.fill(val)
            if "search" in (selector + description).lower():
                target.press("Enter")
                page.wait_for_timeout(300)
            return

        inputs = target.locator("input:visible, textarea:visible, select:visible")
        count = inputs.count()
        for i in range(count):
            el = inputs.nth(i)
            el_tag = el.evaluate("e => e.tagName.toLowerCase()")
            if el_tag == "select":
                opts = el.locator("option").count()
                if opts > 1:
                    el.select_option(index=1)
                continue
            itype = (el.get_attribute("type") or "text").lower()
            name_attr = ((el.get_attribute("name")) or (el.get_attribute("placeholder")) or "").lower()
            if itype == "checkbox":
                if not el.is_checked():
                    el.check()
            elif itype == "email" or "email" in name_attr:
                el.fill(sample_email)
            elif itype == "password" or "password" in name_attr:
                el.fill("SecurePass123!")
            elif "phone" in name_attr or "tel" in itype:
                el.fill("555-0142")
            elif "zip" in name_attr or "postal" in name_attr:
                el.fill("10001")
            elif "card" in name_attr:
                el.fill("4242 4242 4242 4242")
            elif "exp" in name_attr:
                el.fill("12/28")
            elif "cvv" in name_attr or "cvc" in name_attr:
                el.fill("123")
            elif "name" in name_attr:
                el.fill(persona_name)
            elif "subject" in name_attr:
                el.fill("Order inquiry from UX test")
            elif el_tag == "textarea" or "message" in name_attr:
                el.fill("Testing form submission clarity and error recovery.")
            else:
                el.fill("123 Market St, New York, NY")

    def _inspect_page_sync(self, page: Page) -> Dict[str, Any]:
        return extract_rich_dom_snapshot_sync(page)

    def _evaluate_persona_step(
        self,
        persona: Optional[Persona],
        step_def: Dict[str, Any],
        dom_info: Dict[str, Any],
        console_errors: List[str],
        step_failed: bool,
        err_msg: Optional[str],
    ) -> tuple[str, bool]:
        p_name = persona.name if persona else "Tester"
        issues: List[str] = []

        if step_failed:
            issues.append(f"Interaction failed: {err_msg}")
        if console_errors:
            issues.append(f"Browser console error(s): {console_errors[0][:120]}")

        buttons = dom_info.get("buttons", [])
        inputs = dom_info.get("inputs", [])
        nav_links = dom_info.get("navLinks", [])

        small_btns = [b for b in buttons if 0 < b.get("height", 36) < 28 or b.get("fontSize", 14) < 12]
        unlabeled_inputs = [i for i in inputs if not i.get("hasLabel")]
        cryptic_nav = [n for n in nav_links if len(n.get("text", "")) == 1 and not n.get("ariaLabel")]
        vague_btns = [b for b in buttons if b.get("text") in ("?", "Go", "OK", "...")]

        if "Elderly" in p_name and small_btns:
            issues.append(f"Detected {len(small_btns)} small/low-legibility control(s) (<12px font or <28px height).")
        if "Low Vision" in p_name and unlabeled_inputs:
            issues.append(f"Detected {len(unlabeled_inputs)} form input(s) missing accessible <label> or aria-label.")
        if ("First-Time" in p_name or "Non-Native" in p_name) and (cryptic_nav or vague_btns):
            issues.append("Detected unclear single-letter navigation links or vague button labels.")
        if "Impatient" in p_name and len(inputs) > 6:
            issues.append(f"High form friction: {len(inputs)} input fields on this view.")

        profile = PERSONA_PROFILES.get(p_name, {})
        focus = persona.testing_focus if persona and persona.testing_focus else profile.get("instructions", "Evaluate UX clarity.")
        if issues:
            thought = f"[{p_name}] {issues[0]} (Focus: {focus})"
            return thought, True

        thought = (
            f"[{p_name}] Step '{step_def.get('description', '')}' completed cleanly on "
            f"'{dom_info.get('title', 'page')}' ({len(buttons)} buttons, {len(inputs)} inputs)."
        )
        return thought, False

    @staticmethod
    def _extract_dom_signals(
        dom_info: Dict[str, Any],
        step_number: int,
        url: str,
        screenshot_path: Optional[str],
    ) -> List[Dict[str, Any]]:
        signals: List[Dict[str, Any]] = []
        buttons = dom_info.get("buttons", [])
        inputs = dom_info.get("inputs", [])
        nav_links = dom_info.get("navLinks", [])

        cryptic_nav = [n for n in nav_links if len(n.get("text", "")) == 1 and not n.get("ariaLabel")]
        if cryptic_nav:
            signals.append({
                "type": "cryptic_nav",
                "step_number": step_number,
                "url": url,
                "screenshot_path": screenshot_path,
                "evidence": f"Single-letter nav link(s): {[n.get('text') for n in cryptic_nav[:4]]}",
            })
        vague_btns = [b for b in buttons if b.get("text") in ("?", "Go", "OK", "...")]
        if vague_btns:
            signals.append({
                "type": "vague_buttons",
                "step_number": step_number,
                "url": url,
                "screenshot_path": screenshot_path,
                "evidence": f"Vague button label(s): {[b.get('text') for b in vague_btns[:4]]}",
            })
        small_btns = [b for b in buttons if 0 < b.get("height", 36) < 28 or b.get("fontSize", 14) < 12]
        if small_btns:
            signals.append({
                "type": "small_controls",
                "step_number": step_number,
                "url": url,
                "screenshot_path": screenshot_path,
                "evidence": f"{len(small_btns)} control(s) with height<28px or fontSize<12px",
            })
        unlabeled_inputs = [i for i in inputs if not i.get("hasLabel")]
        if unlabeled_inputs:
            signals.append({
                "type": "unlabeled_inputs",
                "step_number": step_number,
                "url": url,
                "screenshot_path": screenshot_path,
                "evidence": f"{len(unlabeled_inputs)} input(s) missing <label> or aria-label",
            })
        if len(inputs) > 6:
            signals.append({
                "type": "excessive_fields",
                "step_number": step_number,
                "url": url,
                "screenshot_path": screenshot_path,
                "evidence": f"{len(inputs)} form inputs rendered simultaneously",
            })
        if dom_info.get("textLength", 0) > 0 and not dom_info.get("hasH1", True):
            signals.append({
                "type": "missing_h1",
                "step_number": step_number,
                "url": url,
                "screenshot_path": screenshot_path,
                "evidence": f"No <h1> heading element found on {url}",
            })
        if dom_info.get("imagesMissingAlt", 0) > 0:
            signals.append({
                "type": "missing_alt",
                "step_number": step_number,
                "url": url,
                "screenshot_path": screenshot_path,
                "evidence": f"{dom_info.get('imagesMissingAlt')} of {dom_info.get('imagesTotal', 0)} image(s) missing alt text",
            })
        return signals

    @staticmethod
    def _compute_scores(ux_findings: List[Dict[str, Any]], a11y_findings: List[Dict[str, Any]]) -> tuple[float, float]:
        penalties = {"critical": 25.0, "high": 15.0, "medium": 8.0, "low": 3.0, "info": 0.0}
        ux_pen = sum(penalties.get(str(f.get("severity", "medium")).lower(), 5.0) for f in ux_findings)
        a11y_pen = sum(penalties.get(str(f.get("severity", "medium")).lower(), 5.0) for f in a11y_findings)
        return round(max(10.0, 100.0 - ux_pen), 1), round(max(10.0, 100.0 - a11y_pen), 1)


execution_manager = TestExecutionManager()
