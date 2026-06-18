"""
EduAI Platform - Главный файл приложения.
Образовательная платформа с AI для анализа успеваемости.
"""
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path
import time
import traceback
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from loguru import logger
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request as StarletteRequest
from starlette.responses import Response as StarletteResponse
import jwt

from config.settings import settings
from database.connection import init_db

logger.remove()
logger.add(
    sys.stdout,
    level="DEBUG" if settings.DEBUG else "INFO",
    colorize=True,
    enqueue=True,
    backtrace=True,
    diagnose=settings.DEBUG,
    format=(
        "<green>{time:YYYY-MM-DD HH:mm:ss.SSS}</green> | "
        "<level>{level:<7}</level> | "
        "<cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> - "
        "<level>{message}</level>"
    ),
)

# Базовая директория проекта
BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Жизненный цикл приложения"""
    # Startup
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    
    # Создание директорий для uploads
    UPLOAD_DIR.mkdir(exist_ok=True)
    (UPLOAD_DIR / "avatars").mkdir(exist_ok=True)
    (UPLOAD_DIR / "banners").mkdir(exist_ok=True)
    (UPLOAD_DIR / "documents").mkdir(exist_ok=True)
    (UPLOAD_DIR / "posts").mkdir(exist_ok=True)
    (UPLOAD_DIR / "chat").mkdir(exist_ok=True)
    
    # Инициализация базы данных
    try:
        await init_db()
        logger.info("Database initialized successfully")
    except Exception as e:
        logger.error(f"Failed to initialize database: {e}")

    grade_bulk_routes = [
        route.path for route in app.routes
        if "weekly-bulk" in getattr(route, "path", "")
    ]
    logger.info(f"Grade bulk endpoints loaded: {grade_bulk_routes}")
    
    yield
    
    # Shutdown
    logger.info("Shutting down application")
    
    # Закрытие AI сервиса
    from services.ai_service import ai_service
    await ai_service.close()


# Создание приложения
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Образовательная платформа с AI для анализа успеваемости студентов",
    docs_url="/api/docs" if settings.DEBUG else None,
    redoc_url="/api/redoc" if settings.DEBUG else None,
    lifespan=lifespan,
    redirect_slashes=False,  # Отключаем 307-редиректы для отсутствия слеша в конце
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Статические файлы
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Импорт и подключение роутеров
from routes import (
    auth_router,
    users_router,
    faculties_router,
    groups_router,
    students_router,
    teachers_router,
    subjects_router,
    topics_router,
    grades_router,
    notifications_router,
    schedule_router,
    ai_router,
    next_level_router,
    quiz_router,
    chat_router,
    posts_router,
    courses_router,
    bonuses_router,
    admin_router,
    smart_learning_router,
    attendance_router,
    teacher_router,
    report_router,
)

# API routes
app.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
app.include_router(users_router, prefix="/api/users", tags=["Users"])
app.include_router(faculties_router, prefix="/api/faculties", tags=["Faculties"])
app.include_router(groups_router, prefix="/api/groups", tags=["Groups"])
app.include_router(students_router, prefix="/api/students", tags=["Students"])
app.include_router(teachers_router, prefix="/api/teachers", tags=["Teachers"])
app.include_router(subjects_router, prefix="/api/subjects", tags=["Subjects"])
app.include_router(topics_router, prefix="/api/topics", tags=["Topics"])
app.include_router(grades_router, prefix="/api/grades", tags=["Grades"])
app.include_router(notifications_router, prefix="/api/notifications", tags=["Notifications"])
app.include_router(schedule_router, prefix="/api/schedule", tags=["Schedule"])
app.include_router(ai_router, prefix="/api/ai", tags=["AI"])
app.include_router(next_level_router, prefix="/api/next-level", tags=["Next Level AI"])
app.include_router(quiz_router, prefix="/api/quiz", tags=["Quiz"])
app.include_router(chat_router, prefix="/api/chat", tags=["Chat"])
app.include_router(posts_router, prefix="/api/posts", tags=["Posts"])
app.include_router(courses_router, prefix="/api/courses", tags=["Courses"])
app.include_router(bonuses_router, prefix="/api/bonuses", tags=["Bonuses"])
app.include_router(admin_router, prefix="/api/admin", tags=["Admin"])
app.include_router(smart_learning_router, prefix="/api/smart", tags=["Smart Learning"])
app.include_router(attendance_router, prefix="/api/attendance", tags=["Attendance"])
app.include_router(teacher_router, prefix="/api/teacher", tags=["Teacher"])
app.include_router(report_router, prefix="/api/reports", tags=["Reports"])


# ═══════════════════════════════════════════
# AUDIT LOGGING MIDDLEWARE
# ═══════════════════════════════════════════
def _request_ip(request: StarletteRequest) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _request_user_id(request: StarletteRequest) -> str:
    token = request.headers.get("authorization", "").replace("Bearer ", "").strip()
    if not token:
        return "anon"
    try:
        payload = jwt.decode(token, options={"verify_signature": False})
        user_id = payload.get("sub") or payload.get("user_id")
        return str(user_id or "anon")
    except Exception:
        return "anon"


def _status_markup(status_code: int) -> tuple[str, str]:
    if status_code >= 500:
        return "error", f"<red><bold>{status_code}</bold></red>"
    if status_code >= 400:
        return "warning", f"<yellow><bold>{status_code}</bold></yellow>"
    if status_code >= 300:
        return "info", f"<cyan><bold>{status_code}</bold></cyan>"
    return "info", f"<green><bold>{status_code}</bold></green>"


class RequestLogMiddleware(BaseHTTPMiddleware):
    """Structured HTTP logs with user, path, status, and latency."""

    async def dispatch(self, request: StarletteRequest, call_next):
        started = time.perf_counter()
        user_id = _request_user_id(request)
        ip = _request_ip(request)

        try:
            response = await call_next(request)
        except HTTPException as exc:
            elapsed_ms = (time.perf_counter() - started) * 1000
            level, status = _status_markup(exc.status_code)
            log = getattr(logger.opt(colors=True), level)
            path = request.url.path
            if request.url.query:
                path = f"{path}?{request.url.query}"
            log(
                f"HTTP <bold>{request.method}</bold> {path} -> {status} "
                f"user=<magenta>{user_id}</magenta> ip={ip} {elapsed_ms:.1f}ms "
                f"detail=<yellow>{exc.detail}</yellow>"
            )
            raise
        except Exception as exc:
            elapsed_ms = (time.perf_counter() - started) * 1000
            logger.opt(colors=True, exception=True).error(
                f"HTTP <bold>{request.method}</bold> <red>{request.url.path}</red> -> "
                f"<red><bold>500</bold></red> user=<magenta>{user_id}</magenta> "
                f"ip={ip} <red>{elapsed_ms:.1f}ms</red> error={exc}"
            )
            raise

        elapsed_ms = (time.perf_counter() - started) * 1000
        level, status = _status_markup(response.status_code)
        log = getattr(logger.opt(colors=True), level)
        path = request.url.path
        if request.url.query:
            path = f"{path}?{request.url.query}"
        log(
            f"HTTP <bold>{request.method}</bold> {path} -> {status} "
            f"user=<magenta>{user_id}</magenta> ip={ip} {elapsed_ms:.1f}ms"
        )
        return response


class AuditMiddleware(BaseHTTPMiddleware):
    """Логирует все изменяющие запросы (POST/PUT/PATCH/DELETE) в AuditLog."""
    MUTATING = {"POST", "PUT", "PATCH", "DELETE"}
    SKIP_PATHS = {"/api/auth/login", "/api/health", "/api/config/public", "/api/ai/chat", "/api/smart/cognitive/event"}

    async def dispatch(self, request: StarletteRequest, call_next):
        if request.method not in self.MUTATING:
            return await call_next(request)
        path = request.url.path
        if any(path.startswith(s) for s in self.SKIP_PATHS):
            return await call_next(request)

        response: StarletteResponse = await call_next(request)

        # Write audit log in background if user is authenticated
        if response.status_code < 400:
            try:
                from database.connection import async_session_maker
                from models.admin_models import AuditLog
                token = request.headers.get("authorization", "").replace("Bearer ", "")
                if token:
                    payload = jwt.decode(token, options={"verify_signature": False})
                    user_id = payload.get("sub") or payload.get("user_id")
                    if user_id:
                        async with async_session_maker() as session:
                            log = AuditLog(
                                user_id=int(user_id),
                                action=f"{request.method} {path}",
                                target_type=path.split("/")[2] if len(path.split("/")) > 2 else "api",
                                details=f"Status {response.status_code}",
                                ip_address=_request_ip(request),
                            )
                            session.add(log)
                            await session.commit()
            except Exception:
                pass  # audit should never break the request

        return response

app.add_middleware(RequestLogMiddleware)
app.add_middleware(AuditMiddleware)


# Обработчик ошибок для отладки
from fastapi import Request
from fastapi.responses import JSONResponse


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    """Log handled API errors with their real detail for local debugging."""
    logger.opt(colors=True).warning(
        "HTTP error <bold>{}</bold> <yellow>{}</yellow> -> <yellow>{}</yellow> detail={}",
        request.method,
        request.url.path,
        exc.status_code,
        exc.detail,
    )
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Глобальный обработчик ошибок"""
    logger.error(f"Unhandled error: {exc}")
    logger.error(traceback.format_exc())
    if settings.DEBUG:
        content = {"detail": str(exc), "type": type(exc).__name__}
    else:
        content = {"detail": "Внутренняя ошибка сервера"}
    return JSONResponse(status_code=500, content=content)


@app.get("/api/health")
async def health_check():
    """Проверка работоспособности API"""
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION
    }


@app.get("/api/config/public")
async def public_config():
    """Публичная конфигурация для фронтенда"""
    return {
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "face_recognition_enabled": True,
        "supported_login_methods": ["iin", "email", "phone", "face", "google"],
        "supported_document_types": ["national_id", "passport", "drivers_license"]
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.DEBUG,
        workers=1 if settings.DEBUG else 4,
        log_level="info",
        access_log=False,
    )
