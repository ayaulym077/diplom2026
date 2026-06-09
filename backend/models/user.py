"""
Модели пользователей и ролей.
Включает: User, Role, Permission, UserRole, UserSession, VerificationDocument, FaceEncoding
"""
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    String, Integer, Boolean, DateTime, Text, ForeignKey, 
    LargeBinary, Float, Enum as SQLEnum, JSON, UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database.connection import Base
import enum


class UserRole(enum.Enum):
    """Роли пользователей в системе"""
    SUPER_ADMIN = "super_admin"           # Суперадмин - полный доступ
    ADMIN = "admin"                        # Админ платформы
    IT_SPECIALIST = "it_specialist"        # IT специалист
    MEDIA_SPECIALIST = "media_specialist"  # Медиа специалист
    DEAN = "dean"                          # Декан факультета
    DEPARTMENT_HEAD = "department_head"    # Заведующий кафедрой
    CURATOR = "curator"                    # Куратор группы
    TEACHER = "teacher"                    # Преподаватель
    STUDENT = "student"                    # Студент


class VerificationStatus(enum.Enum):
    """Статус верификации пользователя"""
    UNVERIFIED = "unverified"
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"


class LoginMethod(enum.Enum):
    """Способы входа"""
    IIN_PASSWORD = "iin_password"
    FACE_RECOGNITION = "face_recognition"
    EMAIL = "email"
    PHONE = "phone"
    GOOGLE = "google"


class DocumentType(enum.Enum):
    """Типы документов для верификации"""
    NATIONAL_ID = "national_id"           # Удостоверение личности
    PASSPORT = "passport"                  # Загранпаспорт
    DRIVERS_LICENSE = "drivers_license"   # Водительское удостоверение


class User(Base):
    """Основная модель пользователя"""
    __tablename__ = "users"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    
    # Основные данные
    iin: Mapped[Optional[str]] = mapped_column(String(12), unique=True, nullable=True, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), unique=True, nullable=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Персональные данные
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    middle_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    nickname: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, unique=True)
    
    # Дата рождения
    birth_date: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Фото профиля и шапка
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    banner_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Роль
    role: Mapped[UserRole] = mapped_column(SQLEnum(UserRole), default=UserRole.STUDENT)
    
    # Верификация
    verification_status: Mapped[VerificationStatus] = mapped_column(
        SQLEnum(VerificationStatus), default=VerificationStatus.UNVERIFIED
    )
    
    # Метод последнего входа
    last_login_method: Mapped[Optional[LoginMethod]] = mapped_column(SQLEnum(LoginMethod), nullable=True)
    
    # Соц. сети
    social_links: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True, default=dict)
    # Формат: {"instagram": "url", "github": "url", "youtube": "url", "linkedin": "url", ...}
    
    # Дополнительная информация
    preferred_language: Mapped[str] = mapped_column(String(10), nullable=False, default="ru")
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Активность
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_online: Mapped[bool] = mapped_column(Boolean, default=False)
    last_seen: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Временные метки
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    face_encodings: Mapped[List["FaceEncoding"]] = relationship("FaceEncoding", back_populates="user", cascade="all, delete-orphan")
    verification_documents: Mapped[List["VerificationDocument"]] = relationship("VerificationDocument", back_populates="user", cascade="all, delete-orphan", foreign_keys="[VerificationDocument.user_id]")
    sessions: Mapped[List["UserSession"]] = relationship("UserSession", back_populates="user", cascade="all, delete-orphan")
    
    # Для студентов
    student_profile: Mapped[Optional["StudentProfile"]] = relationship("StudentProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    
    # Для преподавателей
    teacher_profile: Mapped[Optional["TeacherProfile"]] = relationship("TeacherProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    
    # Уведомления
    notifications: Mapped[List["Notification"]] = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    
    # Чаты
    chat_memberships: Mapped[List["ChatMember"]] = relationship("ChatMember", back_populates="user", cascade="all, delete-orphan")
    messages: Mapped[List["Message"]] = relationship("Message", back_populates="sender", cascade="all, delete-orphan")
    
    # AI Взаимодействия
    ai_chats: Mapped[List["AIChat"]] = relationship("AIChat", back_populates="user", cascade="all, delete-orphan")
    
    def __repr__(self):
        return f"<User(id={self.id}, iin={self.iin}, role={self.role})>"
    
    @property
    def full_name(self) -> str:
        """Полное имя пользователя"""
        parts = [self.last_name, self.first_name]
        if self.middle_name:
            parts.append(self.middle_name)
        return " ".join(parts)


class FaceEncoding(Base):
    """Хранение face encoding для распознавания лица"""
    __tablename__ = "face_encodings"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Face encoding как бинарные данные (numpy array сериализованный)
    encoding: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    
    # Фото с которого взят encoding
    source_image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Активен ли этот encoding
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    user: Mapped["User"] = relationship("User", back_populates="face_encodings")


class VerificationDocument(Base):
    """Документы для верификации пользователя"""
    __tablename__ = "verification_documents"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Тип документа
    document_type: Mapped[DocumentType] = mapped_column(SQLEnum(DocumentType), nullable=False)
    
    # URL файла документа
    document_url: Mapped[str] = mapped_column(String(500), nullable=False)
    
    # Статус проверки
    status: Mapped[VerificationStatus] = mapped_column(SQLEnum(VerificationStatus), default=VerificationStatus.PENDING)
    
    # Комментарий от проверяющего
    reviewer_comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Кто проверил
    reviewed_by: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Временные метки
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    user: Mapped["User"] = relationship("User", back_populates="verification_documents", foreign_keys=[user_id])


class UserSession(Base):
    """Сессии пользователя"""
    __tablename__ = "user_sessions"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Токен сессии
    refresh_token_hash: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    
    # Информация об устройстве
    device_info: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(45), nullable=True)
    
    # Метод входа
    login_method: Mapped[LoginMethod] = mapped_column(SQLEnum(LoginMethod), nullable=False)
    
    # Срок действия
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    
    # Активность
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    last_used_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    user: Mapped["User"] = relationship("User", back_populates="sessions")


class Notification(Base):
    """Уведомления пользователей"""
    __tablename__ = "notifications"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Заголовок и текст
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Тип уведомления
    notification_type: Mapped[str] = mapped_column(String(50), nullable=False, default="info")
    # info, success, warning, error, achievement, bonus, schedule, grade, etc.
    
    # Ссылка на связанный объект
    related_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    # Прочитано ли
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    read_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    # Связи
    user: Mapped["User"] = relationship("User", back_populates="notifications")


# Импорт для избежания циклических зависимостей
from models.education import StudentProfile, TeacherProfile
from models.communication import ChatMember, Message, AIChat
