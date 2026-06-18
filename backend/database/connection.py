"""Database connection and session management"""
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy import text, event
from config.settings import settings
import logging

logger = logging.getLogger(__name__)

# Create async engine with SQLite/PostgreSQL support
engine_kwargs = {
    "echo": settings.DATABASE_ECHO,
}

# PostgreSQL specific settings
if "postgresql" in settings.DATABASE_URL:
    engine_kwargs.update({
        "pool_size": 10,
        "max_overflow": 20,
        "pool_pre_ping": True,
    })

engine = create_async_engine(settings.DATABASE_URL, **engine_kwargs)

# Enable foreign keys for SQLite
if "sqlite" in settings.DATABASE_URL:
    @event.listens_for(engine.sync_engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

# Session factory
async_session_maker = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

# Base class for models
Base = declarative_base()


async def get_db() -> AsyncSession:
    """Dependency for getting database session"""
    async with async_session_maker() as session:
        try:
            yield session
            await session.commit()
        except Exception as e:
            await session.rollback()
            logger.error(f"Database session error: {e}")
            raise
        finally:
            await session.close()


async def init_db():
    """Initialize database tables"""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await _sync_sqlite_schema(conn)
    logger.info("Database tables created successfully")


async def _sync_sqlite_schema(conn):
    """Keep the local SQLite database compatible with current models.

    The project does not use Alembic yet, so create_all() cannot add columns to
    existing tables. These small idempotent migrations prevent old local DBs from
    breaking runtime queries after model changes.
    """
    if "sqlite" not in settings.DATABASE_URL:
        return

    async def columns(table_name: str) -> set[str]:
        result = await conn.exec_driver_sql(f'PRAGMA table_info("{table_name}")')
        return {row[1] for row in result.fetchall()}

    grade_columns = await columns("grades")
    if "week_number" not in grade_columns:
        await conn.exec_driver_sql("ALTER TABLE grades ADD COLUMN week_number INTEGER")

    user_columns = await columns("users")
    if "preferred_language" not in user_columns:
        await conn.exec_driver_sql(
            "ALTER TABLE users ADD COLUMN preferred_language VARCHAR(10) NOT NULL DEFAULT 'ru'"
        )
    if "banner_url" not in user_columns:
        await conn.exec_driver_sql("ALTER TABLE users ADD COLUMN banner_url VARCHAR(500)")

    independent_work_columns = await columns("independent_works")
    if "assignment_id" not in independent_work_columns:
        await conn.exec_driver_sql("ALTER TABLE independent_works ADD COLUMN assignment_id INTEGER")

    # Backfill legacy grades so transcript and AI analysis can group them by the
    # 15-week academic timeline. Topic order is the most reliable signal for old
    # seed rows; milestone grade types are pinned to RK/exam weeks.
    await conn.exec_driver_sql(
        """
        UPDATE grades
        SET week_number = CASE
            WHEN grade_type IN ('MIDTERM1', 'midterm1') THEN 7
            WHEN grade_type IN ('MIDTERM2', 'midterm2', 'FINAL', 'final', 'EXAM', 'exam') THEN 15
            WHEN grade_type IN ('MIDTERM', 'midterm') THEN
                CASE
                    WHEN topic_id IS NOT NULL AND COALESCE((
                        SELECT order_num FROM topics WHERE topics.id = grades.topic_id
                    ), 0) > 7 THEN 15
                    ELSE 7
                END
            WHEN topic_id IS NOT NULL THEN (
                (COALESCE((SELECT order_num FROM topics WHERE topics.id = grades.topic_id), 1) - 1) % 15
            ) + 1
            ELSE 1
        END
        WHERE week_number IS NULL
        """
    )


async def drop_db():
    """Drop all database tables"""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    logger.info("Database tables dropped")


async def check_db_connection() -> bool:
    """Check if database connection is working"""
    try:
        async with async_session_maker() as session:
            await session.execute(text("SELECT 1"))
        return True
    except Exception as e:
        logger.error(f"Database connection failed: {e}")
        return False
