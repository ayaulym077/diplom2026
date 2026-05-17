"""
Pydantic схемы для образовательных сущностей.
Факультеты, кафедры, специальности, группы, предметы.
"""
from datetime import datetime, date, time
from typing import Optional, List
from pydantic import BaseModel, Field
from models.education import CourseYear, SemesterType, GradeType, AttendanceStatus, DayOfWeek


# ============ ФАКУЛЬТЕТЫ ============

class FacultyBase(BaseModel):
    """Базовая схема факультета"""
    name: str = Field(..., min_length=2, max_length=255)
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: str = Field(..., min_length=2, max_length=20)
    description: Optional[str] = None


class FacultyCreate(FacultyBase):
    """Создание факультета"""
    dean_id: Optional[int] = None


class FacultyUpdate(BaseModel):
    """Обновление факультета"""
    name: Optional[str] = None
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    dean_id: Optional[int] = None
    is_active: Optional[bool] = None


class FacultyResponse(FacultyBase):
    """Ответ факультета"""
    id: int
    dean_id: Optional[int] = None
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


# ============ КАФЕДРЫ ============

class DepartmentBase(BaseModel):
    """Базовая схема кафедры"""
    name: str = Field(..., min_length=2, max_length=255)
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: str = Field(..., min_length=2, max_length=20)
    description: Optional[str] = None


class DepartmentCreate(DepartmentBase):
    """Создание кафедры"""
    faculty_id: int
    head_id: Optional[int] = None


class DepartmentUpdate(BaseModel):
    """Обновление кафедры"""
    name: Optional[str] = None
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    head_id: Optional[int] = None
    is_active: Optional[bool] = None


class DepartmentResponse(DepartmentBase):
    """Ответ кафедры"""
    id: int
    faculty_id: int
    head_id: Optional[int] = None
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


# ============ СПЕЦИАЛЬНОСТИ ============

class SpecializationBase(BaseModel):
    """Базовая схема специальности"""
    name: str = Field(..., min_length=2, max_length=255)
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: str = Field(..., min_length=2, max_length=50)
    category: str = Field(..., description="Категория: IT, Медицина, Экономика и т.д.")
    description: Optional[str] = None
    duration_years: int = 4


class SpecializationCreate(SpecializationBase):
    """Создание специальности"""
    faculty_id: int


class SpecializationUpdate(BaseModel):
    """Обновление специальности"""
    name: Optional[str] = None
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    duration_years: Optional[int] = None
    is_active: Optional[bool] = None


class SpecializationResponse(SpecializationBase):
    """Ответ специальности"""
    id: int
    faculty_id: int
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


# ============ ПОДСПЕЦИАЛЬНОСТИ ============

class SubSpecializationBase(BaseModel):
    """Базовая схема подспециальности"""
    name: str = Field(..., min_length=2, max_length=255)
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: str = Field(..., min_length=2, max_length=50)
    description: Optional[str] = None


class SubSpecializationCreate(SubSpecializationBase):
    """Создание подспециальности"""
    specialization_id: int


class SubSpecializationResponse(SubSpecializationBase):
    """Ответ подспециальности"""
    id: int
    specialization_id: int
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


# ============ ГРУППЫ ============

class GroupBase(BaseModel):
    """Базовая схема группы"""
    name: str = Field(..., min_length=2, max_length=50, description="Шифр группы, например ИТ-21-1")
    course_year: CourseYear
    enrollment_year: int
    max_students: int = 30


class GroupCreate(GroupBase):
    """Создание группы"""
    specialization_id: int
    subspecialization_id: Optional[int] = None
    curator_id: Optional[int] = None


class GroupUpdate(BaseModel):
    """Обновление группы"""
    name: Optional[str] = None
    course_year: Optional[CourseYear] = None
    curator_id: Optional[int] = None
    max_students: Optional[int] = None
    is_active: Optional[bool] = None


class GroupResponse(GroupBase):
    """Ответ группы"""
    id: int
    specialization_id: int
    subspecialization_id: Optional[int] = None
    curator_id: Optional[int] = None
    is_active: bool
    created_at: datetime
    students_count: Optional[int] = None
    
    class Config:
        from_attributes = True


