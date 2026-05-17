"""
Модели для AI-анализа и индивидуального планирования обучения.
Включает: IndividualPlan, PlanStep, AIAnalysis, CourseProgress, ExternalCourse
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


class PlanStatus(enum.Enum):
    """Статус плана"""
    DRAFT = "draft"           # Черновик
    ACTIVE = "active"         # Активный
    PAUSED = "paused"         # Приостановлен
    COMPLETED = "completed"   # Завершен
    ARCHIVED = "archived"     # Архивирован


class StepStatus(enum.Enum):
    """Статус шага в плане"""
    NOT_STARTED = "not_started"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    SKIPPED = "skipped"


class AnalysisType(enum.Enum):
    """Тип AI анализа"""
    PERFORMANCE = "performance"      # Успеваемость
    ATTENDANCE = "attendance"        # Посещаемость
    STRENGTHS = "strengths"          # Сильные стороны
    WEAKNESSES = "weaknesses"        # Слабые стороны
    RECOMMENDATIONS = "recommendations"  # Рекомендации
    CAREER = "career"                # Карьерные перспективы
    FULL = "full"                    # Полный анализ


class CourseCategory(enum.Enum):
    """Категория внешнего курса"""
    PROGRAMMING = "programming"
    DATA_SCIENCE = "data_science"
    WEB_DEVELOPMENT = "web_development"
    MOBILE_DEVELOPMENT = "mobile_development"
    DEVOPS = "devops"
    CYBERSECURITY = "cybersecurity"
    MEDICINE = "medicine"
    ECONOMICS = "economics"
    FINANCE = "finance"
    MARKETING = "marketing"
    DESIGN = "design"
    LANGUAGES = "languages"
    SOFT_SKILLS = "soft_skills"
    OTHER = "other"


class CoursePlatform(enum.Enum):
    """Платформа курса"""
    YOUTUBE = "youtube"
    COURSERA = "coursera"
    UDEMY = "udemy"
    KHAN_ACADEMY = "khan_academy"
    STEPIK = "stepik"
    CODECADEMY = "codecademy"
    FREECODECAMP = "freecodecamp"
    EDX = "edx"
    SKILLBOX = "skillbox"
    GEEKBRAINS = "geekbrains"
    OTHER = "other"


class IndividualPlan(Base):
    """Индивидуальный план обучения для студента"""
    __tablename__ = "individual_plans"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False)
    
    # Название плана
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Описание/Цель плана
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Целевой предмет/область (может быть null для общего плана)
    target_subject_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("subjects.id"), nullable=True)
    
    # Целевой балл/GPA
    target_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    
    # Статус
    status: Mapped[PlanStatus] = mapped_column(SQLEnum(PlanStatus), default=PlanStatus.DRAFT)
    
    # Прогресс (0-100%)
    progress: Mapped[float] = mapped_column(Float, default=0.0)
    
    # Даты
    start_date: Mapped[date] = mapped_column(Date, nullable=True)
    end_date: Mapped[date] = mapped_column(Date, nullable=True)
    
    # AI-сгенерированный или созданный вручную
    is_ai_generated: Mapped[bool] = mapped_column(Boolean, default=True)
    
    # JSON с полным AI анализом (для хранения детальной информации)
    ai_analysis_data: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    student: Mapped["StudentProfile"] = relationship("StudentProfile", back_populates="individual_plans")
    steps: Mapped[List["PlanStep"]] = relationship("PlanStep", back_populates="plan", cascade="all, delete-orphan", order_by="PlanStep.order")


class PlanStep(Base):
    """Шаг индивидуального плана"""
    __tablename__ = "plan_steps"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    plan_id: Mapped[int] = mapped_column(Integer, ForeignKey("individual_plans.id", ondelete="CASCADE"), nullable=False)
    
    # Порядок выполнения
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    
    # Название шага
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Детальное описание
    description: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Тип действия
    action_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # study, practice, watch_video, read, complete_assignment, take_test, project, review
    
    # Ссылка на ресурс (если есть)
    resource_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Ожидаемая продолжительность (в минутах)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60)
    
    # Статус
    status: Mapped[StepStatus] = mapped_column(SQLEnum(StepStatus), default=StepStatus.NOT_STARTED)
    
    # Дедлайн
    deadline: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    
    # Дата завершения
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Заметки студента
    student_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Связь с внешним курсом (если этот шаг - прохождение курса)
    external_course_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("external_courses.id"), nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    plan: Mapped["IndividualPlan"] = relationship("IndividualPlan", back_populates="steps")
    external_course: Mapped[Optional["ExternalCourse"]] = relationship("ExternalCourse")


class AIAnalysis(Base):
    """История AI анализов студента"""
    __tablename__ = "ai_analyses"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False)
    
    # Тип анализа
    analysis_type: Mapped[AnalysisType] = mapped_column(SQLEnum(AnalysisType), nullable=False)
    
    # Результат анализа (JSON)
    result_data: Mapped[dict] = mapped_column(JSON, nullable=False)
    
    # Текстовое резюме
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Рекомендации
    recommendations: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Использованная модель AI
    ai_model: Mapped[str] = mapped_column(String(100), nullable=False)
    
    # Контекст запроса (какие данные были использованы)
    context_data: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class ExternalCourse(Base):
    """Внешние курсы (YouTube, Coursera, и т.д.)"""
    __tablename__ = "external_courses"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    
    # Название курса
    title: Mapped[str] = mapped_column(String(500), nullable=False)
    
    # Описание
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # URL
    url: Mapped[str] = mapped_column(String(1000), nullable=False)
    
    # Платформа
    platform: Mapped[CoursePlatform] = mapped_column(SQLEnum(CoursePlatform), nullable=False)
    
    # Категория
    category: Mapped[CourseCategory] = mapped_column(SQLEnum(CourseCategory), nullable=False)
    
    # Язык
    language: Mapped[str] = mapped_column(String(10), default="ru")  # ru, kz, en
    
    # Продолжительность (в часах)
    duration_hours: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    # Уровень
    level: Mapped[str] = mapped_column(String(50), default="beginner")  # beginner, intermediate, advanced
    
    # Рейтинг (0-5)
    rating: Mapped[float] = mapped_column(Float, default=0.0)
    
    # Количество оценок
    rating_count: Mapped[int] = mapped_column(Integer, default=0)
    
    # Бесплатный или платный
    is_free: Mapped[bool] = mapped_column(Boolean, default=True)
    
    # Превью изображение
    thumbnail_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Автор/Преподаватель курса
    instructor_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Добавлено преподавателем (кто добавил)
    added_by_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Рекомендуется для специальностей (JSON массив кодов специальностей)
    recommended_for_specializations: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    
    # Геймификация - очки за прохождение
    points_reward: Mapped[int] = mapped_column(Integer, default=100)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    progress_records: Mapped[List["CourseProgress"]] = relationship("CourseProgress", back_populates="course")


class CourseProgress(Base):
    """Прогресс студента по внешнему курсу"""
    __tablename__ = "course_progress"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False)
    course_id: Mapped[int] = mapped_column(Integer, ForeignKey("external_courses.id", ondelete="CASCADE"), nullable=False)
    
    # Прогресс (0-100%)
    progress: Mapped[float] = mapped_column(Float, default=0.0)
    
    # Статус
    status: Mapped[StepStatus] = mapped_column(SQLEnum(StepStatus), default=StepStatus.NOT_STARTED)
    
    # Время, потраченное на курс (в минутах)
    time_spent_minutes: Mapped[int] = mapped_column(Integer, default=0)
    
    # Заметки
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Оценка студента курсу
    student_rating: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)  # 1-5
    
    # Дата начала
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Дата завершения
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Получены ли очки за прохождение
    points_claimed: Mapped[bool] = mapped_column(Boolean, default=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    student: Mapped["StudentProfile"] = relationship("StudentProfile", back_populates="course_progress")
    course: Mapped["ExternalCourse"] = relationship("ExternalCourse", back_populates="progress_records")
    
    __table_args__ = (
        UniqueConstraint('student_id', 'course_id', name='unique_course_progress'),
    )


# Импорт для избежания циклических зависимостей
from models.education import StudentProfile
