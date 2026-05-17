"""
Модели образовательной структуры.
Включает: Faculty, Department, Specialization, Group, StudentProfile, TeacherProfile, 
Course, Subject, Grade, Schedule, Attendance
"""
from datetime import datetime, date, time
from typing import Optional, List
from sqlalchemy import (
    String, Integer, Boolean, DateTime, Date, Time, Text, ForeignKey, 
    Float, Enum as SQLEnum, JSON, UniqueConstraint, Table, Column
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database.connection import Base
import enum


class CourseYear(enum.Enum):
    """Курс обучения"""
    FIRST = 1
    SECOND = 2
    THIRD = 3
    FOURTH = 4
    FIFTH = 5  # Для магистратуры
    SIXTH = 6  # Для докторантуры


class SemesterType(enum.Enum):
    """Семестр"""
    FALL = "fall"       # Осенний
    SPRING = "spring"   # Весенний
    SUMMER = "summer"   # Летний


class GradeType(enum.Enum):
    """Тип оценки"""
    WEEKLY = "weekly"              # Еженедельная оценка
    MIDTERM1 = "midterm1"          # Рубежный контроль 1
    MIDTERM2 = "midterm2"          # Рубежный контроль 2
    HOMEWORK = "homework"          # Домашнее задание
    CLASSWORK = "classwork"        # Работа на уроке
    TEST = "test"                  # Контрольная работа
    EXAM = "exam"                  # Экзамен
    MIDTERM = "midterm"            # Промежуточный экзамен
    FINAL = "final"                # Финальный экзамен
    PROJECT = "project"            # Проект
    ATTENDANCE = "attendance"      # Посещаемость
    PARTICIPATION = "participation" # Участие


class AttendanceStatus(enum.Enum):
    """Статус посещаемости"""
    PRESENT = "present"     # Присутствует
    ABSENT = "absent"       # Отсутствует
    LATE = "late"           # Опоздал
    EXCUSED = "excused"     # Уважительная причина


class DayOfWeek(enum.Enum):
    """День недели"""
    MONDAY = 1
    TUESDAY = 2
    WEDNESDAY = 3
    THURSDAY = 4
    FRIDAY = 5
    SATURDAY = 6
    SUNDAY = 7


# Многие-ко-многим: Преподаватели и предметы
teacher_subjects = Table(
    "teacher_subjects",
    Base.metadata,
    Column("teacher_id", Integer, ForeignKey("teacher_profiles.id", ondelete="CASCADE"), primary_key=True),
    Column("subject_id", Integer, ForeignKey("subjects.id", ondelete="CASCADE"), primary_key=True),
)

# Многие-ко-многим: Группы и предметы
group_subjects = Table(
    "group_subjects",
    Base.metadata,
    Column("group_id", Integer, ForeignKey("groups.id", ondelete="CASCADE"), primary_key=True),
    Column("subject_id", Integer, ForeignKey("subjects.id", ondelete="CASCADE"), primary_key=True),
)


class Faculty(Base):
    """Факультет"""
    __tablename__ = "faculties"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    
    # Название
    name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    name_kz: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)  # На казахском
    name_en: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)  # На английском
    
    # Код факультета
    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    
    # Описание
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Декан факультета
    dean_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Активен ли факультет
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    # Временные метки
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    departments: Mapped[List["Department"]] = relationship("Department", back_populates="faculty", cascade="all, delete-orphan")
    specializations: Mapped[List["Specialization"]] = relationship("Specialization", back_populates="faculty", cascade="all, delete-orphan")


class Department(Base):
    """Кафедра"""
    __tablename__ = "departments"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    faculty_id: Mapped[int] = mapped_column(Integer, ForeignKey("faculties.id", ondelete="CASCADE"), nullable=False)
    
    # Название
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    name_kz: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    name_en: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Код кафедры
    code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)
    
    # Описание
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Заведующий кафедрой
    head_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    faculty: Mapped["Faculty"] = relationship("Faculty", back_populates="departments")
    teachers: Mapped[List["TeacherProfile"]] = relationship("TeacherProfile", back_populates="department")


