"""Gemini AI + rule-based UX analysis engine grounded in real browser evidence."""
import json
import os
from typing import Any, Dict, List, Optional
from ..config import get_settings

settings = get_settings()

VALID_CATEGORIES = {
    "Navigation",
    "Form usability",
    "Interaction",
    "Content clarity",
    "Trust",
    "Journey efficiency",
    "Accessibility",
}

VALID_SEVERITIES = {"critical", "high", "medium", "low"}


class GeminiClient:
    """Analyzes collected Playwright + axe-core evidence using Gemini AI and rule-based heuristics."""

    def __init__(self):
        self.api_key = settings.gemini_api_key
        self.model = settings.gemini_model
        self._client = None

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key.strip())

    def _get_client(self):
        if not self.is_configured:
            raise ValueError("GEMINI_API_KEY is not set in backend environment configuration")
        if self._client is None:
            import google.generativeai as genai  # noqa: PLC0415
            genai.configure(api_key=self.api_key)
            self._client = genai.GenerativeModel(self.model)
        return self._client

    def analyze_evidence_sync(
        self,
        persona: Dict[str, Any],
        journey_name: str,
        journey_goal: str,
        steps: List[Dict[str, Any]],
        dom_signals: List[Dict[str, Any]],
        console_errors: List[str],
        completion_status: str,
        axe_summary: List[Dict[str, Any]],
        use_ai: bool = True,
        screenshot_abs_path: Optional[str] = None,
        target_url: Optional[str] = None,
        website_purpose: Optional[str] = None,
    ) -> tuple[List[Dict[str, Any]], str]:
        """
        Return (findings, engine_used) grounded strictly in real collected evidence.
        Always runs rule-based analysis; enriches with Gemini API when configured & enabled.
        """
        rule_findings = self._rule_based_findings(
            persona=persona,
            journey_name=journey_name,
            steps=steps,
            dom_signals=dom_signals,
            console_errors=console_errors,
            completion_status=completion_status,
        )

        if not use_ai or not self.is_configured:
            return rule_findings, "rule_based"

        try:
            ai_findings = self._call_gemini_sync(
                persona=persona,
                journey_name=journey_name,
                journey_goal=journey_goal,
                steps=steps,
                dom_signals=dom_signals,
                console_errors=console_errors,
                completion_status=completion_status,
                axe_summary=axe_summary,
                screenshot_abs_path=screenshot_abs_path,
                target_url=target_url,
                website_purpose=website_purpose,
            )
            merged = self._dedupe_findings(ai_findings + rule_findings)
            return merged, "gemini+rule_based"
        except Exception:
            # Graceful fallback: never fail a test run if Gemini quota/network fails
            return rule_findings, "rule_based_fallback"

    def _call_gemini_sync(
        self,
        persona: Dict[str, Any],
        journey_name: str,
        journey_goal: str,
        steps: List[Dict[str, Any]],
        dom_signals: List[Dict[str, Any]],
        console_errors: List[str],
        completion_status: str,
        axe_summary: List[Dict[str, Any]],
        screenshot_abs_path: Optional[str] = None,
        target_url: Optional[str] = None,
        website_purpose: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        client = self._get_client()
        evidence_payload = {
            "target_url": target_url,
            "website_purpose": website_purpose,
            "persona": persona,
            "journey_name": journey_name,
            "journey_goal": journey_goal,
            "completion_status": completion_status,
            "steps": steps[:20],
            "dom_signals": dom_signals[:20],
            "console_errors": console_errors[:10],
            "accessibility_violations": axe_summary[:10],
        }
        prompt = (
            "You are a senior UX & accessibility researcher analyzing REAL Playwright browser test evidence for ANY website.\n"
            "STRICT RULE: Only report findings directly supported by the provided evidence. Do NOT invent issues or assume ShopEasy-specific elements.\n"
            "Return a JSON array of findings. Each object must have:\n"
            '  "title": short clear title,\n'
            '  "description": what happened,\n'
            '  "category": one of ["Navigation","Form usability","Interaction","Content clarity","Trust","Journey efficiency","Accessibility"],\n'
            '  "severity": one of ["critical","high","medium","low"],\n'
            '  "step_number": integer step number from evidence (or 1),\n'
            '  "evidence": exact selector/error/DOM observation from the payload,\n'
            '  "user_impact": impact on this specific persona,\n'
            '  "explanation": why the problem occurs,\n'
            '  "suggested_fix": concrete actionable fix,\n'
            '  "confidence_score": float between 0.5 and 1.0.\n\n'
            f"EVIDENCE:\n{json.dumps(evidence_payload, default=str)}"
        )

        contents: List[Any] = [prompt]
        if screenshot_abs_path and os.path.exists(screenshot_abs_path):
            try:
                from PIL import Image  # noqa: PLC0415
                contents.append(Image.open(screenshot_abs_path))
            except Exception:
                pass

        response = client.generate_content(contents)
        raw_text = (response.text or "").strip()
        if raw_text.startswith("```"):
            raw_text = raw_text.split("```", 2)[1]
            if raw_text.startswith("json"):
                raw_text = raw_text[4:]
            raw_text = raw_text.rsplit("```", 1)[0].strip()

        parsed = json.loads(raw_text)
        if not isinstance(parsed, list):
            return []

        normalized: List[Dict[str, Any]] = []
        for item in parsed:
            if not isinstance(item, dict) or not item.get("title"):
                continue
            cat = item.get("category") if item.get("category") in VALID_CATEGORIES else "Interaction"
            sev = item.get("severity") if item.get("severity") in VALID_SEVERITIES else "medium"
            normalized.append({
                "finding_type": "accessibility" if cat == "Accessibility" else "usability",
                "category": cat,
                "severity": sev,
                "title": str(item["title"])[:290],
                "persona_name": persona.get("name"),
                "journey_name": journey_name,
                "step_number": int(item.get("step_number") or 1),
                "description": str(item.get("description") or ""),
                "evidence": str(item.get("evidence") or "Observed during browser execution"),
                "user_impact": str(item.get("user_impact") or ""),
                "explanation": str(item.get("explanation") or ""),
                "suggested_fix": str(item.get("suggested_fix") or ""),
                "confidence_score": min(1.0, max(0.4, float(item.get("confidence_score") or 0.85))),
                "page_url": steps[0].get("url") if steps else None,
            })
        return normalized

    def _rule_based_findings(
        self,
        persona: Dict[str, Any],
        journey_name: str,
        steps: List[Dict[str, Any]],
        dom_signals: List[Dict[str, Any]],
        console_errors: List[str],
        completion_status: str,
    ) -> List[Dict[str, Any]]:
        """Deterministic, evidence-backed findings derived from real DOM & step telemetry."""
        findings: List[Dict[str, Any]] = []
        p_name = persona.get("name", "Persona")

        # 1. Failed steps -> Critical or High Interaction/Journey findings
        for s in steps:
            if s.get("status") == "failed":
                sev = "critical" if completion_status in ("failed", "abandoned") else "high"
                findings.append({
                    "finding_type": "usability",
                    "category": "Interaction",
                    "severity": sev,
                    "title": f"Step {s.get('step_number')} failed: {s.get('action', '').upper()} interaction blocked",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": s.get("step_number"),
                    "description": f"During '{s.get('description')}', the browser could not complete the {s.get('action')} action.",
                    "evidence": f"URL={s.get('url')} | selector={s.get('target_selector') or 'N/A'} | error={s.get('error_message') or 'Action failed'}",
                    "user_impact": f"{p_name} cannot progress smoothly through '{journey_name}'.",
                    "explanation": "Target control was missing, hidden, disabled, or timed out before becoming interactive.",
                    "suggested_fix": "Ensure the interactive element is reliably rendered, visible, and uses a clear, stable selector.",
                    "confidence_score": 0.96,
                    "element_selector": s.get("target_selector"),
                    "page_url": s.get("url"),
                    "screenshot_path": s.get("screenshot_path"),
                })

        # 2. Browser console errors -> High Trust / Interaction finding
        if console_errors:
            findings.append({
                "finding_type": "usability",
                "category": "Trust",
                "severity": "high",
                "title": "Runtime browser console error detected during journey",
                "persona_name": p_name,
                "journey_name": journey_name,
                "step_number": steps[0].get("step_number", 1) if steps else 1,
                "description": f"Observed {len(console_errors)} JavaScript console/page error(s) while executing '{journey_name}'.",
                "evidence": console_errors[0][:300],
                "user_impact": "Uncaught runtime errors undermine user trust and can silently break form submissions or navigation.",
                "explanation": "A frontend script threw an unhandled exception or logged a console error during interaction.",
                "suggested_fix": "Inspect and fix the failing JavaScript handler and add graceful error boundaries.",
                "confidence_score": 0.94,
                "page_url": steps[0].get("url") if steps else None,
            })

        # 3. DOM inspection signals collected per step (deduped by signal type)
        seen_types = set()
        for sig in dom_signals:
            sig_type = sig.get("type")
            if sig_type in seen_types:
                continue
            seen_types.add(sig_type)

            if sig_type == "cryptic_nav":
                findings.append({
                    "finding_type": "usability",
                    "category": "Navigation",
                    "severity": "high",
                    "title": "Unclear single-letter or abbreviated navigation links",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": sig.get("step_number", 1),
                    "description": "Navigation links use single-character labels without descriptive text or aria-labels.",
                    "evidence": sig.get("evidence", "Single-character nav link detected"),
                    "user_impact": f"{p_name} cannot easily predict where navigation links lead, causing hesitation and wrong clicks.",
                    "explanation": "Abbreviated or single-letter link text removes scannable context for first-time and non-native users.",
                    "suggested_fix": "Use clear, full-word navigation labels (e.g. 'Home', 'Products', 'Cart') and descriptive aria-labels.",
                    "confidence_score": 0.92,
                    "page_url": sig.get("url"),
                    "screenshot_path": sig.get("screenshot_path"),
                })
            elif sig_type == "vague_buttons":
                findings.append({
                    "finding_type": "content",
                    "category": "Content clarity",
                    "severity": "medium",
                    "title": "Vague or non-descriptive button labels",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": sig.get("step_number", 1),
                    "description": "Primary action buttons use ambiguous labels such as 'Go', 'OK', '?', or '...'.",
                    "evidence": sig.get("evidence", "Vague button text detected"),
                    "user_impact": f"{p_name} is uncertain what action will occur before clicking.",
                    "explanation": "Generic button copy fails to communicate action outcome.",
                    "suggested_fix": "Replace generic labels with action-specific copy (e.g. 'Create Account', 'Add to Cart', 'Submit Inquiry').",
                    "confidence_score": 0.90,
                    "page_url": sig.get("url"),
                    "screenshot_path": sig.get("screenshot_path"),
                })
            elif sig_type == "small_controls":
                findings.append({
                    "finding_type": "usability",
                    "category": "Interaction",
                    "severity": "high" if "Elderly" in p_name or "Low Vision" in p_name else "medium",
                    "title": "Small or low-legibility interactive controls (<12px font or <28px target)",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": sig.get("step_number", 1),
                    "description": "Buttons or interactive controls have undersized typography or compact hit areas.",
                    "evidence": sig.get("evidence", "Small control dimensions detected"),
                    "user_impact": f"{p_name} experiences difficulty reading button text and accurately clicking small targets.",
                    "explanation": "Computed font-size below 12px or height below 28px violates comfortable touch/pointer ergonomics.",
                    "suggested_fix": "Increase button font-size to >=14px and minimum clickable height to >=36–44px.",
                    "confidence_score": 0.91,
                    "page_url": sig.get("url"),
                    "screenshot_path": sig.get("screenshot_path"),
                })
            elif sig_type == "unlabeled_inputs":
                findings.append({
                    "finding_type": "usability",
                    "category": "Form usability",
                    "severity": "high",
                    "title": "Form inputs missing explicit <label> or aria-label",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": sig.get("step_number", 1),
                    "description": "One or more visible form fields lack an associated <label> element or aria-label attribute.",
                    "evidence": sig.get("evidence", "Unlabeled form inputs detected"),
                    "user_impact": f"{p_name} (especially screen-reader and low-vision users) may not know what data to enter.",
                    "explanation": "Inputs rely solely on visual layout or placeholders without programmatic label associations.",
                    "suggested_fix": "Associate every input with a visible <label for='...'> and clear format example.",
                    "confidence_score": 0.93,
                    "page_url": sig.get("url"),
                    "screenshot_path": sig.get("screenshot_path"),
                })
            elif sig_type == "excessive_fields":
                findings.append({
                    "finding_type": "usability",
                    "category": "Journey efficiency",
                    "severity": "medium",
                    "title": "High form density slows down task completion",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": sig.get("step_number", 1),
                    "description": "Form presents a high number of input fields on a single screen without progressive disclosure.",
                    "evidence": sig.get("evidence", "High input count detected"),
                    "user_impact": f"{p_name} faces unnecessary cognitive load and slower completion.",
                    "explanation": "Collecting too many fields at once increases abandonment risk.",
                    "suggested_fix": "Remove optional/redundant fields and group required fields logically.",
                    "confidence_score": 0.82,
                    "page_url": sig.get("url"),
                    "screenshot_path": sig.get("screenshot_path"),
                })
            elif sig_type == "missing_h1":
                findings.append({
                    "finding_type": "accessibility",
                    "category": "Accessibility",
                    "severity": "medium",
                    "title": "Page missing a primary <h1> heading",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": sig.get("step_number", 1),
                    "description": "No <h1> heading was found on the page, weakening document outline and screen-reader navigation.",
                    "evidence": sig.get("evidence", "No <h1> element present"),
                    "user_impact": f"{p_name} may struggle to orient themselves on the page.",
                    "explanation": "Clear heading hierarchy helps users scan and jump directly to main content.",
                    "suggested_fix": "Add a single descriptive <h1> heading for the main page topic.",
                    "confidence_score": 0.90,
                    "page_url": sig.get("url"),
                    "screenshot_path": sig.get("screenshot_path"),
                })
            elif sig_type == "missing_alt":
                findings.append({
                    "finding_type": "accessibility",
                    "category": "Accessibility",
                    "severity": "high",
                    "title": "Images missing alternative text (alt attribute)",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": sig.get("step_number", 1),
                    "description": "One or more rendered <img> elements lack an alt attribute.",
                    "evidence": sig.get("evidence", "Images missing alt text"),
                    "user_impact": f"{p_name} using assistive technology cannot perceive image meaning.",
                    "explanation": "Missing alt attributes prevent screen readers from describing visual content.",
                    "suggested_fix": "Provide concise descriptive alt text for informative images or alt='' for decorative ones.",
                    "confidence_score": 0.94,
                    "page_url": sig.get("url"),
                    "screenshot_path": sig.get("screenshot_path"),
                })
            elif sig_type == "auth_blocked":
                findings.append({
                    "finding_type": "usability",
                    "category": "Navigation",
                    "severity": "medium",
                    "title": "Journey encountered an authentication / login requirement",
                    "persona_name": p_name,
                    "journey_name": journey_name,
                    "step_number": sig.get("step_number", 1),
                    "description": "The target page requires user sign-in before the remainder of the flow can proceed.",
                    "evidence": sig.get("evidence", "Password / login wall detected"),
                    "user_impact": f"{p_name} must authenticate before completing this task.",
                    "explanation": "Protected workflows require manual login in the test browser or a public entry point.",
                    "suggested_fix": "Verify whether guest access or clearer sign-in guidance should be offered.",
                    "confidence_score": 0.95,
                    "page_url": sig.get("url"),
                    "screenshot_path": sig.get("screenshot_path"),
                })

        return findings

    def plan_journey_sync(
        self,
        dom_snapshot: Dict[str, Any],
        testing_goal: Optional[str] = None,
        journey_description: Optional[str] = None,
        max_steps: int = 8,
    ) -> tuple[List[str], List[Dict[str, Any]], str]:
        """
        Generate suggested goals and an executable step-by-step journey plan
        from real inspected DOM elements. Uses Gemini when configured, with a
        deterministic DOM-aware fallback.
        """
        purpose = dom_snapshot.get("detected_purpose") or "Web Application"
        links = dom_snapshot.get("links") or dom_snapshot.get("navLinks") or []
        buttons = dom_snapshot.get("buttons") or []
        inputs = dom_snapshot.get("inputs") or []
        target_url = dom_snapshot.get("url") or ""

        suggested_goals = self._suggest_goals_from_dom(purpose, links, buttons, inputs)

        if self.is_configured:
            try:
                client = self._get_client()
                prompt = (
                    "You are a UX test planner. Given a REAL DOM snapshot of a website and a user's testing goal, "
                    "generate a safe, realistic step-by-step browser test plan using ONLY elements actually present in the snapshot.\n"
                    "NEVER include payment submission, account deletion, or CAPTCHA bypass steps.\n"
                    f"Max steps: {max_steps}.\n"
                    f"Testing Goal: {testing_goal or 'Explore primary user journey and evaluate usability'}\n"
                    f"Journey Description: {journey_description or ''}\n"
                    f"DOM Snapshot: {json.dumps(dom_snapshot, default=str)[:6000]}\n\n"
                    "Return JSON object with keys:\n"
                    '  "suggested_goals": [3-4 short natural language goal strings],\n'
                    '  "steps": array of { "step": int, "action": "navigate"|"fill"|"click"|"verify", '
                    '"description": str, "target_text": str|null, "url": str|null, "hint": str|null }'
                )
                resp = client.generate_content(prompt)
                raw = (resp.text or "").strip()
                if raw.startswith("```"):
                    raw = raw.split("```", 2)[1]
                    if raw.startswith("json"):
                        raw = raw[4:]
                    raw = raw.rsplit("```", 1)[0].strip()
                data = json.loads(raw)
                steps = data.get("steps") if isinstance(data, dict) else None
                ai_goals = data.get("suggested_goals") if isinstance(data, dict) else None
                if isinstance(steps, list) and len(steps) > 0:
                    cleaned = []
                    for i, s in enumerate(steps[:max_steps], start=1):
                        if not isinstance(s, dict):
                            continue
                        act = str(s.get("action") or "verify").lower()
                        if act not in ("navigate", "fill", "click", "verify"):
                            act = "verify"
                        cleaned.append({
                            "step": i,
                            "action": act,
                            "description": str(s.get("description") or f"Step {i}"),
                            "target_text": s.get("target_text"),
                            "selector": s.get("selector"),
                            "url": s.get("url"),
                            "hint": s.get("hint"),
                        })
                    if cleaned:
                        return (ai_goals if isinstance(ai_goals, list) and ai_goals else suggested_goals), cleaned, "gemini+dom"
            except Exception:
                pass

        # Deterministic DOM-aware planner fallback
        goal_text = (testing_goal or journey_description or "").lower()
        steps: List[Dict[str, Any]] = [
            {
                "step": 1,
                "action": "navigate",
                "description": f"Open {target_url} and inspect initial layout",
                "url": target_url,
                "hint": "Check first impression, clarity, and primary navigation",
            }
        ]

        # Match relevant search/form inputs if goal mentions search/register/contact/form/login
        search_inputs = [i for i in inputs if i.get("visible") and ("search" in (i.get("name", "") + i.get("placeholder", "") + i.get("label", "")).lower() or i.get("type") == "search")]
        other_inputs = [i for i in inputs if i.get("visible") and i.get("type") not in ("hidden", "submit", "button")]

        if search_inputs and (not goal_text or any(k in goal_text for k in ("search", "find", "product", "course", "look"))):
            lbl = search_inputs[0].get("placeholder") or search_inputs[0].get("label") or "Search"
            steps.append({
                "step": len(steps) + 1,
                "action": "fill",
                "description": f"Enter a search query in '{lbl}'",
                "target_text": lbl,
                "hint": "Evaluate search discoverability and input feedback",
            })

        # Match links relevant to goal keywords
        goal_words = [w for w in goal_text.replace(",", " ").split() if len(w) > 3]
        scored_links = []
        for l in links:
            txt = (l.get("text") or l.get("ariaLabel") or "").strip()
            if not txt or len(txt) < 2:
                continue
            score = sum(1 for w in goal_words if w in txt.lower())
            scored_links.append((score, txt, l.get("href")))
        scored_links.sort(key=lambda x: x[0], reverse=True)

        picked_texts = set()
        for score, txt, _href in scored_links:
            if len(steps) >= max_steps - 1:
                break
            if txt.lower() in picked_texts:
                continue
            if score > 0 or len(steps) < 3:
                picked_texts.add(txt.lower())
                steps.append({
                    "step": len(steps) + 1,
                    "action": "click",
                    "description": f"Navigate to '{txt}'",
                    "target_text": txt,
                    "hint": "Check navigation clarity and page transition",
                })

        if other_inputs and len(steps) < max_steps - 1 and any(k in goal_text for k in ("register", "sign", "form", "contact", "book", "enroll", "submit")):
            steps.append({
                "step": len(steps) + 1,
                "action": "fill",
                "description": "Fill visible form fields",
                "hint": "Evaluate field labels, placeholders, and validation clarity",
            })

        # Add safe CTA click if relevant button exists
        safe_btns = [b for b in buttons if b.get("visible") and b.get("text") and len(b.get("text", "")) > 1]
        for b in safe_btns:
            if len(steps) >= max_steps - 1:
                break
            btxt = b["text"].strip()
            if any(w in btxt.lower() for w in goal_words) and btxt.lower() not in picked_texts:
                picked_texts.add(btxt.lower())
                steps.append({
                    "step": len(steps) + 1,
                    "action": "click",
                    "description": f"Click '{btxt}' button",
                    "target_text": btxt,
                    "hint": "Verify action feedback and clarity",
                })

        steps.append({
            "step": len(steps) + 1,
            "action": "verify",
            "description": "Verify destination page readability, controls, and accessibility",
            "hint": "Confirm goal outcome and absence of dead ends",
        })
        return suggested_goals, steps[:max_steps], "dom+rule_based"

    @staticmethod
    def _suggest_goals_from_dom(
        purpose: str,
        links: List[Dict[str, Any]],
        buttons: List[Dict[str, Any]],
        inputs: List[Dict[str, Any]],
    ) -> List[str]:
        goals: List[str] = []
        link_blob = " ".join((l.get("text") or "").lower() for l in links)
        if any(i.get("type") == "search" or "search" in (i.get("placeholder", "") + i.get("name", "")).lower() for i in inputs):
            goals.append("Search for an item or topic and evaluate result clarity")
        if any(w in link_blob for w in ("product", "shop", "catalog", "store", "pricing")):
            goals.append("Browse offerings and inspect details before taking action")
        if any(w in link_blob for w in ("contact", "support", "help")):
            goals.append("Find contact or support information and test form usability")
        if any(w in link_blob for w in ("register", "signup", "sign up", "enroll", "get started")):
            goals.append("Evaluate the sign-up or onboarding flow for first-time users")
        if not goals:
            goals.append(f"Explore primary navigation and key content on this {purpose}")
        goals.append("Verify readability, contrast, and keyboard/screen-reader accessibility")
        return goals[:4]

    @staticmethod
    def _dedupe_findings(findings: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        seen = set()
        out = []
        for f in findings:
            key = (f.get("title", "").lower(), f.get("step_number"))
            if key not in seen:
                seen.add(key)
                out.append(f)
        return out


gemini_client = GeminiClient()
