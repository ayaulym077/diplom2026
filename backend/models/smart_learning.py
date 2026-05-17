"""
Модели для продвинутых AI-функций Smart Learning.
Включает: когнитивное состояние, граф знаний, кривая забывания,
система раннего предупреждения, peer matching, антипрокрастинация,
динамическая сложность, Telegram интеграция.
"""
from datetime import datetime, date
from typing import Optional, List
from sqlalchemy import (
    String, Integer, Boolean, DateTime, Date, Text, ForeignKey,
    Float, Enum as SQLEnum, JSON, UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database.connection import Base
import enum


# ============ КОГНИТИВНОЕ СОСТОЯНИЕ ============

class CognitiveState(enum.Enum):
    """Когнитивное состояние студента"""
    FOCUSED = "focused"
    TIRED = "tired"
    PROCRASTINATING = "procrastinating"
    DISTRACTED = "distracted"
    FLOW = "flow"
    UNKNOWN = "unknown"


class SessionEvent(Base):
    """Событие сессии студента для анализа когнитивного состояния"""
    __tablename__ = "session_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    event_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # click, pause, page_view, task_start, task_complete, task_abandon, scroll, idle

    page_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    event_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    # click_speed_ms, pause_duration_s, time_of_day, etc.

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class CognitiveSnapshot(Base):
    """Снимок когнитивного состояния"""
    __tablename__ = "cognitive_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    state: Mapped[CognitiveState] = mapped_column(SQLEnum(CognitiveState), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=0.0)

    # Метрики на основе которых определено состояние
    avg_click_speed_ms: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    avg_pause_duration_s: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    idle_ratio: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    task_completion_rate: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    session_duration_min: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    time_of_day_hour: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    recommendation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# ============ ГРАФ ЗНАНИЙ ============

class KnowledgeNode(Base):
    """Узел графа знаний (тема/топик)"""
    __tablename__ = "knowledge_nodes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    subject_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("subjects.id"), nullable=True)

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    difficulty_level: Mapped[int] = mapped_column(Integer, default=1)  # 1-10
    estimated_hours: Mapped[float] = mapped_column(Float, default=2.0)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    # Позиция на графе (для визуализации)
    x_pos: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    y_pos: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class KnowledgeEdge(Base):
    """Ребро графа знаний (зависимость между темами)"""
    __tablename__ = "knowledge_edges"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    from_node_id: Mapped[int] = mapped_column(Integer, ForeignKey("knowledge_nodes.id", ondelete="CASCADE"), nullable=False)
    to_node_id: Mapped[int] = mapped_column(Integer, ForeignKey("knowledge_nodes.id", ondelete="CASCADE"), nullable=False)

    edge_type: Mapped[str] = mapped_column(String(50), default="prerequisite")
    # prerequisite, related, recommended_after
    weight: Mapped[float] = mapped_column(Float, default=1.0)

    __table_args__ = (
        UniqueConstraint('from_node_id', 'to_node_id', name='unique_knowledge_edge'),
    )


class StudentTopicMastery(Base):
    """Уровень освоения темы студентом"""
    __tablename__ = "student_topic_mastery"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    node_id: Mapped[int] = mapped_column(Integer, ForeignKey("knowledge_nodes.id", ondelete="CASCADE"), nullable=False)

    mastery_level: Mapped[float] = mapped_column(Float, default=0.0)  # 0-100
    times_reviewed: Mapped[int] = mapped_column(Integer, default=0)
    last_reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    next_review_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)  # Кривая забывания

    # Статистика
    correct_answers: Mapped[int] = mapped_column(Integer, default=0)
    total_attempts: Mapped[int] = mapped_column(Integer, default=0)
    avg_response_time_s: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint('user_id', 'node_id', name='unique_student_topic'),
    )


# ============ КРИВАЯ ЗАБЫВАНИЯ (Ebbinghaus) ============

class SpacedRepetitionCard(Base):
    """Карточка для интервального повторения"""
    __tablename__ = "spaced_repetition_cards"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    node_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("knowledge_nodes.id"), nullable=True)

    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)

    # SM-2 алгоритм параметры
    easiness_factor: Mapped[float] = mapped_column(Float, default=2.5)
    interval_days: Mapped[int] = mapped_column(Integer, default=1)
    repetition_number: Mapped[int] = mapped_column(Integer, default=0)

    next_review_date: Mapped[date] = mapped_column(Date, nullable=False)
    last_review_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # Статистика
    total_reviews: Mapped[int] = mapped_column(Integer, default=0)
    correct_streak: Mapped[int] = mapped_column(Integer, default=0)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# ============ СИСТЕМА РАННЕГО ПРЕДУПРЕЖДЕНИЯ ============

