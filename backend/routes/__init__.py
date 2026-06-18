"""Routes package"""
from .auth import router as auth_router
from .ai import router as ai_router
from .next_level_ai import router as next_level_router
from .quiz import router as quiz_router
from .faculties import router as faculties_router
from .groups import router as groups_router
from .smart_learning import router as smart_learning_router
from .other_routes import (
    users_router,
    students_router,
    teachers_router,
    subjects_router,
    topics_router,
    grades_router,
    notifications_router,
    schedule_router,
    chat_router,
    posts_router,
    courses_router,
    bonuses_router,
    admin_router,
    attendance_router,
    teacher_router,
    report_router,
)

__all__ = [
    "auth_router",
    "ai_router",
    "next_level_router",
    "quiz_router",
    "faculties_router",
    "groups_router",
    "smart_learning_router",
    "users_router",
    "students_router",
    "teachers_router",
    "subjects_router",
    "topics_router",
    "grades_router",
    "notifications_router",
    "schedule_router",
    "chat_router",
    "posts_router",
    "courses_router",
    "bonuses_router",
    "admin_router",
    "attendance_router",
    "teacher_router",
    "report_router",
]
