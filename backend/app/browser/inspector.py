"""Dynamic website DOM inspector and adaptive journey planner."""
import asyncio
from typing import Any, Dict, List, Optional
from playwright.sync_api import sync_playwright, Page

from ..config import get_settings
from ..security.url_validator import validate_target_url, detect_captcha_or_bot_wall

settings = get_settings()

COOKIE_CONSENT_TEXTS = (
    "accept all",
    "accept cookies",
    "allow all",
    "i agree",
    "got it",
    "accept",
    "agree",
)


def dismiss_cookie_banner_sync(page: Page) -> bool:
    """Best-effort dismissal of common cookie consent banners without clicking destructive buttons."""
    try:
        for text in COOKIE_CONSENT_TEXTS:
            btn = page.locator(
                f"button:visible:has-text('{text}'), [role='button']:visible:has-text('{text}'), a:visible:has-text('{text}')"
            ).first
            if btn.count() > 0:
                btn_text = (btn.inner_text() or "").strip().lower()
                if len(btn_text) <= 32 and any(k in btn_text for k in ("cookie", "accept", "agree", "allow", "got it")):
                    btn.click(timeout=2000)
                    page.wait_for_timeout(250)
                    return True
    except Exception:
        pass
    return False


def extract_rich_dom_snapshot_sync(page: Page) -> Dict[str, Any]:
    """Extract structured, website-agnostic DOM context for planning and UX analysis."""
    try:
        snapshot = page.evaluate("""() => {
            const title = (document.title || '').trim();
            const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
            const bodyText = (document.body?.innerText || '').trim();

            const headings = Array.from(document.querySelectorAll('h1, h2, h3')).slice(0, 20).map(h => ({
                level: h.tagName.toLowerCase(),
                text: (h.innerText || '').trim().slice(0, 140),
            })).filter(h => h.text);

            const navLinks = Array.from(document.querySelectorAll('nav a, header a')).slice(0, 25).map(a => ({
                text: (a.innerText || '').trim().slice(0, 80),
                ariaLabel: a.getAttribute('aria-label') || '',
                href: a.getAttribute('href') || '',
            }));

            const links = Array.from(document.querySelectorAll('a[href]')).slice(0, 35).map(a => ({
                text: (a.innerText || '').trim().slice(0, 80),
                ariaLabel: a.getAttribute('aria-label') || '',
                href: a.getAttribute('href') || '',
            })).filter(l => l.text || l.ariaLabel);

            const buttons = Array.from(document.querySelectorAll("button, [role='button'], input[type='submit'], input[type='button']")).slice(0, 25).map(b => {
                const cs = getComputedStyle(b);
                const r = b.getBoundingClientRect();
                return {
                    text: (b.innerText || b.value || '').trim().slice(0, 80),
                    ariaLabel: b.getAttribute('aria-label') || '',
                    type: b.getAttribute('type') || 'button',
                    fontSize: parseFloat(cs.fontSize) || 14,
                    height: r.height,
                    visible: r.width > 0 && r.height > 0,
                };
            });

            const inputs = Array.from(document.querySelectorAll('input, textarea, select')).slice(0, 25).map(inp => {
                const id = inp.id;
                const labelEl = id ? document.querySelector(`label[for="${id}"]`) : null;
                const ariaLabel = inp.getAttribute('aria-label') || '';
                const placeholder = inp.getAttribute('placeholder') || '';
                const hasLabel = Boolean(labelEl) || Boolean(ariaLabel) || Boolean(inp.closest('label'));
                return {
                    tag: inp.tagName.toLowerCase(),
                    type: (inp.getAttribute('type') || inp.tagName.toLowerCase()).toLowerCase(),
                    name: inp.getAttribute('name') || '',
                    id: id || '',
                    placeholder,
                    label: (labelEl?.innerText || ariaLabel || '').trim(),
                    hasLabel,
                    visible: inp.offsetParent !== null,
                };
            });

            const images = Array.from(document.querySelectorAll('img')).slice(0, 30);
            const imagesMissingAlt = images.filter(img => !img.hasAttribute('alt') || (img.getAttribute('alt') || '').trim() === '').length;
            const hasPasswordField = inputs.some(i => i.type === 'password' && i.visible);
            const hasH1 = headings.some(h => h.level === 'h1');
            const formsCount = document.querySelectorAll('form').length;

            return {
                url: window.location.href,
                title,
                metaDescription: metaDesc,
                textLength: bodyText.length,
                textSample: bodyText.slice(0, 1200),
                headings,
                navLinks,
                links,
                buttons,
                inputs,
                formsCount,
                imagesTotal: images.length,
                imagesMissingAlt,
                hasPasswordField,
                hasH1,
            };
        }""")
        snapshot["captcha_detected"] = detect_captcha_or_bot_wall(snapshot.get("textSample", "") + " " + snapshot.get("title", ""))
        return snapshot
    except Exception:
        return {
            "url": page.url,
            "title": "",
            "metaDescription": "",
            "textLength": 0,
            "textSample": "",
            "headings": [],
            "navLinks": [],
            "links": [],
            "buttons": [],
            "inputs": [],
            "formsCount": 0,
            "imagesTotal": 0,
            "imagesMissingAlt": 0,
            "hasPasswordField": False,
            "hasH1": False,
            "captcha_detected": False,
        }


def infer_website_purpose(snapshot: Dict[str, Any]) -> str:
    """Infer a concise human-readable description of what the website does from DOM signals."""
    blob = " ".join([
        snapshot.get("title", ""),
        snapshot.get("metaDescription", ""),
        " ".join(h.get("text", "") for h in snapshot.get("headings", [])[:6]),
        " ".join(l.get("text", "") for l in snapshot.get("navLinks", [])[:10]),
    ]).lower()

    if any(w in blob for w in ("cart", "shop", "product", "price", "checkout", "store", "buy")):
        return "E-commerce / Online Store"
    if any(w in blob for w in ("course", "learn", "enroll", "student", "curriculum", "academy", "tutorial")):
        return "Education / Learning Platform"
    if any(w in blob for w in ("book", "appointment", "schedule", "reservation", "clinic", "hotel")):
        return "Booking / Scheduling Service"
    if any(w in blob for w in ("docs", "documentation", "api", "reference", "guide", "developer")):
        return "Documentation / Developer Portal"
    if any(w in blob for w in ("contact", "pricing", "features", "demo", "signup", "saas")):
        return "SaaS / Business Website"
    if any(w in blob for w in ("news", "article", "blog", "post", "read")):
        return "Content / Publishing Site"
    return "General Web Application"


def inspect_url_sync(target_url: str, target_mode: str = "custom") -> Dict[str, Any]:
    """Open a validated URL in Playwright Chromium and return its live DOM snapshot."""
    validated = validate_target_url(target_url, target_mode)
    if hasattr(asyncio, "WindowsProactorEventLoopPolicy"):
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=settings.browser_headless)
        try:
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()
            page.goto(validated, wait_until="domcontentloaded", timeout=15000)
            page.wait_for_timeout(500)
            if target_mode == "custom":
                dismiss_cookie_banner_sync(page)
            snap = extract_rich_dom_snapshot_sync(page)
            snap["detected_purpose"] = infer_website_purpose(snap)
            return snap
        finally:
            browser.close()
