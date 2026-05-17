"""
Модели для бонусной системы и геймификации.
Включает: StudentBonus, Bonus, Achievement, Leaderboard
"""
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    String, Integer, Boolean, DateTime, Text, ForeignKey, 
    Float, Enum as SQLEnum, JSON, UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database.connection import Base
import enum


class BonusType(enum.Enum):
    """Тип бонуса"""
    CONFERENCE = "conference"        # Приглашение на конференцию
    OLYMPIAD = "olympiad"            # Олимпиада
    LANGUAGE_DISCOUNT = "language_discount"  # Скидка на языковые курсы
    COURSE_DISCOUNT = "course_discount"      # Скидка на курсы
    SCHOLARSHIP = "scholarship"      # Стипендия
    INTERNSHIP = "internship"        # Стажировка
    CERTIFICATE = "certificate"      # Сертификат
    BADGE = "badge"                  # Значок
    POINTS = "points"                # Очки
    OTHER = "other"


class BonusStatus(enum.Enum):
    """Статус бонуса"""
    AVAILABLE = "available"    # Доступен
    CLAIMED = "claimed"        # Получен
    USED = "used"              # Использован
    EXPIRED = "expired"        # Истек


class AchievementCategory(enum.Enum):
    """Категория достижения"""
    ACADEMIC = "academic"        # Академические
    ATTENDANCE = "attendance"    # Посещаемость
    ACTIVITY = "activity"        # Активность
    SOCIAL = "social"            # Социальные
    COURSE = "course"            # Курсы
    SPECIAL = "special"          # Специальные


class Bonus(Base):
    """Шаблон бонуса (что можно получить)"""
    __tablename__ = "bonuses"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    
    # Название бонуса
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Описание
    description: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Тип
    bonus_type: Mapped[BonusType] = mapped_column(SQLEnum(BonusType), nullable=False)
    
    # Требования для получения (GPA, очки и т.д.)
    requirements: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    # Формат: {"min_gpa": 3.5, "min_points": 1000, "min_courses_completed": 5}
    
    # Награда
    reward_value: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    # Например: "20% скидка", "500 очков", "Сертификат"
    
    # Количество очков за получение
    points: Mapped[int] = mapped_column(Integer, default=0)
    
    # Ограниченное количество (null = неограничено)
    max_claims: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    # Текущее количество выданных
    current_claims: Mapped[int] = mapped_column(Integer, default=0)
    
    # Изображение/Иконка
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Срок действия (дней с момента получения, null = бессрочно)
    validity_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    # Доступен для специальностей (null = для всех)
    available_for_specializations: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    student_bonuses: Mapped[List["StudentBonus"]] = relationship("StudentBonus", back_populates="bonus")


class StudentBonus(Base):
    """Бонусы студента"""
    __tablename__ = "student_bonuses"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False)
    bonus_id: Mapped[int] = mapped_column(Integer, ForeignKey("bonuses.id", ondelete="CASCADE"), nullable=False)
    
    # Статус
    status: Mapped[BonusStatus] = mapped_column(SQLEnum(BonusStatus), default=BonusStatus.AVAILABLE)
    
    # Дата получения
    claimed_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Дата использования
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Дата истечения
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Код бонуса (для скидок и т.д.)
    bonus_code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    
    # Дополнительные данные
    extra_data: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    student: Mapped["StudentProfile"] = relationship("StudentProfile", back_populates="bonuses")
    bonus: Mapped["Bonus"] = relationship("Bonus", back_populates="student_bonuses")


class Achievement(Base):
    """Достижение (для геймификации)"""
    __tablename__ = "achievements"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    
    # Название
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Описание
    description: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Категория
    category: Mapped[AchievementCategory] = mapped_column(SQLEnum(AchievementCategory), nullable=False)
    
    # Иконка/Значок
    icon_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Цвет значка (hex)
    badge_color: Mapped[str] = mapped_column(String(7), default="#4F46E5")
    
    # Условия получения
    requirements: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    # Формат: {"type": "gpa", "value": 3.8} или {"type": "attendance", "value": 95}
    
    # Очки за достижение
    points: Mapped[int] = mapped_column(Integer, default=50)
    
    # Редкость (common, rare, epic, legendary)
    rarity: Mapped[str] = mapped_column(String(20), default="common")
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    student_achievements: Mapped[List["StudentAchievement"]] = relationship("StudentAchievement", back_populates="achievement")


class StudentAchievement(Base):
    """Достижения студента"""
    __tablename__ = "student_achievements"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False)
    achievement_id: Mapped[int] = mapped_column(Integer, ForeignKey("achievements.id", ondelete="CASCADE"), nullable=False)
    
    # Дата получения
    earned_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Показывать в профиле
    is_displayed: Mapped[bool] = mapped_column(Boolean, default=True)
    
    __table_args__ = (
        UniqueConstraint('student_id', 'achievement_id', name='unique_student_achievement'),
    )
    
    # Связи
    achievement: Mapped["Achievement"] = relationship("Achievement", back_populates="student_achievements")


class StudentPoints(Base):
    """Очки студента (геймификация)"""
    __tablename__ = "student_points"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False, unique=True)
    
    # Общее количество очков
    total_points: Mapped[int] = mapped_column(Integer, default=0)
    
    # Потраченные очки
    spent_points: Mapped[int] = mapped_column(Integer, default=0)
    
    # Доступные очки
    available_points: Mapped[int] = mapped_column(Integer, default=0)
    
    # Уровень
    level: Mapped[int] = mapped_column(Integer, default=1)
    
    # Опыт до следующего уровня
    xp_to_next_level: Mapped[int] = mapped_column(Integer, default=100)
    
    # Текущий опыт
    current_xp: Mapped[int] = mapped_column(Integer, default=0)
    
    # Серия дней (streak)
    daily_streak: Mapped[int] = mapped_column(Integer, default=0)
    
    # Лучшая серия
    best_streak: Mapped[int] = mapped_column(Integer, default=0)
    
    # Последний вход
    last_activity_date: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class PointsTransaction(Base):
    """История транзакций очков"""
    __tablename__ = "points_transactions"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False)
    
    # Количество (положительное - получено, отрицательное - потрачено)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    
    # Причина
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Тип транзакции
    transaction_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # earn, spend, bonus, achievement, course, daily, etc.
    
    # Связанный объект (ID и тип)
    related_object_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    related_object_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


# Импорт для избежания циклических зависимостей
from models.education import StudentProfile
