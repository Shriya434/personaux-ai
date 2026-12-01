"""Secure URL validation and safety guards for universal website testing."""
import ipaddress
import socket
from urllib.parse import urlparse


BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "metadata",
}

UNSAFE_ACTION_KEYWORDS = (
    "place order",
    "complete purchase",
    "pay now",
    "submit payment",
    "confirm payment",
    "buy with",
    "delete account",
    "remove account",
    "close account",
    "deactivate account",
    "send email",
    "send message",
    "transfer funds",
    "wire transfer",
)

CAPTCHA_INDICATORS = (
    "recaptcha",
    "hcaptcha",
    "cf-turnstile",
    "verify you are human",
    "i'm not a robot",
    "i am not a robot",
    "attention required! | cloudflare",
    "checking your browser before accessing",
)


def _is_private_or_reserved_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
        return (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
            or ip.is_unspecified
        )
    except ValueError:
        return True


def validate_target_url(url: str, target_mode: str = "custom") -> str:
    """
    Validate a target URL.
    Accepts any valid http:// or https:// website (external or local dev servers)
    while blocking unsafe non-HTTP schemes (file://, javascript:, data:) and cloud metadata endpoints.
    """
    raw = (url or "").strip()
    if not raw:
        raise ValueError("Target URL is required.")

    parsed = urlparse(raw)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only http:// and https:// URLs are permitted.")
    if not parsed.netloc or not parsed.hostname:
        raise ValueError("URL must include a valid hostname.")

    hostname = parsed.hostname.lower().strip(".")
    if hostname in ("metadata.google.internal", "metadata") or hostname.startswith("169.254."):
        raise ValueError(f"Access to cloud metadata host '{hostname}' is not permitted.")

    return raw


def is_unsafe_action_text(text: str) -> bool:
    """Return True if button/action text indicates a destructive, payment, or irreversible action."""
    lower = (text or "").strip().lower()
    if not lower:
        return False
    return any(kw in lower for kw in UNSAFE_ACTION_KEYWORDS)


def detect_captcha_or_bot_wall(html_or_text: str) -> bool:
    """Return True if page content indicates a CAPTCHA or anti-bot gate."""
    lower = (html_or_text or "").lower()
    return any(ind in lower for ind in CAPTCHA_INDICATORS)
