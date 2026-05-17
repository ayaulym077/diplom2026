"""
Pydantic схемы для AI функций.
"""
from datetime import datetime, date
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from models.ai_learning import PlanStatus, StepStatus, CourseCategory, CoursePlatform


# ============ AI АНАЛИЗ ============

class AIAnalysisRequest(BaseModel):
    """Запрос на AI анализ успеваемости"""
    include_attendance: bool = True
    include_recommendations: bool = True
    focus_subjects: Optional[List[int]] = None  # ID предметов для фокуса


class AIAnalysisResponse(BaseModel):
    """Ответ AI анализа"""
    overall_rating: str
    gpa_trend: str
    strengths: List[str]
    weaknesses: List[str]
    topic_analysis: List[Dict[str, Any]] = Field(default_factory=list)
    subject_analysis: List[Dict[str, Any]] = Field(default_factory=list)
    attendance_impact: str
    recommendations: List[str]
    motivational_message: str
    generated_at: datetime


class AIGroupAnalysisRequest(BaseModel):
    """Запрос на AI анализ группы (для кураторов)"""
    group_id: int


class AIGroupAnalysisResponse(BaseModel):
    """Ответ AI анализа группы"""
    group_statistics: Dict[str, Any]
    students_needing_help: List[Dict[str, Any]]
    top_performers: List[Dict[str, Any]]
    difficult_subjects: List[Dict[str, Any]]
    recommendations_for_curator: List[str]
    summary: str
    generated_at: datetime


# ============ ИНДИВИДУАЛЬНЫЙ ПЛАН ============

class PlanStepCreate(BaseModel):
    """Создание шага плана"""
    title: str
    description: str
    action_type: str
    duration_minutes: int = 60
    resource_url: Optional[str] = None
    deadline: Optional[date] = None
    external_course_id: Optional[int] = None


class PlanStepUpdate(BaseModel):
    """Обновление шага плана"""
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[StepStatus] = None
    student_notes: Optional[str] = None
    deadline: Optional[date] = None


class PlanStepResponse(BaseModel):
    """Ответ шага плана"""
    id: int
    order: int
    title: str
    description: str
    action_type: str
    resource_url: Optional[str] = None
    duration_minutes: int
    status: StepStatus
    deadline: Optional[date] = None
    completed_at: Optional[datetime] = None
    student_notes: Optional[str] = None
    external_course_id: Optional[int] = None
    
    class Config:
        from_attributes = True


class IndividualPlanCreate(BaseModel):
    """Создание индивидуального плана"""
    title: str
    description: Optional[str] = None
    target_subject_id: Optional[int] = None
    target_score: Optional[float] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class IndividualPlanUpdate(BaseModel):
    """Обновление плана"""
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[PlanStatus] = None
    target_score: Optional[float] = None
    end_date: Optional[date] = None


class IndividualPlanResponse(BaseModel):
    """Ответ плана"""
    id: int
    title: str
    description: Optional[str] = None
    target_subject_id: Optional[int] = None
    target_score: Optional[float] = None
    status: PlanStatus
    progress: float
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_ai_generated: bool
    steps: List[PlanStepResponse]
    created_at: datetime
    
    class Config:
        from_attributes = True


class GeneratePlanRequest(BaseModel):
    """Запрос на генерацию плана через AI"""
    student_id: Optional[int] = None
    goals: List[str] = Field(default_factory=list, description="Цели студента")
    focus_areas: List[str] = Field(default_factory=list, description="Области фокуса")
    target_subject_id: Optional[int] = None
    duration_weeks: int = Field(8, ge=1, le=52)


class GeneratePlanResponse(BaseModel):
    """Ответ генерации плана"""
    plan: IndividualPlanResponse
    ai_recommendations: List[str]


# ============ ВНЕШНИЕ КУРСЫ ============

class ExternalCourseBase(BaseModel):
    """Базовая схема внешнего курса"""
    title: str = Field(..., max_length=500)
    description: Optional[str] = None
    url: str = Field(..., max_length=1000)
    platform: CoursePlatform
    category: CourseCategory
    language: str = "ru"
    duration_hours: Optional[int] = None
    level: str = "beginner"
    is_free: bool = True


class ExternalCourseCreate(ExternalCourseBase):
    """Создание курса"""
    thumbnail_url: Optional[str] = None
    instructor_name: Optional[str] = None
    recommended_for_specializations: Optional[List[str]] = None
    points_reward: int = 100


class ExternalCourseUpdate(BaseModel):
    """Обновление курса"""
    title: Optional[str] = None
    description: Optional[str] = None
    url: Optional[str] = None
    duration_hours: Optional[int] = None
    level: Optional[str] = None
    is_free: Optional[bool] = None
    is_active: Optional[bool] = None
    points_reward: Optional[int] = None


class ExternalCourseResponse(ExternalCourseBase):
    """Ответ курса"""
    id: int
    thumbnail_url: Optional[str] = None
    instructor_name: Optional[str] = None
    rating: float
    rating_count: int
    points_reward: int
    is_active: bool
    added_by_id: Optional[int] = None
    created_at: datetime
    
    class Config:
        from_attributes = True


class CourseProgressUpdate(BaseModel):
    """Обновление прогресса курса"""
    progress: float = Field(..., ge=0, le=100)
    time_spent_minutes: Optional[int] = None
    notes: Optional[str] = None


class CourseProgressResponse(BaseModel):
    """Ответ прогресса курса"""
    id: int
    course_id: int
    progress: float
    status: StepStatus
    time_spent_minutes: int
    notes: Optional[str] = None
    student_rating: Optional[int] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    points_claimed: bool
    course: ExternalCourseResponse
    
    class Config:
        from_attributes = True


# ============ AI ЧАТ ============

class AIChatCreate(BaseModel):
    """Создание AI чата"""
    title: Optional[str] = "Новый чат"
    tool_type: str = "general"
    system_prompt: Optional[str] = None


class AIChatResponse(BaseModel):
    """Ответ AI чата"""
    id: int
    title: str
    tool_type: str
    message_count: int
    tokens_used: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class AIMessageRequest(BaseModel):
    """Запрос сообщения в AI чат"""
    content: str
    images: Optional[List[str]] = None  # Base64 images


class AIMessageResponse(BaseModel):
    """Ответ сообщения AI чата"""
    id: int
    role: str
    content: str
    attachments: Optional[List[str]] = None
    tokens: int
    created_at: datetime
    
    class Config:
        from_attributes = True


class AIChatDetailResponse(AIChatResponse):
    """Детальный ответ AI чата с сообщениями"""
    messages: List[AIMessageResponse]
    system_prompt: Optional[str] = None


# ============ AI ИНСТРУМЕНТЫ ============

class AIToolResponse(BaseModel):
    """Ответ AI инструмента"""
    id: int
    name: str
    description: str
    category: str
    icon: str
    supports_file_upload: bool
    supports_images: bool
    examples: Optional[List[Dict[str, str]]] = None
    
    class Config:
        from_attributes = True


class AIToolUseRequest(BaseModel):
    """Запрос использования AI инструмента"""
    prompt: str
    files: Optional[List[str]] = None  # Base64 files
    images: Optional[List[str]] = None  # Base64 images


class AIToolUseResponse(BaseModel):
    """Ответ использования AI инструмента"""
    response: str
    tokens_used: int
    processing_time_ms: int