class Specialization(Base):
    """Специальность / Профессия"""
    __tablename__ = "specializations"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    faculty_id: Mapped[int] = mapped_column(Integer, ForeignKey("faculties.id", ondelete="CASCADE"), nullable=False)
    
    # Название (например "Информационные технологии")
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    name_kz: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    name_en: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Код специальности (шифр)
    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    
    # Категория (IT, Медицина, Экономика и т.д.)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    
    # Описание
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Продолжительность обучения (в годах)
    duration_years: Mapped[int] = mapped_column(Integer, default=4)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    faculty: Mapped["Faculty"] = relationship("Faculty", back_populates="specializations")
    subspecializations: Mapped[List["SubSpecialization"]] = relationship("SubSpecialization", back_populates="specialization", cascade="all, delete-orphan")
    groups: Mapped[List["Group"]] = relationship("Group", back_populates="specialization")
    ai_tools: Mapped[List["SpecializationAITool"]] = relationship("SpecializationAITool", back_populates="specialization", cascade="all, delete-orphan")


class SubSpecialization(Base):
    """Подспециальность (например "Компьютерная инженерия" внутри "IT")"""
    __tablename__ = "subspecializations"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    specialization_id: Mapped[int] = mapped_column(Integer, ForeignKey("specializations.id", ondelete="CASCADE"), nullable=False)
    
    # Название
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    name_kz: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    name_en: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Код
    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    specialization: Mapped["Specialization"] = relationship("Specialization", back_populates="subspecializations")
    groups: Mapped[List["Group"]] = relationship("Group", back_populates="subspecialization")


class Group(Base):
    """Учебная группа"""
    __tablename__ = "groups"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    specialization_id: Mapped[int] = mapped_column(Integer, ForeignKey("specializations.id", ondelete="CASCADE"), nullable=False)
    subspecialization_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("subspecializations.id"), nullable=True)
    
    # Название группы (шифр) - например "ИТ-21-1"
    name: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    
    # Курс
    course_year: Mapped[CourseYear] = mapped_column(SQLEnum(CourseYear), nullable=False)
    
    # Год поступления
    enrollment_year: Mapped[int] = mapped_column(Integer, nullable=False)
    
    # Куратор группы
    curator_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Максимальное количество студентов
    max_students: Mapped[int] = mapped_column(Integer, default=30)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    specialization: Mapped["Specialization"] = relationship("Specialization", back_populates="groups")
    subspecialization: Mapped[Optional["SubSpecialization"]] = relationship("SubSpecialization", back_populates="groups")
    students: Mapped[List["StudentProfile"]] = relationship("StudentProfile", back_populates="group")
    subjects: Mapped[List["Subject"]] = relationship("Subject", secondary=group_subjects, back_populates="groups")
    schedules: Mapped[List["Schedule"]] = relationship("Schedule", back_populates="group", cascade="all, delete-orphan")


class StudentProfile(Base):
    """Профиль студента"""
    __tablename__ = "student_profiles"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    group_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("groups.id"), nullable=True)
    
    # Студенческий ID
    student_id: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    
    # Текущий курс
    current_course: Mapped[CourseYear] = mapped_column(SQLEnum(CourseYear), default=CourseYear.FIRST)
    
    # Тип обучения
    education_type: Mapped[str] = mapped_column(String(50), default="full_time")  # full_time, part_time, distance
    
    # Форма оплаты
    payment_type: Mapped[str] = mapped_column(String(50), default="budget")  # budget, grant, paid
    
    # GPA
    gpa: Mapped[float] = mapped_column(Float, default=0.0)
    
    # Общие баллы
    total_credits: Mapped[int] = mapped_column(Integer, default=0)
    
    # Статус стипендии
    scholarship_status: Mapped[str] = mapped_column(String(50), default="none")  # none, standard, increased, presidential
    
    # Дата зачисления
    enrollment_date: Mapped[date] = mapped_column(Date, nullable=True)
    
    # Дата выпуска (планируемая)
    expected_graduation_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    user: Mapped["User"] = relationship("User", back_populates="student_profile")
    group: Mapped[Optional["Group"]] = relationship("Group", back_populates="students")
    grades: Mapped[List["Grade"]] = relationship("Grade", back_populates="student", cascade="all, delete-orphan")
    attendances: Mapped[List["Attendance"]] = relationship("Attendance", back_populates="student", cascade="all, delete-orphan")
    individual_plans: Mapped[List["IndividualPlan"]] = relationship("IndividualPlan", back_populates="student", cascade="all, delete-orphan")
    bonuses: Mapped[List["StudentBonus"]] = relationship("StudentBonus", back_populates="student", cascade="all, delete-orphan")
    course_progress: Mapped[List["CourseProgress"]] = relationship("CourseProgress", back_populates="student", cascade="all, delete-orphan")


