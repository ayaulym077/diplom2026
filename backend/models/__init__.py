"""
Модели базы данных EduAI Platform
"""
from database.connection import Base

# Импорт всех моделей для регистрации в SQLAlchemy
from models.user import (
    User, 
    UserRole,
    FaceEncoding, 
    VerificationDocument, 
    UserSession, 
    Notification,
    VerificationStatus,
    LoginMethod,
    DocumentType
)

from models.education import (
    Faculty,
    Department,
    Specialization,
    SubSpecialization,
    Group,
    StudentProfile,
    TeacherProfile,
    Subject,
    Grade,
    Schedule,
    Attendance,
    CourseYear,
    SemesterType,
    GradeType,
    AttendanceStatus,
    DayOfWeek
)

from models.ai_learning import (
    IndividualPlan,
    PlanStep,
    AIAnalysis,
    ExternalCourse,
    CourseProgress,
    PlanStatus,
    StepStatus,
    AnalysisType,
    CourseCategory,
    CoursePlatform
)

from models.bonuses import (
    Bonus,
    StudentBonus,
    Achievement,
    StudentAchievement,
    StudentPoints,
    PointsTransaction,
    BonusType,
    BonusStatus,
    AchievementCategory
)

from models.communication import (
    Chat,
    ChatMember,
    Message,
    MessageReaction,
    AIChat,
    AIMessage,
    Post,
    Comment,
    PostLike,
    ChatType,
    MessageType,
    PostType
)

from models.specialization_tools import (
    SpecializationAITool,
    ToolUsageHistory,
    ToolCategory,
    DEFAULT_IT_TOOLS,
    DEFAULT_MEDICAL_TOOLS,
    DEFAULT_ECONOMICS_TOOLS
)

from models.smart_learning import (
    SessionEvent,
    BehaviorEvent,
    RiskSnapshot,
    BossBattleSession,
    DebateSession,
    PanicSession,
    IndependentWorkAssignment,
    IndependentWork,
    CognitiveSnapshot,
    CognitiveState,
    KnowledgeNode,
    KnowledgeEdge,
    StudentTopicMastery,
    SpacedRepetitionCard,
    EarlyWarningAlert,
    StudentLearningProfile,
    PeerMatch,
    StudentStreak,
    MicroTask,
    DifficultyProfile,
    TelegramBinding,
    WhatIfSimulation,
)

from models.admin_models import (
    UserReport,
    ReportCategory,
    ReportStatus,
    ReportPriority,
    SecurityEvent,
    SecurityEventType,
    SecuritySeverity,
    AIAnomaly,
    AIAnomalyType,
    TokenUsageLog,
    PlatformSetting,
    AuditLog,
)

__all__ = [
    # Base
    "Base",
    
    # User models
    "User",
    "UserRole",
    "FaceEncoding",
    "VerificationDocument",
    "UserSession",
    "Notification",
    "VerificationStatus",
    "LoginMethod",
    "DocumentType",
    
    # Education models
    "Faculty",
    "Department",
    "Specialization",
    "SubSpecialization",
    "Group",
    "StudentProfile",
    "TeacherProfile",
    "Subject",
    "Grade",
    "Schedule",
    "Attendance",
    "CourseYear",
    "SemesterType",
    "GradeType",
    "AttendanceStatus",
    "DayOfWeek",
    
    # AI Learning models
    "IndividualPlan",
    "PlanStep",
    "AIAnalysis",
    "ExternalCourse",
    "CourseProgress",
    "PlanStatus",
    "StepStatus",
    "AnalysisType",
    "CourseCategory",
    "CoursePlatform",
    
    # Bonus models
    "Bonus",
    "StudentBonus",
    "Achievement",
    "StudentAchievement",
    "StudentPoints",
    "PointsTransaction",
    "BonusType",
    "BonusStatus",
    "AchievementCategory",
    
    # Communication models
    "Chat",
    "ChatMember",
    "Message",
    "MessageReaction",
    "AIChat",
    "AIMessage",
    "Post",
    "Comment",
    "PostLike",
    "ChatType",
    "MessageType",
    "PostType",
    
    # Specialization tools
    "SpecializationAITool",
    "ToolUsageHistory",
    "ToolCategory",
    "DEFAULT_IT_TOOLS",
    "DEFAULT_MEDICAL_TOOLS",
    "DEFAULT_ECONOMICS_TOOLS",

    # Next-level AI models
    "BehaviorEvent",
    "RiskSnapshot",
    "BossBattleSession",
    "DebateSession",
    "PanicSession",
    "IndependentWorkAssignment",
    "IndependentWork",
]
