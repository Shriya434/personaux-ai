"""axe-core accessibility runner integrated with Playwright."""
import os
from typing import Any, Dict, List
from playwright.sync_api import Page

AXE_JS_PATH = os.path.join(os.path.dirname(__file__), "axe.min.js")

IMPACT_TO_SEVERITY = {
    "critical": "critical",
    "serious": "high",
    "moderate": "medium",
    "minor": "low",
}

IMPACT_TO_SCORE = {
    "critical": 9.5,
    "serious": 8.0,
    "moderate": 5.5,
    "minor": 3.0,
}


def _extract_wcag(tags: List[str]) -> str:
    wcag_tags = [t.upper() for t in tags if t.startswith("wcag")]
    return ", ".join(wcag_tags[:3]) if wcag_tags else "WCAG 2.1 AA"


class AxeRunner:
    """Runs axe-core + keyboard/focus accessibility audits via Playwright."""

    def run_sync(self, page: Page) -> List[Dict[str, Any]]:
        """Inject axe-core into the live Playwright page and return normalized violations."""
        findings: List[Dict[str, Any]] = []
        try:
            has_axe = page.evaluate("() => typeof window.axe !== 'undefined'")
            if not has_axe and os.path.exists(AXE_JS_PATH):
                page.add_script_tag(path=AXE_JS_PATH)

            results = page.evaluate("""async () => {
                if (typeof window.axe === 'undefined') return { violations: [] };
                return await window.axe.run(document, {
                    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }
                });
            }""")

            for v in results.get("violations", []):
                impact = (v.get("impact") or "moderate").lower()
                severity = IMPACT_TO_SEVERITY.get(impact, "medium")
                nodes = v.get("nodes", [])
                first_node = nodes[0] if nodes else {}
                selector = ""
                if first_node.get("target"):
                    selector = str(first_node["target"][0])[:450]
                html_snippet = (first_node.get("html") or "")[:240]
                failure_summary = (first_node.get("failureSummary") or v.get("description") or "")[:400]

                findings.append({
                    "finding_type": "accessibility",
                    "category": "Accessibility",
                    "severity": severity,
                    "title": f"[a11y] {v.get('help', v.get('id', 'Accessibility violation'))}"[:290],
                    "description": f"{v.get('description', '')} ({len(nodes)} element(s) affected).",
                    "evidence": f"axe-rule={v.get('id')} | selector={selector or 'N/A'} | snippet={html_snippet}",
                    "user_impact": f"Users relying on assistive technology, keyboard navigation, or high contrast face a {impact} barrier.",
                    "explanation": failure_summary,
                    "suggested_fix": f"Resolve WCAG violation '{v.get('id')}': {v.get('help', '')}. Reference: {v.get('helpUrl', '')}",
                    "element_selector": selector or None,
                    "page_url": page.url,
                    "wcag_criteria": _extract_wcag(v.get("tags", [])),
                    "axe_rule_id": v.get("id"),
                    "impact_score": IMPACT_TO_SCORE.get(impact, 5.0),
                    "confidence_score": 0.96,
                })

            # Additional focus-outline / keyboard accessibility check
            focus_issues = self._check_focus_and_keyboard_sync(page)
            findings.extend(focus_issues)
        except Exception:
            # Never crash test execution if axe injection fails on a restricted CSP page
            pass
        return findings

    def _check_focus_and_keyboard_sync(self, page: Page) -> List[Dict[str, Any]]:
        """Detect custom keyboard/focus barriers (outline:none without visible focus ring)."""
        issues: List[Dict[str, Any]] = []
        try:
            bad_focus = page.evaluate("""() => {
                const els = Array.from(document.querySelectorAll("a[href], button, input, select, textarea"));
                const hiddenFocus = [];
                for (const el of els.slice(0, 40)) {
                    const cs = getComputedStyle(el);
                    if (el.className && String(el.className).includes('outline-none') && !String(el.className).includes('focus:ring')) {
                        hiddenFocus.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''));
                    }
                }
                return hiddenFocus.slice(0, 5);
            }""")
            if bad_focus:
                issues.append({
                    "finding_type": "accessibility",
                    "category": "Accessibility",
                    "severity": "medium",
                    "title": "[a11y] Interactive controls suppress keyboard focus outline",
                    "description": f"Found {len(bad_focus)} interactive control(s) using 'outline-none' without a visible focus ring.",
                    "evidence": f"Elements with suppressed focus outline: {', '.join(bad_focus)}",
                    "user_impact": "Keyboard-only and low-vision users cannot see which control currently has focus.",
                    "explanation": "CSS removes the default browser focus outline without providing an alternative focus-visible ring.",
                    "suggested_fix": "Add focus-visible:ring-2 focus-visible:ring-indigo-500 or restore default browser focus outlines.",
                    "element_selector": bad_focus[0],
                    "page_url": page.url,
                    "wcag_criteria": "WCAG 2.1 AA 2.4.7 Focus Visible",
                    "axe_rule_id": "focus-visible-check",
                    "impact_score": 6.0,
                    "confidence_score": 0.88,
                })
        except Exception:
            pass
        return issues


axe_runner = AxeRunner()
