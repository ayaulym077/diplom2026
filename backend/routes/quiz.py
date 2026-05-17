"""
Quiz / Gamification routes.
Хранит категории, вопросы и результаты попыток в SQLite.
"""
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import Integer, String, Boolean, DateTime, Text, ForeignKey, JSON
from pydantic import BaseModel, Field

from database.connection import Base, get_db
from models.user import User
from routes.deps import get_current_user

router = APIRouter()

# Max XP per quiz to prevent client-side manipulation
MAX_XP_REWARD = 100

# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class QuizCategory(Base):
    """Категория тестов (e.g. Математика, Программирование)."""
    __tablename__ = "quiz_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    icon: Mapped[str] = mapped_column(String(50), default="AcademicCapIcon")
    color: Mapped[str] = mapped_column(String(100), default="text-blue-600")
    bg_color: Mapped[str] = mapped_column(String(200), default="bg-blue-50")
    difficulty: Mapped[str] = mapped_column(String(20), default="Средне")
    xp_reward: Mapped[int] = mapped_column(Integer, default=50)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class QuizQuestion(Base):
    """Вопрос теста."""
    __tablename__ = "quiz_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    category_id: Mapped[str] = mapped_column(String(50), ForeignKey("quiz_categories.slug", ondelete="CASCADE"), nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    options: Mapped[list] = mapped_column(JSON, nullable=False)  # ["opt1","opt2","opt3","opt4"]
    correct: Mapped[int] = mapped_column(Integer, nullable=False)  # index in options
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    difficulty_tier: Mapped[str] = mapped_column(String(20), default="medium")  # easy/medium/hard
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class QuizAttempt(Base):
    """Попытка прохождения теста пользователем."""
    __tablename__ = "quiz_attempts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    category_id: Mapped[str] = mapped_column(String(50), nullable=False)
    category_name: Mapped[str] = mapped_column(String(100), nullable=False)
    score: Mapped[int] = mapped_column(Integer, default=0)
    total: Mapped[int] = mapped_column(Integer, default=0)
    xp_earned: Mapped[int] = mapped_column(Integer, default=0)
    completed_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------

class AttemptSubmit(BaseModel):
    category_id: str
    category_name: str
    score: int = Field(..., ge=0)
    total: int = Field(..., ge=1)
    xp_reward: int = Field(..., ge=0, le=MAX_XP_REWARD)


class AttemptOut(BaseModel):
    id: int
    category_id: str
    category_name: str
    score: int
    total: int
    xp_earned: int
    percentage: float
    completed_at: str


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _attempt_out(a: QuizAttempt) -> dict:
    return {
        "id": a.id,
        "category_id": a.category_id,
        "category_name": a.category_name,
        "score": a.score,
        "total": a.total,
        "xp_earned": a.xp_earned,
        "percentage": round(a.score / a.total * 100, 1) if a.total else 0,
        "completed_at": a.completed_at.isoformat(),
    }


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.post("/attempts", status_code=status.HTTP_201_CREATED)
async def submit_attempt(
    body: AttemptSubmit,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Сохранить результат прохождения теста и начислить XP."""
    # Cap XP server-side regardless of client value
    capped_xp = min(body.xp_reward, MAX_XP_REWARD)
    percentage = body.score / body.total if body.total else 0
    xp_earned = round(capped_xp * percentage)

    attempt = QuizAttempt(
        user_id=current_user.id,
        category_id=body.category_id,
        category_name=body.category_name,
        score=body.score,
        total=body.total,
        xp_earned=xp_earned,
    )
    db.add(attempt)
    await db.commit()
    await db.refresh(attempt)
    return _attempt_out(attempt)


@router.get("/attempts/my")
async def my_attempts(
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """История попыток текущего пользователя."""
    result = await db.execute(
        select(QuizAttempt)
        .where(QuizAttempt.user_id == current_user.id)
        .order_by(QuizAttempt.completed_at.desc())
        .limit(limit)
    )
    return [_attempt_out(a) for a in result.scalars().all()]


@router.get("/leaderboard")
async def leaderboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Топ пользователей по суммарному XP из тестов."""
    # Группируем по user_id, суммируем xp_earned
    result = await db.execute(
        select(QuizAttempt.user_id, func.sum(QuizAttempt.xp_earned).label("total_xp"))
        .group_by(QuizAttempt.user_id)
        .order_by(func.sum(QuizAttempt.xp_earned).desc())
        .limit(10)
    )
    rows = result.all()

    user_ids = [r[0] for r in rows]
    users_result = await db.execute(select(User).where(User.id.in_(user_ids)))
    users_map = {u.id: u for u in users_result.scalars().all()}

    leaderboard_data = []
    for rank, (uid, total_xp) in enumerate(rows, 1):
        u = users_map.get(uid)
        leaderboard_data.append({
            "rank": rank,
            "user_id": uid,
            "name": f"{u.first_name} {u.last_name}" if u else f"Пользователь #{uid}",
            "avatar_url": u.avatar_url if u else None,
            "total_xp": int(total_xp),
            "is_me": uid == current_user.id,
        })
    return leaderboard_data


@router.get("/stats/my")
async def my_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Общая статистика пользователя по тестам."""
    total_attempts = (await db.execute(
        select(func.count(QuizAttempt.id)).where(QuizAttempt.user_id == current_user.id)
    )).scalar_one()

    total_xp = (await db.execute(
        select(func.sum(QuizAttempt.xp_earned)).where(QuizAttempt.user_id == current_user.id)
    )).scalar_one() or 0

    perfect_count = (await db.execute(
        select(func.count(QuizAttempt.id)).where(
            and_(QuizAttempt.user_id == current_user.id,
                 QuizAttempt.score == QuizAttempt.total)
        )
    )).scalar_one()

    return {
        "total_attempts": total_attempts,
        "total_xp": int(total_xp),
        "perfect_scores": perfect_count,
        "user_id": current_user.id,
    }


# ---------------------------------------------------------------------------
# Quiz Categories & Questions — served from DB
# ---------------------------------------------------------------------------

@router.get("/categories")
async def get_categories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Все активные категории тестов с вопросами."""
    cats_r = await db.execute(
        select(QuizCategory).where(QuizCategory.is_active == True).order_by(QuizCategory.slug)
    )
    cats = cats_r.scalars().all()

    questions_r = await db.execute(
        select(QuizQuestion).where(QuizQuestion.is_active == True)
    )
    questions = questions_r.scalars().all()

    # Compute per-category best score for current user
    best_r = await db.execute(
        select(
            QuizAttempt.category_id,
            func.max(
                func.cast(QuizAttempt.score, Float) / func.cast(QuizAttempt.total, Float) * 100
            ).label("best_pct"),
        )
        .where(QuizAttempt.user_id == current_user.id)
        .group_by(QuizAttempt.category_id)
    )
    best_map = {r[0]: round(r[1] or 0, 1) for r in best_r.all()}

    q_by_cat: dict[str, list] = {}
    for q in questions:
        q_by_cat.setdefault(q.category_id, []).append({
            "id": q.id,
            "question": q.question,
            "options": q.options,
            "correct": q.correct,
            "explanation": q.explanation,
            "difficulty_tier": q.difficulty_tier,
        })

    return [
        {
            "id": c.slug,
            "name": c.name,
            "icon": c.icon,
            "color": c.color,
            "bgColor": c.bg_color,
            "difficulty": c.difficulty,
            "xpReward": c.xp_reward,
            "bestScore": best_map.get(c.slug),
            "questions": q_by_cat.get(c.slug, []),
        }
        for c in cats
    ]