class EarlyWarningAlert(Base):
    """Алерт раннего предупреждения"""
    __tablename__ = "early_warning_alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    alert_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # exam_failure_risk, attendance_drop, grade_decline, topic_gap, burnout_risk

    severity: Mapped[str] = mapped_column(String(20), nullable=False)
    # critical, high, medium, low

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    recommendation: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Данные для алерта
    risk_score: Mapped[float] = mapped_column(Float, default=0.0)  # 0-100
    alert_metadata: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    is_resolved: Mapped[bool] = mapped_column(Boolean, default=False)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# ============ PEER MATCHING ============

class StudentLearningProfile(Base):
    """Профиль обучения студента для peer matching"""
    __tablename__ = "student_learning_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)

    # Сильные и слабые стороны (JSON массивы topic_id: score)
    strength_topics: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    weakness_topics: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    # Предпочтения обучения
    preferred_study_time: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    # morning, afternoon, evening, night
    preferred_study_style: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    # visual, auditory, reading, kinesthetic

    avg_session_duration_min: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    study_regularity_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class PeerMatch(Base):
    """Матч между студентами для совместного обучения"""
    __tablename__ = "peer_matches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student1_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    student2_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    compatibility_score: Mapped[float] = mapped_column(Float, default=0.0)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    shared_weak_topics: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    complementary_topics: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    status: Mapped[str] = mapped_column(String(20), default="suggested")
    # suggested, accepted, rejected, completed

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# ============ АНТИПРОКРАСТИНАЦИЯ & ГЕЙМИФИКАЦИЯ ============

class StudentStreak(Base):
    """Серия ежедневных занятий"""
    __tablename__ = "student_streaks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)

    current_streak: Mapped[int] = mapped_column(Integer, default=0)
    longest_streak: Mapped[int] = mapped_column(Integer, default=0)
    last_activity_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    total_study_days: Mapped[int] = mapped_column(Integer, default=0)

    # Микрозадания
    micro_tasks_completed_today: Mapped[int] = mapped_column(Integer, default=0)
    total_micro_tasks: Mapped[int] = mapped_column(Integer, default=0)

    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class MicroTask(Base):
    """Микрозадание (10-15 минут)"""
    __tablename__ = "micro_tasks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    node_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("knowledge_nodes.id"), nullable=True)

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    task_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # quiz, flashcard, summary, practice, video, read

    difficulty: Mapped[int] = mapped_column(Integer, default=5)  # 1-10
    estimated_minutes: Mapped[int] = mapped_column(Integer, default=10)
    points_reward: Mapped[int] = mapped_column(Integer, default=10)

    is_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# ============ ДИНАМИЧЕСКАЯ СЛОЖНОСТЬ ============

class DifficultyProfile(Base):
    """Профиль сложности для студента"""
    __tablename__ = "difficulty_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)

    current_difficulty: Mapped[float] = mapped_column(Float, default=5.0)  # 1-10
    target_success_rate: Mapped[float] = mapped_column(Float, default=0.75)  # 75%
    recent_success_rate: Mapped[float] = mapped_column(Float, default=0.0)

    # История последних N заданий
    recent_results: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    # [{"difficulty": 5, "correct": true, "time_s": 30}, ...]

    # Зона комфорта
    comfort_zone_min: Mapped[float] = mapped_column(Float, default=3.0)
    comfort_zone_max: Mapped[float] = mapped_column(Float, default=7.0)

    tasks_completed: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# ============ TELEGRAM ИНТЕГРАЦИЯ ============

class TelegramBinding(Base):
    """Связь пользователя с Telegram"""
    __tablename__ = "telegram_bindings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)

    telegram_chat_id: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    telegram_username: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    # Настройки уведомлений
    notify_daily_plan: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_reminders: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_alerts: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_micro_tasks: Mapped[bool] = mapped_column(Boolean, default=True)

    preferred_time: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)  # "09:00"
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# ============ WHAT-IF СИМУЛЯТОР (хранение истории) ============

class WhatIfSimulation(Base):
    """История What-If симуляций"""
    __tablename__ = "whatif_simulations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    # Входные параметры
    hours_per_day: Mapped[float] = mapped_column(Float, nullable=False)
    days_until_exam: Mapped[int] = mapped_column(Integer, nullable=False)
    focus_topics: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    # Результаты симуляции
    projected_grade: Mapped[float] = mapped_column(Float, nullable=False)
    topics_coverable: Mapped[int] = mapped_column(Integer, default=0)
    risk_zones: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    weekly_plan: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    confidence_level: Mapped[float] = mapped_column(Float, default=0.0)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