class TeacherProfile(Base):
    """Профиль преподавателя"""
    __tablename__ = "teacher_profiles"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    department_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("departments.id"), nullable=True)
    
    # ID преподавателя
    teacher_id: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    
    # Должность
    position: Mapped[str] = mapped_column(String(100), nullable=False, default="lecturer")
    # lecturer, senior_lecturer, associate_professor, professor, head_of_department
    
    # Ученая степень
    academic_degree: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    # bachelor, master, phd, doctor
    
    # Ученое звание
    academic_title: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    # Стаж работы (в годах)
    experience_years: Mapped[int] = mapped_column(Integer, default=0)
    
    # Кабинет
    office: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    
    # Часы приема
    office_hours: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Дополнительные ресурсы (ссылки на YouTube, курсы и т.д.)
    additional_resources: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True, default=list)
    # Формат: [{"title": "...", "url": "...", "type": "youtube/course/book"}]
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    user: Mapped["User"] = relationship("User", back_populates="teacher_profile")
    department: Mapped[Optional["Department"]] = relationship("Department", back_populates="teachers")
    subjects: Mapped[List["Subject"]] = relationship("Subject", secondary=teacher_subjects, back_populates="teachers")
    curated_groups: Mapped[List["Group"]] = relationship("Group", foreign_keys=[Group.curator_id], primaryjoin="TeacherProfile.user_id == Group.curator_id")


class Subject(Base):
    """Предмет/Дисциплина"""
    __tablename__ = "subjects"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    
    # Название
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    name_kz: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    name_en: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    # Код предмета
    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    
    # Описание
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Кредиты
    credits: Mapped[int] = mapped_column(Integer, default=3)
    
    # Семестр
    semester: Mapped[SemesterType] = mapped_column(SQLEnum(SemesterType), nullable=True)
    
    # Курс
    course_year: Mapped[Optional[CourseYear]] = mapped_column(SQLEnum(CourseYear), nullable=True)
    
    # Тип (обязательный/элективный)
    is_elective: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Учебный план (силлабус)
    syllabus_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    teachers: Mapped[List["TeacherProfile"]] = relationship("TeacherProfile", secondary=teacher_subjects, back_populates="subjects")
    groups: Mapped[List["Group"]] = relationship("Group", secondary=group_subjects, back_populates="subjects")
    grades: Mapped[List["Grade"]] = relationship("Grade", back_populates="subject", cascade="all, delete-orphan")
    schedules: Mapped[List["Schedule"]] = relationship("Schedule", back_populates="subject")
    topics: Mapped[List["Topic"]] = relationship("Topic", back_populates="subject", cascade="all, delete-orphan")


class Topic(Base):
    """Тема предмета/силлабуса."""
    __tablename__ = "topics"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    subject_id: Mapped[int] = mapped_column(Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False)
    
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    title: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    order_num: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    @property
    def display_name(self) -> str:
        return self.title or self.name
    
    subject: Mapped["Subject"] = relationship("Subject", back_populates="topics")
    grades: Mapped[List["Grade"]] = relationship("Grade", back_populates="topic")


