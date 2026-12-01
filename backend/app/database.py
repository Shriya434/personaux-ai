"""SQLAlchemy database setup and session management."""
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import declarative_base, sessionmaker
from .config import get_settings

settings = get_settings()

# SQLite engine — enable WAL mode and foreign keys
engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False},
)


@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Dependency — yields a database session and ensures it is closed."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all tables defined in models and seed initial data."""
    from .models import (  # noqa: F401
        persona,
        journey,
        test_run,
        persona_run,
        journey_step,
        finding,
        review_record,
    )
    from .seed import seed_db

    Base.metadata.create_all(bind=engine)
    _ensure_columns()
    db = SessionLocal()
    try:
        seed_result = seed_db(db)
        if seed_result["personas_added"] or seed_result["journeys_added"]:
            print(f"🌱 Seeded database: {seed_result}")
    finally:
        db.close()


def _ensure_columns():
    """Idempotently add new Stage 5 columns to existing SQLite tables."""
    migrations = {
        "personas": [
            ("testing_focus", "TEXT DEFAULT ''"),
            ("difficulty_level", "VARCHAR(20) DEFAULT 'medium'"),
        ],
        "journeys": [
            ("optional_url", "VARCHAR(500)"),
            ("interaction_hints", "TEXT"),
        ],
        "test_runs": [
            ("journey_ids", "JSON DEFAULT '[]'"),
            ("target_mode", "VARCHAR(20) DEFAULT 'demo'"),
            ("capture_screenshots", "INTEGER DEFAULT 1"),
            ("run_accessibility", "INTEGER DEFAULT 1"),
            ("run_ai_analysis", "INTEGER DEFAULT 1"),
            ("max_execution_seconds", "INTEGER DEFAULT 120"),
            ("testing_goal", "TEXT"),
            ("journey_description", "TEXT"),
            ("max_steps", "INTEGER DEFAULT 15"),
        ],
        "findings": [
            ("category", "VARCHAR(50) DEFAULT 'Interaction'"),
            ("persona_name", "VARCHAR(120)"),
            ("journey_name", "VARCHAR(150)"),
            ("evidence", "TEXT"),
            ("user_impact", "TEXT"),
            ("confidence_score", "FLOAT DEFAULT 0.85"),
        ],
    }
    with engine.begin() as conn:
        for table, cols in migrations.items():
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
            }
            for col_name, col_def in cols:
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))
