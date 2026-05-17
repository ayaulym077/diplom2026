"""
Модели для административных функций: репорты, безопасность, аудит.
"""
from datetime import datetime
from typing import Optional
from sqlalchemy import (
    String, Integer, Boolean, DateTime, Text, ForeignKey,
    Enum as SQLEnum, JSON, Float
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database.connection import Base
import enum


# ── Report (Bug / Feedback / Complaint) ───────────────────────

class ReportCategory(enum.Enum):
    BUG = "bug"
    UI_ISSUE = "ui_issue"
    PERFORMANCE = "performance"
    SECURITY = "security"
    FEATURE_REQUEST = "feature_request"
    DATA_ERROR = "data_error"
    AI_ERROR = "ai_error"
    GRADE_DISPUTE = "grade_dispute"
    OTHER = "other"


class ReportStatus(enum.Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    CLOSED = "closed"
    WONT_FIX = "wont_fix"


class ReportPriority(enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class UserReport(Base):
    __tablename__ = "user_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    category: Mapped[ReportCategory] = mapped_column(SQLEnum(ReportCategory), default=ReportCategory.BUG)
    priority: Mapped[ReportPriority] = mapped_column(SQLEnum(ReportPriority), default=ReportPriority.MEDIUM)
    status: Mapped[ReportStatus] = mapped_column(SQLEnum(ReportStatus), default=ReportStatus.OPEN)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    page_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    screenshot_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    admin_response: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    resolved_by_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])
    resolver = relationship("User", foreign_keys=[resolved_by_id])


# ── Security / Suspicious Activity Log ────────────────────────

class SecurityEventType(enum.Enum):
    LOGIN_FAILED = "login_failed"
    LOGIN_SUCCESS = "login_success"
    BRUTE_FORCE = "brute_force"
    TOKEN_ABUSE = "token_abuse"
    UNAUTHORIZED_ACCESS = "unauthorized_access"
    ROLE_ESCALATION = "role_escalation"
    SUSPICIOUS_API = "suspicious_api"
    ACCOUNT_LOCKED = "account_locked"
    PASSWORD_RESET = "password_reset"
    DATA_EXPORT = "data_export"


class SecuritySeverity(enum.Enum):
    INFO = "info"
    WARNING = "warning"
    HIGH = "high"
    CRITICAL = "critical"


class SecurityEvent(Base):
    __tablename__ = "security_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    event_type: Mapped[SecurityEventType] = mapped_column(SQLEnum(SecurityEventType), nullable=False)
    severity: Mapped[SecuritySeverity] = mapped_column(SQLEnum(SecuritySeverity), default=SecuritySeverity.INFO)
    ip_address: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    user_agent: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    is_resolved: Mapped[bool] = mapped_column(Boolean, default=False)
    resolved_by_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])


# ── AI Anomaly Alert ──────────────────────────────────────────

class AIAnomalyType(enum.Enum):
    GRADE_ANOMALY = "grade_anomaly"
    ATTENDANCE_ANOMALY = "attendance_anomaly"
    TOKEN_SPIKE = "token_spike"
    LOGIN_PATTERN = "login_pattern"
    UNUSUAL_ACTIVITY = "unusual_activity"
    BULK_OPERATION = "bulk_operation"


class AIAnomaly(Base):
    __tablename__ = "ai_anomalies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    anomaly_type: Mapped[AIAnomalyType] = mapped_column(SQLEnum(AIAnomalyType), nullable=False)
    severity: Mapped[SecuritySeverity] = mapped_column(SQLEnum(SecuritySeverity), default=SecuritySeverity.WARNING)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    related_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    confidence: Mapped[float] = mapped_column(Float, default=0.5)
    metadata_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    is_reviewed: Mapped[bool] = mapped_column(Boolean, default=False)
    reviewed_by_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    related_user = relationship("User", foreign_keys=[related_user_id])


# ── Token Usage Log — track AI token consumption per user ──────

class TokenUsageLog(Base):
    """Лог использования AI токенов каждым пользователем"""
    __tablename__ = "token_usage_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    tokens_used: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    model: Mapped[str] = mapped_column(String(200), nullable=False)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    endpoint: Mapped[str] = mapped_column(String(100), nullable=False, default="chat")
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])


# ── Platform Settings — stored in DB for admin runtime config ──

class PlatformSetting(Base):
    """Настройки платформы, хранимые в БД"""
    __tablename__ = "platform_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    updated_by_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# ── Audit Log — admin action logging ──

class AuditLog(Base):
    """Лог административных действий"""
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    target_type: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    target_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])
