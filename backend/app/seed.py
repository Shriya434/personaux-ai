"""Database seed data for default personas and predefined user journeys."""
from sqlalchemy.orm import Session
from .models import Persona, Journey


DEFAULT_PERSONAS = [
    {
        "name": "First-Time User",
        "age": 27,
        "occupation": "Marketing Coordinator",
        "tech_savviness": "medium",
        "goals": "Quickly understand what the site offers, find a product, and complete checkout or registration without confusion.",
        "frustrations": "Unclear navigation labels, hidden fees, confusing empty states, and unexpected extra form steps.",
        "behaviour_traits": [
            "Reads headings and primary buttons first",
            "Relies on clear visual hierarchy and breadcrumbs",
            "Expects helpful inline validation when making form mistakes",
        ],
        "accessibility_needs": ["Clear labels", "Descriptive button text", "Helpful error messages"],
        "testing_focus": "Onboarding clarity, navigation discoverability, and form error guidance",
        "difficulty_level": "easy",
        "description": "A new visitor exploring the website for the very first time with no prior familiarity.",
        "avatar_emoji": "🌟",
        "is_default": 1,
    },
    {
        "name": "Elderly User",
        "age": 72,
        "occupation": "Retired Teacher",
        "tech_savviness": "low",
        "goals": "Browse products comfortably, read details clearly, and complete forms at a steady pace without feeling rushed.",
        "frustrations": "Tiny text, low-contrast buttons, cryptic error codes, and hard-to-find navigation links.",
        "behaviour_traits": [
            "Reads instructions carefully before clicking",
            "Prefers explicit labels over icons alone",
            "Easily confused by sudden layout changes or ambiguous controls",
        ],
        "accessibility_needs": ["Large readable text", "High color contrast", "Explicit form instructions"],
        "testing_focus": "Text legibility, button contrast, step-by-step clarity, and forgiving error recovery",
        "difficulty_level": "medium",
        "description": "An older adult with limited technical experience who needs clear, legible, and forgiving interfaces.",
        "avatar_emoji": "👵",
        "is_default": 1,
    },
    {
        "name": "User with Low Vision",
        "age": 41,
        "occupation": "Financial Analyst",
        "tech_savviness": "high",
        "goals": "Navigate the entire journey using keyboard focus, screen-reader semantics, and high-contrast visual cues.",
        "frustrations": "Missing ARIA labels, invisible focus indicators, poor text-to-background contrast, and unlabeled form inputs.",
        "behaviour_traits": [
            "Tabs through interactive elements via keyboard",
            "Relies on semantic HTML, aria-labels, and alt text",
            "Zooms browser or uses screen magnification",
        ],
        "accessibility_needs": ["WCAG AA/AAA contrast", "Visible focus rings", "Screen-reader labels"],
        "testing_focus": "WCAG contrast, keyboard tab order, focus indicators, and ARIA/label completeness",
        "difficulty_level": "hard",
        "description": "A user with visual impairment who depends on contrast, zoom, keyboard navigation, and accessible markup.",
        "avatar_emoji": "🦯",
        "is_default": 1,
    },
    {
        "name": "Impatient Power User",
        "age": 31,
        "occupation": "Software Engineer",
        "tech_savviness": "high",
        "goals": "Complete tasks as fast as possible using search, keyboard shortcuts, and minimal clicks.",
        "frustrations": "Unnecessary mandatory steps, slow or clunky search, redundant confirmations, and unclear CTAs.",
        "behaviour_traits": [
            "Jumps straight to search or primary CTA",
            "Abandons flows with pointless friction or extra steps",
            "Expects instant feedback and fast transitions",
        ],
        "accessibility_needs": ["Keyboard efficiency", "Fast search & filtering", "Streamlined forms"],
        "testing_focus": "Task completion speed, redundant checkout steps, search responsiveness, and CTA clarity",
        "difficulty_level": "hard",
        "description": "A tech-savvy user who values speed, efficiency, and zero tolerance for unnecessary UX friction.",
        "avatar_emoji": "⚡",
        "is_default": 1,
    },
    {
        "name": "Non-Native English Speaker",
        "age": 34,
        "occupation": "Architect",
        "tech_savviness": "medium",
        "goals": "Understand product information, form requirements, and error messages using plain, unambiguous language.",
        "frustrations": "Jargon, cryptic error codes, single-letter or vague button labels, and missing field format examples.",
        "behaviour_traits": [
            "Looks for plain-language instructions and examples",
            "Relies on clear icons paired with descriptive text",
            "Struggles when error messages do not explain how to fix the issue",
        ],
        "accessibility_needs": ["Plain language", "Format examples", "Clear error explanations"],
        "testing_focus": "Plain-language copy, clear button labels, input format hints, and actionable error text",
        "difficulty_level": "medium",
        "description": "An international user fluent enough for daily browsing who benefits from clear, jargon-free copy.",
        "avatar_emoji": "🌍",
        "is_default": 1,
    },
]