class Grade(Base):
    """Оценка"""
    __tablename__ = "grades"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False)
    subject_id: Mapped[int] = mapped_column(Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False)
    teacher_id: Mapped[int] = mapped_column(Integer, ForeignKey("teacher_profiles.id"), nullable=False)
    topic_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("topics.id", ondelete="SET NULL"), nullable=True)
    
    # Тип оценки
    grade_type: Mapped[GradeType] = mapped_column(SQLEnum(GradeType), nullable=False)
    
    # Оценка (0-100)
    score: Mapped[float] = mapped_column(Float, nullable=False)
    
    # Максимальный балл
    max_score: Mapped[float] = mapped_column(Float, default=100)
    
    # Вес оценки для расчета итоговой
    weight: Mapped[float] = mapped_column(Float, default=1.0)
    
    # Комментарий преподавателя
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Дата выставления
    graded_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Учебный год и семестр
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)  # Например "2025-2026"
    semester: Mapped[SemesterType] = mapped_column(SQLEnum(SemesterType), nullable=False)
    
    # Номер учебной недели в 15-недельном семестре
    week_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    student: Mapped["StudentProfile"] = relationship("StudentProfile", back_populates="grades")
    subject: Mapped["Subject"] = relationship("Subject", back_populates="grades")
    topic: Mapped[Optional["Topic"]] = relationship("Topic", back_populates="grades")


class Schedule(Base):
    """Расписание занятий"""
    __tablename__ = "schedules"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    group_id: Mapped[int] = mapped_column(Integer, ForeignKey("groups.id", ondelete="CASCADE"), nullable=False)
    subject_id: Mapped[int] = mapped_column(Integer, ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False)
    teacher_id: Mapped[int] = mapped_column(Integer, ForeignKey("teacher_profiles.id"), nullable=False)
    
    # День недели
    day_of_week: Mapped[DayOfWeek] = mapped_column(SQLEnum(DayOfWeek), nullable=False)
    
    # Время начала и конца
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    
    # Аудитория
    room: Mapped[str] = mapped_column(String(50), nullable=False)
    
    # Тип занятия
    lesson_type: Mapped[str] = mapped_column(String(50), default="lecture")  # lecture, seminar, lab, practice
    
    # Действует с ... по ...
    valid_from: Mapped[date] = mapped_column(Date, nullable=False)
    valid_until: Mapped[date] = mapped_column(Date, nullable=False)
    
    # Четная/нечетная неделя (None = каждую неделю)
    week_type: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)  # even, odd, null
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    group: Mapped["Group"] = relationship("Group", back_populates="schedules")
    subject: Mapped["Subject"] = relationship("Subject", back_populates="schedules")
    attendances: Mapped[List["Attendance"]] = relationship("Attendance", back_populates="schedule")


class Attendance(Base):
    """Посещаемость"""
    __tablename__ = "attendances"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(Integer, ForeignKey("student_profiles.id", ondelete="CASCADE"), nullable=False)
    schedule_id: Mapped[int] = mapped_column(Integer, ForeignKey("schedules.id", ondelete="CASCADE"), nullable=False)
    
    # Дата занятия
    date: Mapped[date] = mapped_column(Date, nullable=False)
    
    # Статус
    status: Mapped[AttendanceStatus] = mapped_column(SQLEnum(AttendanceStatus), nullable=False)
    
    # Комментарий
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    # Кто отметил
    marked_by: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    student: Mapped["StudentProfile"] = relationship("StudentProfile", back_populates="attendances")
    schedule: Mapped["Schedule"] = relationship("Schedule", back_populates="attendances")
    
    __table_args__ = (
        UniqueConstraint('student_id', 'schedule_id', 'date', name='unique_attendance'),
    )


# Импорт для избежания циклических зависимостей
from models.user import User
from models.ai_learning import IndividualPlan, CourseProgress
from models.bonuses import StudentBonus
from models.specialization_tools import SpecializationAITool
