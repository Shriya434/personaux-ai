"""PersonaUX AI – FastAPI application entry point."""
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import get_settings
from .database import init_db
from .api.routes import health, personas, journeys, tests, findings, reports, demo_app

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    init_db()
    os.makedirs(settings.screenshots_dir, exist_ok=True)
    print(f"✅ {settings.app_name} v{settings.app_version} started")
    print(f"📂 Screenshots directory: {settings.screenshots_dir}")
    yield
    print("🛑 Application shutting down")


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI Persona-Based UX Testing Agent",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    lifespan=lifespan,
)

# CORS — allow the Vite dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for screenshots
os.makedirs(settings.screenshots_dir, exist_ok=True)
app.mount("/screenshots", StaticFiles(directory=settings.screenshots_dir), name="screenshots")

# Register routers
app.include_router(health.router, prefix="/api", tags=["Health"])
app.include_router(personas.router, prefix="/api/personas", tags=["Personas"])
app.include_router(journeys.router, prefix="/api/journeys", tags=["Journeys"])
app.include_router(tests.router, prefix="/api/tests", tags=["Tests"])
app.include_router(findings.router, prefix="/api/findings", tags=["Findings"])
app.include_router(reports.router, prefix="/api/reports", tags=["Reports"])
app.include_router(demo_app.router, prefix="/api/demo-app", tags=["Demo App"])