DEFAULT_JOURNEYS = [
    {
        "name": "User Registration",
        "description": "Navigate to the registration page, test form validation, and create a new user account.",
        "start_url": "http://localhost:3001/register",
        "steps": [
            {"step": 1, "action": "navigate", "description": "Open the Registration page", "selector": "[data-testid='register-page']"},
            {"step": 2, "action": "click", "description": "Submit empty form to check validation feedback", "selector": "[data-testid='register-submit-btn']"},
            {"step": 3, "action": "fill", "description": "Enter full name, email, password, and confirm password", "selector": "[data-testid='register-form']"},
            {"step": 4, "action": "click", "description": "Accept terms and submit registration", "selector": "[data-testid='register-submit-btn']"},
            {"step": 5, "action": "verify", "description": "Verify Account Created confirmation message", "selector": "[data-testid='register-success']"},
        ],
        "expected_outcome": "User sees clear field instructions, helpful validation errors, and an Account Created confirmation.",
        "interaction_hints": "Test submitting empty fields first, then fill valid credentials.",
        "is_default": 1,
    },
    {
        "name": "Product Purchase",
        "description": "Search for a product, inspect details, add to cart, and complete the demo checkout flow.",
        "start_url": "http://localhost:3001/",
        "steps": [
            {"step": 1, "action": "navigate", "description": "Open ShopEasy home page", "selector": "[data-testid='home-page']"},
            {"step": 2, "action": "fill", "description": "Search for a product in the search bar", "selector": "[data-testid='search-input']"},
            {"step": 3, "action": "click", "description": "Open product details page", "selector": "[data-testid='product-card'] a"},
            {"step": 4, "action": "click", "description": "Add product to shopping cart", "selector": "[data-testid='detail-add-to-cart']"},
            {"step": 5, "action": "navigate", "description": "Open shopping cart and proceed to checkout", "selector": "[data-testid='proceed-to-checkout-btn']"},
            {"step": 6, "action": "fill", "description": "Complete shipping and demo payment forms", "selector": "[data-testid='checkout-page']"},
            {"step": 7, "action": "verify", "description": "Verify Order Confirmed page with reference ID", "selector": "[data-testid='order-success-page']"},
        ],
        "expected_outcome": "User can smoothly find a product, manage cart quantity, and complete demo checkout.",
        "interaction_hints": "Use the header search bar, inspect product card details, and verify cart badge count.",
        "is_default": 1,
    },
    {
        "name": "Contact Form Submission",
        "description": "Navigate to the Contact Support page, verify validation, and submit an inquiry.",
        "start_url": "http://localhost:3001/contact",
        "steps": [
            {"step": 1, "action": "navigate", "description": "Open the Contact Support page", "selector": "[data-testid='contact-page']"},
            {"step": 2, "action": "click", "description": "Submit empty contact form to test validation", "selector": "[data-testid='contact-submit-btn']"},
            {"step": 3, "action": "fill", "description": "Fill in name, email, subject, and message", "selector": "[data-testid='contact-form']"},
            {"step": 4, "action": "click", "description": "Submit the completed contact form", "selector": "[data-testid='contact-submit-btn']"},
            {"step": 5, "action": "verify", "description": "Verify Message Sent confirmation state", "selector": "[data-testid='contact-success']"},
        ],
        "expected_outcome": "User receives clear validation guidance and a confirmation message after submitting.",
        "interaction_hints": "Check whether required field markers and error messages are clear.",
        "is_default": 1,
    },
]


def seed_db(db: Session) -> dict:
    """Idempotently seed default personas and journeys."""
    personas_added = 0
    journeys_added = 0

    updated = False
    for p_data in DEFAULT_PERSONAS:
        exists = db.query(Persona).filter(Persona.name == p_data["name"]).first()
        if not exists:
            db.add(Persona(**p_data))
            personas_added += 1
        else:
            if not exists.testing_focus:
                exists.testing_focus = p_data["testing_focus"]
                updated = True
            if not exists.difficulty_level:
                exists.difficulty_level = p_data["difficulty_level"]
                updated = True

    for j_data in DEFAULT_JOURNEYS:
        exists = db.query(Journey).filter(Journey.name == j_data["name"]).first()
        if not exists:
            db.add(Journey(**j_data))
            journeys_added += 1
        elif not exists.interaction_hints:
            exists.interaction_hints = j_data["interaction_hints"]
            updated = True

    if personas_added or journeys_added or updated:
        db.commit()

    return {"personas_added": personas_added, "journeys_added": journeys_added}