class GroupListResponse(BaseModel):
    """Список групп"""
    items: List[GroupResponse]
    total: int
    page: int
    size: int


# ============ ПРЕДМЕТЫ ============

class SubjectBase(BaseModel):
    """Базовая схема предмета"""
    name: str = Field(..., min_length=2, max_length=255)
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: str = Field(..., min_length=2, max_length=50)
    description: Optional[str] = None
    credits: int = 3
    is_elective: bool = False


class SubjectCreate(SubjectBase):
    """Создание предмета"""
    semester: Optional[SemesterType] = None
    course_year: Optional[CourseYear] = None


class SubjectUpdate(BaseModel):
    """Обновление предмета"""
    name: Optional[str] = None
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    credits: Optional[int] = None
    is_elective: Optional[bool] = None
    syllabus_url: Optional[str] = None
    is_active: Optional[bool] = None


class SubjectResponse(SubjectBase):
    """Ответ предмета"""
    id: int
    semester: Optional[SemesterType] = None
    course_year: Optional[CourseYear] = None
    syllabus_url: Optional[str] = None
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


# ============ ОЦЕНКИ ============

class GradeBase(BaseModel):
    """Базовая схема оценки"""
    grade_type: GradeType
    score: float = Field(..., ge=0, le=100)
    max_score: float = 100
    weight: float = 1.0
    comment: Optional[str] = None


class GradeCreate(GradeBase):
    """Создание оценки"""
    student_id: int
    subject_id: int
    academic_year: str
    semester: SemesterType


class GradeUpdate(BaseModel):
    """Обновление оценки"""
    score: Optional[float] = None
    comment: Optional[str] = None


class GradeResponse(GradeBase):
    """Ответ оценки"""
    id: int
    student_id: int
    subject_id: int
    teacher_id: int
    academic_year: str
    semester: SemesterType
    graded_at: datetime
    
    class Config:
        from_attributes = True


class GradeListResponse(BaseModel):
    """Список оценок"""
    items: List[GradeResponse]
    total: int
    average_score: float


# ============ РАСПИСАНИЕ ============

class ScheduleBase(BaseModel):
    """Базовая схема расписания"""
    day_of_week: DayOfWeek
    start_time: time
    end_time: time
    room: str = Field(..., max_length=50)
    lesson_type: str = "lecture"
    week_type: Optional[str] = None  # even, odd, null


class ScheduleCreate(ScheduleBase):
    """Создание расписания"""
    group_id: int
    subject_id: int
    teacher_id: int
    valid_from: date
    valid_until: date


class ScheduleUpdate(BaseModel):
    """Обновление расписания"""
    day_of_week: Optional[DayOfWeek] = None
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    room: Optional[str] = None
    teacher_id: Optional[int] = None
    lesson_type: Optional[str] = None
    week_type: Optional[str] = None
    valid_until: Optional[date] = None
    is_active: Optional[bool] = None


class ScheduleResponse(ScheduleBase):
    """Ответ расписания"""
    id: int
    group_id: int
    subject_id: int
    teacher_id: int
    valid_from: date
    valid_until: date
    is_active: bool
    
    class Config:
        from_attributes = True


class ScheduleListResponse(BaseModel):
    """Расписание на день/неделю"""
    items: List[ScheduleResponse]
    date: Optional[date] = None


# ============ ПОСЕЩАЕМОСТЬ ============

class AttendanceCreate(BaseModel):
    """Создание записи посещаемости"""
    student_id: int
    schedule_id: int
    date: date
    status: AttendanceStatus
    comment: Optional[str] = None


class AttendanceUpdate(BaseModel):
    """Обновление записи посещаемости"""
    status: AttendanceStatus
    comment: Optional[str] = None


class AttendanceResponse(BaseModel):
    """Ответ посещаемости"""
    id: int
    student_id: int
    schedule_id: int
    date: date
    status: AttendanceStatus
    comment: Optional[str] = None
    marked_by: int
    created_at: datetime
    
    class Config:
        from_attributes = True


class AttendanceSummaryResponse(BaseModel):
    """Сводка посещаемости"""
    total: int
    present: int
    absent: int
    late: int
    excused: int
    attendance_rate: float
