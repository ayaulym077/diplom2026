"""
Pydantic схемы для Smart Learning модулей.
"""
from datetime import datetime, date
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


# ============ COGNITIVE STATE ============

class SessionEventCreate(BaseModel):
    event_type: str = Field(..., description="click, pause, page_view, task_start, task_complete, task_abandon, idle")
    page_url: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class CognitiveStateResponse(BaseModel):
    state: str
    confidence: float
    recommendation: str
    metrics: Dict[str, Any]


# ============ KNOWLEDGE GRAPH ============

class KnowledgeGraphResponse(BaseModel):
    nodes: List[Dict[str, Any]]
    edges: List[Dict[str, Any]]


class PrerequisiteCheckResponse(BaseModel):
    ready: bool
    missing: List[Dict[str, Any]]
    message: str


class TopicMasteryUpdate(BaseModel):
    node_id: int
    mastery_level: float = Field(ge=0, le=100)
    correct: bool = True


# ============ SPACED REPETITION ============

class CardReviewRequest(BaseModel):
    quality: int = Field(..., ge=0, le=5, description="0=провал, 5=идеально")


class CardCreateRequest(BaseModel):
    question: str
    answer: str
    node_id: Optional[int] = None


class CardResponse(BaseModel):
    id: int
    question: str
    answer: str
    interval_days: int
    repetition_number: int
    streak: int
    total_reviews: int
    node_id: Optional[int] = None


class ReviewResultResponse(BaseModel):
    next_review: str
    interval_days: int
    easiness_factor: float
    streak: int
    message: str


class RepetitionStatsResponse(BaseModel):
    total_cards: int
    due_today: int
    due_this_week: int
    mastered: int
    avg_easiness: float
    retention_rate: float


# ============ EARLY WARNING ============

class RiskAnalysisResponse(BaseModel):
    overall_risk: float
    risk_level: str
    alerts: List[Dict[str, Any]]
    total_alerts: int
    analyzed_at: str


class AlertResponse(BaseModel):
    id: int
    type: str
    severity: str
    title: str
    description: str
    recommendation: Optional[str] = None
    risk_score: float
    is_read: bool
    created_at: str


# ============ EXPLAINABLE RECOMMENDATIONS ============

class ExplainableRecommendation(BaseModel):
    topic: str
    topic_id: Optional[int] = None
    current_mastery: Optional[float] = None
    priority: str
    why: str
    why_now: str
    if_skipped: str
    action: str
    estimated_time_min: int


# ============ WHAT-IF SIMULATOR ============

class WhatIfRequest(BaseModel):
    hours_per_day: float = Field(..., ge=0.5, le=16)
    days_until_exam: int = Field(..., ge=1, le=365)
    focus_topics: Optional[List[int]] = None


class WhatIfResponse(BaseModel):
    projected_grade: float
    current_average: float
    topics_coverable: int
    total_topics: int
    total_study_hours: float
    risk_zones: List[Dict[str, Any]]
    weekly_plan: List[Dict[str, Any]]
    confidence_level: float
    message: str


# ============ PEER MATCHING ============

class PeerMatchResponse(BaseModel):
    user_id: int
    name: str
    avatar_url: Optional[str] = None
    compatibility_score: float
    complementary_topics: List[Dict[str, Any]]
    shared_weak_topics: List[int]
    reason: str


# ============ ANTI-PROCRASTINATION ============

class StreakResponse(BaseModel):
    current_streak: int
    longest_streak: int
    total_study_days: int
    micro_tasks_today: int
    total_micro_tasks: int
    streak_message: str
    next_milestone: Dict[str, Any]


class MicroTaskResponse(BaseModel):
    id: int
    title: str
    description: str
    type: str
    difficulty: int
    minutes: int
    points: int
    completed: bool


class TaskCompleteResponse(BaseModel):
    completed: bool
    points_earned: int
    message: str


# ============ DYNAMIC DIFFICULTY ============

class DifficultyProfileResponse(BaseModel):
    current_difficulty: float
    target_success_rate: float
    recent_success_rate: float
    comfort_zone: Dict[str, float]
    tasks_completed: int
    status: str


class DifficultyResultRequest(BaseModel):
    difficulty: float = Field(..., ge=1, le=10)
    correct: bool
    time_seconds: float = 0


class DifficultyResultResponse(BaseModel):
    new_difficulty: float
    success_rate: float
    adjustment: str
    message: str


# ============ TELEGRAM ============

class TelegramBindRequest(BaseModel):
    telegram_chat_id: str
    telegram_username: Optional[str] = None


class TelegramSettingsUpdate(BaseModel):
    notify_daily_plan: Optional[bool] = None
    notify_reminders: Optional[bool] = None
    notify_alerts: Optional[bool] = None
    notify_micro_tasks: Optional[bool] = None
    preferred_time: Optional[str] = None
    is_active: Optional[bool] = None


class TelegramBindingResponse(BaseModel):
    chat_id: Optional[str] = None
    username: Optional[str] = None
    notify_daily_plan: bool = True
    notify_reminders: bool = True
    notify_alerts: bool = True
    notify_micro_tasks: bool = True
    preferred_time: Optional[str] = None
    is_active: bool = True
