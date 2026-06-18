"""
API маршруты для AI функций.
"""
import time
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database.connection import get_db
from services.ai_service import ai_service, ai_analysis_service, AIMessage
from models.user import User, UserRole
from models.education import StudentProfile, Group, Grade, Attendance
from models.ai_learning import IndividualPlan, PlanStep, ExternalCourse
from models.communication import AIChat, AIMessage as AIMessageModel
from models.specialization_tools import SpecializationAITool, ToolUsageHistory
from schemas.ai import (
    AIAnalysisRequest, AIAnalysisResponse, AIGroupAnalysisRequest, AIGroupAnalysisResponse,
    IndividualPlanCreate, IndividualPlanResponse, GeneratePlanRequest, GeneratePlanResponse,
    PlanStepResponse,
    AIChatCreate, AIChatResponse, AIChatDetailResponse, AIMessageRequest, AIMessageResponse,
    AIToolResponse, AIToolUseRequest, AIToolUseResponse
)
from routes.deps import get_current_user, require_curator

router = APIRouter()


def _grade_percent(score: float, max_score: Optional[float]) -> float:
    max_value = max_score or 100
    if max_value <= 0:
        return 0.0
    return round(score / max_value * 100, 1)


def _status_from_average(average: float) -> str:
    if average >= 90:
        return "Отлично"
    if average >= 75:
        return "Хорошо"
    if average >= 60:
        return "Удовлетворительно"
    return "Требует внимания"


def _trend_from_scores(scores: List[float]) -> str:
    if len(scores) < 4:
        return "stable"

    middle = len(scores) // 2
    first_half = scores[:middle]
    second_half = scores[middle:]
    if not first_half or not second_half:
        return "stable"

    first_avg = sum(first_half) / len(first_half)
    second_avg = sum(second_half) / len(second_half)

    if second_avg >= first_avg + 3:
        return "improving"
    if second_avg <= first_avg - 3:
        return "falling"
    return "stable"


def _group_grades_by_topic(grades: List[Grade]) -> List[Dict[str, Any]]:
    buckets: Dict[str, Dict[str, Any]] = {}

    for grade in grades:
        subject_name = grade.subject.name if getattr(grade, "subject", None) else f"Предмет {grade.subject_id}"
        topic = getattr(grade, "topic", None)
        if topic:
            key = f"topic:{topic.id}"
            topic_name = topic.title or topic.name
            has_real_topic = True
        else:
            key = f"subject:{grade.subject_id}"
            topic_name = "Тема не указана"
            has_real_topic = False

        bucket = buckets.setdefault(
            key,
            {
                "topic": topic_name,
                "subject": subject_name,
                "topic_id": grade.topic_id,
                "order_num": getattr(topic, "order_num", None) if topic else None,
                "weeks": [],
                "scores": [],
                "has_real_topic": has_real_topic,
            },
        )
        bucket["scores"].append(_grade_percent(grade.score, grade.max_score))
        if getattr(grade, "week_number", None):
            bucket["weeks"].append(grade.week_number)

    topic_stats: List[Dict[str, Any]] = []
    for bucket in buckets.values():
        average = round(sum(bucket["scores"]) / len(bucket["scores"]), 1)
        topic_stats.append(
            {
                "topic": bucket["topic"],
                "subject": bucket["subject"],
                "topic_id": bucket.get("topic_id"),
                "order_num": bucket.get("order_num"),
                "week_number": min(bucket["weeks"]) if bucket["weeks"] else bucket.get("order_num"),
                "average": average,
                "mastery": average,
                "status": _status_from_average(average),
                "has_real_topic": bucket["has_real_topic"],
            }
        )

    topic_stats.sort(
        key=lambda item: (
            0 if item["has_real_topic"] else 1,
            item["average"],
            item["subject"],
            item["topic"],
        )
    )
    return topic_stats


def _build_fallback_plan_payload(
    topic_stats: List[Dict[str, Any]],
    duration_weeks: int,
    available_courses: List[Dict[str, Any]],
) -> Dict[str, Any]:
    focus_topics = [
        topic for topic in topic_stats
        if topic.get("average", 0) < 75 and topic.get("topic") != "Тема не указана"
    ]
    if not focus_topics:
        focus_topics = topic_stats[:3]

    if not focus_topics:
        focus_topics = [
            {
                "topic": "Ключевые темы семестра",
                "subject": "Общая успеваемость",
                "average": 70,
            }
        ]

    focus_topics.sort(
        key=lambda topic: (
            topic.get("average", 0),
            topic.get("week_number") or topic.get("order_num") or 99,
            topic.get("subject", ""),
            topic.get("topic", ""),
        )
    )

    resource_urls = [course.get("url") for course in available_courses if course.get("url")]
    steps: List[Dict[str, Any]] = []
    deadline_day = 2
    max_plan_day = max(7, duration_weeks * 7)

    for topic_index, topic in enumerate(focus_topics[:4], start=1):
        label = topic["topic"]
        subject_name = topic["subject"]
        current_average = round(topic.get("average", 0), 1)
        target_average = min(85, max(70, round(current_average + 15, 1)))
        week_number = topic.get("week_number") or topic.get("order_num")
        week_text = f" (неделя {week_number})" if week_number else ""
        resource_url = resource_urls[(topic_index - 1) % len(resource_urls)] if resource_urls else None
        resources = [resource_url] if resource_url else []

        route_steps = [
            {
                "title": f"Микроурок по теме{week_text}: {label}",
                "description": (
                    f"За 30-40 минут разберите тему «{label}» по предмету «{subject_name}»{week_text}: "
                    f"3 ключевых правила, 2 типовые ошибки и один короткий пример. Сейчас средний балл {current_average}; "
                    f"этот шаг закрывает пробел в понимании перед практикой."
                ),
                "action_type": "review",
                "duration_minutes": 40,
                "success_criteria": f"Объяснить тему «{label}» своими словами и назвать минимум 2 ошибки, которые раньше снижали балл.",
                "gap": 1,
            },
            {
                "title": f"Практика по теме{week_text}: {label}",
                "description": (
                    f"Выполните 8-12 заданий по теме «{label}» для предмета «{subject_name}» и пометьте каждую ошибку причиной: "
                    f"непонятое правило, невнимательность или нехватка практики."
                ),
                "action_type": "practice",
                "duration_minutes": 70,
                "success_criteria": f"Решить не менее 80% заданий по теме «{label}» без подсказок.",
                "gap": 2,
            },
            {
                "title": f"Мини-тест по теме{week_text}: {label}",
                "description": (
                    f"Пройдите короткую проверку на 10-12 вопросов по теме «{label}» по предмету «{subject_name}». "
                    f"Цель — увидеть, готова ли тема к переносу в долгую память."
                ),
                "action_type": "test",
                "duration_minutes": 25,
                "success_criteria": f"Набрать минимум 70% в мини-тесте по теме «{label}».",
                "gap": 1,
            },
            {
                "title": f"Повтор через 3 дня по теме{week_text}: {label}",
                "description": (
                    f"Через 3 дня вернитесь к теме «{label}» по предмету «{subject_name}»: повторите конспект, "
                    f"перерешайте 3 ошибки и обновите список слабых мест. Это защищает от быстрого забывания."
                ),
                "action_type": "review",
                "duration_minutes": 30,
                "success_criteria": f"Без конспекта восстановить алгоритм решения по теме «{label}».",
                "gap": 3,
            },
            {
                "title": f"Контрольная точка по теме{week_text}: {label}",
                "description": (
                    f"Сделайте контрольную проверку по теме «{label}» для предмета «{subject_name}» и сравните результат "
                    f"с исходным баллом {current_average}. Цель маршрута — выйти к уровню около {target_average} баллов."
                ),
                "action_type": "test",
                "duration_minutes": 35,
                "success_criteria": f"Показать рост по теме «{label}» минимум на 10 баллов или получить результат не ниже 75.",
                "gap": 2,
            },
        ]

        for route_step in route_steps:
            steps.append(
                {
                    "order": len(steps) + 1,
                    "title": route_step["title"],
                    "description": route_step["description"],
                    "action_type": route_step["action_type"],
                    "duration_minutes": route_step["duration_minutes"],
                    "resources": resources,
                    "success_criteria": route_step["success_criteria"],
                    "deadline_day": min(max_plan_day, deadline_day),
                }
            )
            deadline_day += route_step["gap"]

    topic_names = [
        f"{topic['subject']} / {topic['topic']}"
        + (f" (неделя {topic.get('week_number')})" if topic.get("week_number") else "")
        for topic in focus_topics[:4]
    ]

    return {
        "plan_title": "Маршрут восстановления успеваемости",
        "plan_description": (
            "План ведет каждую слабую тему через микроурок, практику, мини-тест, повтор через 3 дня "
            "и контрольную точку. Так видно не только что учить, но и почему это должно поднять оценку: "
            + ", ".join(topic_names)
        ),
        "duration_weeks": duration_weeks,
        "weekly_hours": max(4, min(12, len(focus_topics[:4]) * 3)),
        "focus_topics": topic_names,
        "steps": steps,
        "milestones": [
            {
                "week": max(1, duration_weeks // 2),
                "title": "Промежуточная контрольная точка",
                "expected_outcome": "Мини-тесты по первым слабым темам закрыты, ошибки разобраны, повтор назначен.",
            },
            {
                "week": duration_weeks,
                "title": "Итоговая проверка роста",
                "expected_outcome": "По ключевым слабым темам есть повторная проверка и понятный прирост результата.",
            },
        ],
        "success_metrics": [
            "Повысить средний результат по слабым темам минимум на 10 баллов",
            "Закрыть цикл микроурок → практика → мини-тест → повтор → контрольная точка по каждой приоритетной теме",
            "Снизить количество тем со статусом «Требует внимания»",
        ],
        "tips": [
            "Начинайте с самой слабой темы и не переходите к контрольной точке без мини-теста.",
            "После практики фиксируйте причину каждой ошибки, иначе повтор через 3 дня будет бесполезным.",
            "Раз в неделю сверяйте контрольные точки с новыми оценками и обновляйте приоритеты.",
        ],
    }


@router.post("/analyze", response_model=AIAnalysisResponse)
async def analyze_student_performance(
    data: AIAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    AI анализ успеваемости студента.
    Создает индивидуальные рекомендации на основе оценок и посещаемости.
    """
    from sqlalchemy.orm import selectinload
    
    # Получаем профиль студента с группой и специализацией (eager load)
    result = await db.execute(
        select(StudentProfile)
        .options(
            selectinload(StudentProfile.group).selectinload(Group.specialization)
        )
        .where(StudentProfile.user_id == current_user.id)
    )
    student_profile = result.scalar_one_or_none()
    
    if not student_profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Профиль студента не найден"
        )
    
    # Получаем оценки с предметами (eager load)
    result = await db.execute(
        select(Grade)
        .options(selectinload(Grade.subject), selectinload(Grade.topic))
        .where(Grade.student_id == student_profile.id)
        .order_by(Grade.graded_at.asc())
    )
    grades = result.scalars().all()
    
    grades_data = []
    """
            "subject_name": g.subject.name if g.subject else f"Предмет {g.subject_id}",
    """
    for grade in grades:
        grades_data.append(
            {
                "subject_id": grade.subject_id,
                "subject_name": grade.subject.name if grade.subject else f"subject {grade.subject_id}",
                "topic_id": grade.topic_id,
                "topic_name": (grade.topic.title or grade.topic.name) if grade.topic else "topic_not_set",
                "score": grade.score,
                "max_score": grade.max_score,
                "score_percent": _grade_percent(grade.score, grade.max_score),
                "type": grade.grade_type.value,
                "date": grade.graded_at.isoformat() if grade.graded_at else None,
            }
        )
    
    # Получаем посещаемость
    result = await db.execute(
        select(Attendance).where(Attendance.student_id == student_profile.id)
    )
    attendances = result.scalars().all()
    
    total = len(attendances)
    present = sum(1 for a in attendances if a.status.value == "present")
    absent = sum(1 for a in attendances if a.status.value == "absent")
    late = sum(1 for a in attendances if a.status.value == "late")
    
    attendance_data = {
        "total": total,
        "present": present,
        "absent": absent,
        "late": late,
        "percentage": round(present / total * 100, 2) if total > 0 else 100
    }
    
    group_name = None
    spec_name = None
    if student_profile.group:
        group_name = student_profile.group.name
        if student_profile.group.specialization:
            spec_name = student_profile.group.specialization.name
    
    student_info = {
        "name": current_user.full_name,
        "group": group_name,
        "specialization": spec_name,
        "gpa": student_profile.gpa
    }

    topic_analysis = _group_grades_by_topic(grades)
    
    # Выполняем AI анализ
    analysis = await ai_analysis_service.analyze_student_performance(
        grades_data, attendance_data, student_info
    )
    
    if "error" in analysis:
        # Fallback: return basic statistical analysis without AI
        avg_score = round(sum(g["score_percent"] for g in grades_data) / len(grades_data), 1) if grades_data else 0
        att_pct = attendance_data["percentage"]

        # Determine overall_rating from average score
        rating = _status_from_average(avg_score)
        """
            rating = "Отлично"
        elif avg_score >= 75:
            rating = "Хорошо"
        elif avg_score >= 60:
            rating = "Удовлетворительно"
        else:
            rating = "Требует внимания"

        """
        """
        # Build per-subject analysis from grades
        subj_scores: dict = {}
        for g in grades_data:
            sn = g["subject_name"]
            subj_scores.setdefault(sn, []).append(g["score"])
        subject_analysis = []
        for sn, scores in subj_scores.items():
            s_avg = round(sum(scores) / len(scores), 1)
            if s_avg >= 90:
                s_status = "Отлично"
            elif s_avg >= 75:
                s_status = "Хорошо"
            elif s_avg >= 60:
                s_status = "Удовлетворительно"
            else:
                s_status = "Требует внимания"
            subject_analysis.append({
                "subject": sn,
                "status": s_status,
                "recommendation": f"Средний балл {s_avg}. {'Продолжайте в том же духе!' if s_avg >= 75 else 'Рекомендуется дополнительная работа.'}"
            })

        # Determine strengths dynamically
        strengths = []
        if att_pct >= 85:
            strengths.append(f"Высокая посещаемость — {att_pct}%")
        if avg_score >= 75:
            strengths.append(f"Хороший средний балл — {avg_score}")
        top_subjs = [sa["subject"] for sa in subject_analysis if sa["status"] in ("Отлично", "Хорошо")]
        if top_subjs:
            strengths.append(f"Сильные предметы: {', '.join(top_subjs[:3])}")
        if not strengths:
            strengths.append("Данные загружены из системы")

        # Determine weaknesses dynamically
        weaknesses = []
        if att_pct < 80:
            weaknesses.append(f"Низкая посещаемость — {att_pct}%")
        weak_subjs = [sa["subject"] for sa in subject_analysis if sa["status"] in ("Удовлетворительно", "Требует внимания")]
        if weak_subjs:
            weaknesses.append(f"Слабые предметы: {', '.join(weak_subjs[:3])}")
        if not weaknesses:
            weaknesses.append("Существенных проблем не выявлено")

        """
        subject_analysis = []
        for topic_item in topic_analysis:
            topic_average = round(topic_item["average"], 1)
            subject_analysis.append(
                {
                    "topic": topic_item["topic"],
                    "subject": topic_item["subject"],
                    "status": topic_item["status"],
                    "mastery": topic_average,
                    "recommendation": (
                        f"Средний балл по теме {topic_average}. "
                        + (
                            "Можно переходить к более сложным заданиям."
                            if topic_average >= 75
                            else "Нужны повторение теории и дополнительная практика."
                        )
                    ),
                }
            )

        strong_topics = [item["topic"] for item in subject_analysis if item["status"] in ("Отлично", "Хорошо")]
        weak_topics = [
            item["topic"]
            for item in subject_analysis
            if item["status"] in ("Удовлетворительно", "Требует внимания")
        ]

        strengths = []
        if att_pct >= 85:
            strengths.append(f"High attendance - {att_pct}%")
        if avg_score >= 75:
            strengths.append(f"Good average score - {avg_score}")
        if strong_topics:
            strengths.append(f"Strong topics: {', '.join(strong_topics[:3])}")
        if not strengths:
            strengths.append("The system already has enough data to build a growth path.")

        weaknesses = []
        if att_pct < 80:
            weaknesses.append(f"Attendance is below target - {att_pct}%")
        if weak_topics:
            weaknesses.append(f"Weak topics: {', '.join(weak_topics[:3])}")
        if not weaknesses:
            weaknesses.append("No major risks detected yet.")

        analysis = {
            "overall_rating": rating,
            "gpa_trend": _trend_from_scores([g["score_percent"] for g in grades_data]),
            "strengths": strengths,
            "weaknesses": weaknesses,
            "topic_analysis": subject_analysis,
            "subject_analysis": subject_analysis,
            "attendance_impact": f"Посещаемость {att_pct}%. {'Отличный показатель!' if att_pct >= 85 else 'Рекомендуется повысить посещаемость для улучшения результатов.'}",
            "recommendations": [
                "Поддерживайте посещаемость выше 85%",
                "Уделяйте внимание предметам с оценкой ниже 70",
                "Используйте Smart Learning модули для повторения",
            ],
            "motivational_message": "Продолжайте работать — каждый шаг приближает вас к цели!",
        }
    else:
        # AI succeeded — keep its narrative fields, but ALWAYS use real topic_analysis from DB
        normalized_topic_analysis = []
        for item in topic_analysis:  # ← from real DB grades, NOT from AI
            normalized_topic_analysis.append(
                {
                    "topic": item.get("topic") or "Без темы",
                    "subject": item.get("subject") or "Неизвестный предмет",
                    "status": item.get("status", "Удовлетворительно"),
                    "recommendation": (
                        f"Средний балл по теме {item.get('average', 0):.0f}. "
                        + ("Можно переходить к более сложным заданиям." if item.get("average", 0) >= 75
                           else "Нужны повторение теории и дополнительная практика.")
                    ),
                    "mastery": item.get("mastery", item.get("average")),
                }
            )
        # Fallback strengths/weaknesses if AI didn't provide them
        avg_score = round(sum(g["score_percent"] for g in grades_data) / len(grades_data), 1) if grades_data else 0
        att_pct = attendance_data["percentage"]
        strong_topics = [t["topic"] for t in normalized_topic_analysis if (t.get("mastery") or 0) >= 80]
        weak_topics   = [t["topic"] for t in normalized_topic_analysis if (t.get("mastery") or 0) < 65]

        if not analysis.get("strengths"):
            strengths = []
            if att_pct >= 85: strengths.append(f"Высокая посещаемость — {att_pct}%")
            if avg_score >= 75: strengths.append(f"Хороший средний балл — {avg_score}")
            if strong_topics: strengths.append(f"Сильные темы: {', '.join(strong_topics[:3])}")
            if not strengths: strengths.append("Хорошая вовлечённость в процесс обучения")
            analysis["strengths"] = strengths

        if not analysis.get("weaknesses"):
            weaknesses = []
            if att_pct < 80: weaknesses.append(f"Низкая посещаемость — {att_pct}%")
            if weak_topics: weaknesses.append(f"Слабые темы: {', '.join(weak_topics[:3])}")
            if not weaknesses: weaknesses.append("Существенных проблем не выявлено")
            analysis["weaknesses"] = weaknesses

        analysis["topic_analysis"] = normalized_topic_analysis
        analysis["subject_analysis"] = normalized_topic_analysis


    from datetime import datetime
    return AIAnalysisResponse(
        **analysis,
        generated_at=datetime.utcnow()
    )


@router.post("/analyze/group", response_model=AIGroupAnalysisResponse)
async def analyze_group_performance(
    data: AIGroupAnalysisRequest,
    current_user: User = Depends(require_curator),
    db: AsyncSession = Depends(get_db)
):
    """
    AI анализ успеваемости группы для кураторов/деканов.
    Выявляет студентов, нуждающихся в помощи.
    """
    # Получаем группу
    result = await db.execute(
        select(Group).where(Group.id == data.group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Группа не найдена"
        )
    
    # Проверяем доступ
    if current_user.role == UserRole.CURATOR:
        if group.curator_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Вы не являетесь куратором этой группы"
            )
    
    # Получаем данные по всем студентам
    result = await db.execute(
        select(StudentProfile).where(StudentProfile.group_id == group.id)
    )
    students = result.scalars().all()
    
    students_data = []
    for student in students:
        # Получаем оценки студента
        result = await db.execute(
            select(Grade).where(Grade.student_id == student.id)
        )
        grades = result.scalars().all()
        avg_score = sum(g.score for g in grades) / len(grades) if grades else 0
        
        # Получаем посещаемость
        result = await db.execute(
            select(Attendance).where(Attendance.student_id == student.id)
        )
        attendances = result.scalars().all()
        total = len(attendances)
        present = sum(1 for a in attendances if a.status.value == "present")
        
        students_data.append({
            "name": student.user.full_name,
            "gpa": student.gpa,
            "average_score": round(avg_score, 2),
            "attendance_rate": round(present / total * 100, 2) if total > 0 else 0
        })
    
    group_info = {
        "name": group.name,
        "specialization": group.specialization.name,
        "course_year": group.course_year.value
    }
    
    # Выполняем AI анализ
    analysis = await ai_analysis_service.analyze_group_performance(group_info, students_data)
    
    if "error" in analysis:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Ошибка AI анализа: {analysis.get('error')}"
        )
    
    from datetime import datetime
    return AIGroupAnalysisResponse(
        **analysis,
        generated_at=datetime.utcnow()
    )


@router.get("/analyze/my-students")
@router.post("/analyze/my-students")
async def analyze_teacher_students(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    AI анализ всех студентов преподавателя — показывает слабых учеников,
    проблемные предметы и рекомендации.
    """
    from models.education import TeacherProfile, Subject, Schedule
    from sqlalchemy.orm import selectinload

    if current_user.role not in (
        UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN,
        UserRole.DEPARTMENT_HEAD, UserRole.ADMIN, UserRole.SUPER_ADMIN,
    ):
        raise HTTPException(status_code=403, detail="Только для преподавателей")

    # Get teacher profile
    tp_res = await db.execute(
        select(TeacherProfile).where(TeacherProfile.user_id == current_user.id)
    )
    teacher = tp_res.scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=404, detail="Профиль преподавателя не найден")

    # Get teacher's subjects
    from models.education import teacher_subjects
    subj_res = await db.execute(
        select(Subject).join(teacher_subjects).where(
            teacher_subjects.c.teacher_id == teacher.id
        )
    )
    subjects = subj_res.scalars().all()
    sched_subjects_res = await db.execute(
        select(Subject)
        .join(Schedule, Schedule.subject_id == Subject.id)
        .where(Schedule.teacher_id == teacher.id, Schedule.is_active == True)
        .distinct()
    )
    subjects_by_id = {s.id: s for s in subjects}
    for subject in sched_subjects_res.scalars().all():
        subjects_by_id.setdefault(subject.id, subject)
    subjects = list(subjects_by_id.values())
    subject_ids = [s.id for s in subjects]
    subject_map = {s.id: s.name for s in subjects}

    if not subject_ids:
        return {
            "weak_students": [], "subject_stats": [], "topic_stats": [],
            "recommendations": ["У вас пока нет назначенных предметов."],
            "summary": "Нет данных для анализа."
        }

    group_ids_res = await db.execute(
        select(Schedule.group_id)
        .where(Schedule.teacher_id == teacher.id, Schedule.is_active == True)
        .distinct()
    )
    teacher_group_ids = {row[0] for row in group_ids_res.all()}
    curator_group_ids_res = await db.execute(
        select(Group.id).where(Group.curator_id == current_user.id, Group.is_active == True)
    )
    teacher_group_ids |= {row[0] for row in curator_group_ids_res.all()}

    student_ids: List[int] = []
    if teacher_group_ids:
        student_ids_res = await db.execute(
            select(StudentProfile.id).where(
                StudentProfile.group_id.in_(teacher_group_ids),
                StudentProfile.is_active == True,
            )
        )
        student_ids = [row[0] for row in student_ids_res.all()]

    # Get all grades for teacher's subjects in teacher's real groups.
    grades_query = (
        select(Grade)
        .options(selectinload(Grade.student), selectinload(Grade.subject), selectinload(Grade.topic))
        .where(Grade.subject_id.in_(subject_ids))
    )
    if student_ids:
        grades_query = grades_query.where(Grade.student_id.in_(student_ids))
    grades_res = await db.execute(grades_query)
    grades = grades_res.scalars().all()

    # Build per-student stats
    student_stats: dict = {}
    for g in grades:
        sid = g.student_id
        if sid not in student_stats:
            student_stats[sid] = {"grades": [], "topics": {}}
        score_percent = _grade_percent(g.score, g.max_score)
        student_stats[sid]["grades"].append(score_percent)
        subj_name = subject_map.get(g.subject_id, "?")
        topic_name = (g.topic.title or g.topic.name) if g.topic else "topic_not_set"
        topic_key = f"{g.topic_id or g.subject_id}:{topic_name}"
        student_stats[sid]["topics"].setdefault(
            topic_key,
            {"topic": topic_name, "subject": subj_name, "scores": []},
        )
        student_stats[sid]["topics"][topic_key]["scores"].append(score_percent)

    # Get student profiles
    profile_ids = list(student_stats.keys())
    prof_res = await db.execute(
        select(StudentProfile)
        .options(selectinload(StudentProfile.user), selectinload(StudentProfile.group))
        .where(StudentProfile.id.in_(profile_ids))
    )
    profiles = {p.id: p for p in prof_res.scalars().all()}

    # Identify weak students (avg <60) and build data for AI
    weak_students = []
    all_students_data = []
    topic_totals: dict = {}

    for sid, stats in student_stats.items():
        p = profiles.get(sid)
        if not p:
            continue
        avg = sum(stats["grades"]) / len(stats["grades"])
        weak_subjects = []
        for topic_key, topic_data in stats["topics"].items():
            topic_avg = sum(topic_data["scores"]) / len(topic_data["scores"])
            topic_totals.setdefault(
                topic_key,
                {
                    "topic": topic_data["topic"],
                    "subject": topic_data["subject"],
                    "averages": [],
                },
            )
            topic_totals[topic_key]["averages"].append(topic_avg)
            if topic_avg < 60:
                weak_subjects.append(
                    {
                        "topic": topic_data["topic"],
                        "subject": topic_data["subject"],
                        "average": round(topic_avg, 1),
                    }
                )

        student_data = {
            "name": f"{p.user.first_name} {p.user.last_name}" if p.user else "?",
            "group": p.group.name if p.group else "?",
            "average": round(avg, 1),
            "weak_subjects": weak_subjects,
            "weak_topics": weak_subjects,
        }
        all_students_data.append(student_data)
        if avg < 60 or len(weak_subjects) > 0:
            weak_students.append(student_data)

    # Topic difficulty stats
    subject_stats_out = []
    for topic_data in topic_totals.values():
        avgs = topic_data["averages"]
        overall = sum(avgs) / len(avgs)
        below_60 = sum(1 for a in avgs if a < 60)
        subject_stats_out.append({
            "topic": topic_data["topic"],
            "subject": topic_data["subject"],
            "average": round(overall, 1),
            "students_struggling": below_60,
            "total_students": len(avgs),
        })

    # Sort: weakest students first
    weak_students.sort(key=lambda s: s["average"])
    subject_stats_out.sort(key=lambda s: s["average"])

    # AI analysis — send data to LLM for recommendations
    try:
        prompt_data = {
            "teacher": f"{current_user.first_name} {current_user.last_name}",
            "subjects": [s.name for s in subjects],
            "total_students": len(all_students_data),
            "weak_students": weak_students[:15],
            "topic_stats": subject_stats_out,
            "subject_stats": subject_stats_out,
        }
        analysis = await ai_analysis_service.analyze_teacher_students(prompt_data)
        recommendations = analysis.get("recommendations", [])
        summary = analysis.get("summary", "")
    except Exception:
        # Fallback — statistical recommendations
        recommendations = []
        if weak_students:
            recommendations.append(
                f"Обратите внимание на {len(weak_students)} студентов со средним баллом ниже 60."
            )
        for s in subject_stats_out:
            if s["students_struggling"] > 0:
                recommendations.append(
                    f"По предмету «{s['subject']}» {s['students_struggling']} из {s['total_students']} "
                    f"студентов имеют средний балл ниже 60."
                )
        summary = f"Всего {len(all_students_data)} студентов, из них {len(weak_students)} нуждаются в помощи."

    return {
        "weak_students": weak_students[:20],
        "topic_stats": subject_stats_out,
        "subject_stats": subject_stats_out,
        "recommendations": recommendations,
        "summary": summary,
        "total_students": len(all_students_data),
        "students_needing_help": len(weak_students),
    }


# ============ ИНДИВИДУАЛЬНЫЕ ПЛАНЫ ============

@router.get("/plans", response_model=List[IndividualPlanResponse])
async def get_plans(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получение индивидуальных планов текущего студента."""
    from sqlalchemy.orm import selectinload
    
    result = await db.execute(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    )
    student_profile = result.scalar_one_or_none()
    if not student_profile:
        return []
    
    result = await db.execute(
        select(IndividualPlan)
        .options(selectinload(IndividualPlan.steps))
        .where(IndividualPlan.student_id == student_profile.id)
        .order_by(IndividualPlan.created_at.desc())
    )
    plans = result.scalars().all()
    return plans


@router.get("/plans/{plan_id}", response_model=IndividualPlanResponse)
async def get_plan(
    plan_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получение конкретного плана."""
    from sqlalchemy.orm import selectinload
    
    result = await db.execute(
        select(IndividualPlan)
        .options(selectinload(IndividualPlan.steps))
        .where(IndividualPlan.id == plan_id)
    )
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="План не найден")
    return plan


@router.patch("/plans/{plan_id}/steps/{step_id}")
async def update_plan_step(
    plan_id: int,
    step_id: int,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Обновление статуса шага плана."""
    from models.ai_learning import StepStatus
    
    result = await db.execute(
        select(PlanStep).where(PlanStep.id == step_id, PlanStep.plan_id == plan_id)
    )
    step = result.scalar_one_or_none()
    if not step:
        raise HTTPException(status_code=404, detail="Шаг не найден")
    
    new_status = data.get("status")
    if new_status:
        try:
            step.status = StepStatus(new_status)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Неверный статус: {new_status}")
        if new_status == "completed":
            from datetime import datetime
            step.completed_at = datetime.utcnow()
    
    await db.commit()
    
    # Recalculate plan progress
    result = await db.execute(
        select(PlanStep).where(PlanStep.plan_id == plan_id)
    )
    all_steps = result.scalars().all()
    if all_steps:
        completed = sum(1 for s in all_steps if s.status == StepStatus.COMPLETED)
        plan_result = await db.execute(
            select(IndividualPlan).where(IndividualPlan.id == plan_id)
        )
        plan = plan_result.scalar_one_or_none()
        if plan:
            plan.progress = round(completed / len(all_steps) * 100, 1)
            await db.commit()
    
    return {"status": "ok"}


@router.post("/plan/generate", response_model=GeneratePlanResponse)
async def generate_individual_plan(
    data: GeneratePlanRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Генерация индивидуального плана обучения через AI.
    Работает с профилем студента или без него.
    """
    # Получаем профиль студента (необязательно)
    from sqlalchemy.orm import selectinload
    from models.education import Subject, Specialization
    
    result = await db.execute(
        select(StudentProfile)
        .options(
            selectinload(StudentProfile.group).selectinload(Group.specialization)
        )
        .where(StudentProfile.user_id == current_user.id)
    )
    student_profile = result.scalar_one_or_none()

    # Получаем доступные курсы
    result = await db.execute(
        select(ExternalCourse).where(ExternalCourse.is_active == True).limit(20)
    )
    courses = result.scalars().all()

    courses_data = [
        {
            "id": c.id,
            "title": c.title,
            "platform": c.platform.value,
            "url": c.url,
            "level": c.level
        }
        for c in courses
    ]
    
    # Анализ успеваемости (если есть профиль)
    grades_data = []
    topic_stats = []
    weak_topics = []
    analysis = {"average_score": 0, "gpa": 0}
    student_info = {
        "name": current_user.full_name,
        "specialization": "Общая специальность",
        "course_year": 1,
        "gpa": 0
    }
    student_id_for_plan = None

    if student_profile:
        result = await db.execute(
            select(Grade)
            .options(selectinload(Grade.subject), selectinload(Grade.topic))
            .where(Grade.student_id == student_profile.id)
            .order_by(Grade.graded_at.asc())
        )
        grades = result.scalars().all()
        grades_data = [
            {
                "subject": g.subject.name if g.subject else f"subject {g.subject_id}",
                "topic": (g.topic.title or g.topic.name) if g.topic else "topic_not_set",
                "score": g.score,
                "max_score": g.max_score,
                "score_percent": _grade_percent(g.score, g.max_score),
            }
            for g in grades
        ]
        topic_stats = _group_grades_by_topic(grades)
        weak_topics = [
            {
                "topic": item["topic"],
                "subject": item["subject"],
                "average": item["average"],
            }
            for item in topic_stats
            if item["average"] < 75
        ]
        analysis = {
            "average_score": sum(g["score_percent"] for g in grades_data) / len(grades_data) if grades_data else 0,
            "gpa": student_profile.gpa,
            "topic_analysis": topic_stats,
            "weak_topics": weak_topics,
        }
        student_info = {
            "name": current_user.full_name,
            "specialization": student_profile.group.specialization.name if student_profile.group else "Неизвестно",
            "course_year": getattr(student_profile.current_course, 'value', 1),
            "gpa": student_profile.gpa
        }
        student_id_for_plan = student_profile.id
    
    target_goals = data.goals or data.focus_areas or ["Улучшить успеваемость"]
    topic_plan_context = _build_fallback_plan_payload(
        topic_stats,
        data.duration_weeks,
        courses_data,
    )
    if topic_stats:
        analysis = {
            **analysis,
            "topic_plan_context": topic_plan_context,
            "instruction": (
                "Составь маршрут восстановления именно по слабым темам и учебным неделям: "
                "микроурок, практика, мини-тест, повтор через 3 дня, контрольная точка. "
                "Не ограничивайся общими рекомендациями по предмету или списком курсов."
            ),
        }

    plan_data = await ai_analysis_service.generate_individual_plan(
        student_info, analysis, target_goals, courses_data
    )
    if "error" in plan_data or not plan_data.get("steps"):
        plan_data = topic_plan_context
    elif topic_stats:
        focus_names = [
            str(topic.get("topic", "")).lower()
            for topic in topic_stats
            if topic.get("average", 0) < 75 and topic.get("topic")
        ][:4]
        plan_text = " ".join(
            f"{step.get('title', '')} {step.get('description', '')}"
            for step in plan_data.get("steps", [])
        ).lower()
        if focus_names and not any(name and name in plan_text for name in focus_names):
            plan_data = topic_plan_context

    if topic_stats and not plan_data.get("focus_topics"):
        plan_data["focus_topics"] = topic_plan_context.get("focus_topics", [])
    if topic_stats and not plan_data.get("plan_description"):
        plan_data["plan_description"] = topic_plan_context.get("plan_description")
    
    # Создаем план в базе (только если есть профиль студента)
    from datetime import date, timedelta
    from models.ai_learning import PlanStatus, StepStatus

    today = date.today()

    def _step_deadline(step_data: Dict[str, Any]):
        try:
            deadline_day = int(step_data.get("deadline_day") or 0)
        except (TypeError, ValueError):
            deadline_day = 0
        return today + timedelta(days=max(1, deadline_day)) if deadline_day else None

    if not student_id_for_plan:
        # Возвращаем предварительный план без сохранения в БД
        preview_steps = []
        for i, step_data in enumerate(plan_data.get("steps", [])[:10]):
            preview_steps.append(PlanStepResponse(
                id=i + 1,
                order=i + 1,
                title=step_data.get("title", f"Шаг {i+1}"),
                description=step_data.get("description", ""),
                action_type=step_data.get("action_type", "study"),
                duration_minutes=step_data.get("duration_minutes", 60),
                resource_url=None,
                status=StepStatus.NOT_STARTED,
                deadline=_step_deadline(step_data),
            ))
        from datetime import datetime
        return GeneratePlanResponse(
            plan=IndividualPlanResponse(
                id=0,
                title=plan_data.get("plan_title", "Индивидуальный план"),
                description=plan_data.get("plan_description"),
                target_subject_id=None,
                target_score=None,
                status=PlanStatus.ACTIVE,
                progress=0,
                start_date=today,
                end_date=today + timedelta(weeks=data.duration_weeks),
                is_ai_generated=True,
                steps=preview_steps,
                created_at=datetime.utcnow()
            ),
            ai_recommendations=plan_data.get("tips", [])
        )

    plan = IndividualPlan(
        student_id=student_id_for_plan,
        title=plan_data.get("plan_title", "Индивидуальный план"),
        description=plan_data.get("plan_description"),
        status=PlanStatus.ACTIVE,
        is_ai_generated=True,
        ai_analysis_data=plan_data,
        start_date=today,
        end_date=today + timedelta(weeks=data.duration_weeks)
    )
    
    db.add(plan)
    await db.flush()
    
    # Создаем шаги плана
    for i, step_data in enumerate(plan_data.get("steps", [])[:20]):  # Максимум 20 шагов
        step = PlanStep(
            plan_id=plan.id,
            order=i + 1,
            title=step_data.get("title", f"Шаг {i+1}"),
            description=step_data.get("description", ""),
            action_type=step_data.get("action_type", "study"),
            duration_minutes=step_data.get("duration_minutes", 60),
            resource_url=step_data.get("resources", [None])[0] if step_data.get("resources") else None,
            status=StepStatus.NOT_STARTED,
            deadline=_step_deadline(step_data),
        )
        db.add(step)
    
    await db.commit()
    await db.refresh(plan)
    
    # Загружаем steps
    result = await db.execute(
        select(PlanStep).where(PlanStep.plan_id == plan.id).order_by(PlanStep.order)
    )
    steps = result.scalars().all()
    
    return GeneratePlanResponse(
        plan=IndividualPlanResponse(
            id=plan.id,
            title=plan.title,
            description=plan.description,
            target_subject_id=plan.target_subject_id,
            target_score=plan.target_score,
            status=plan.status,
            progress=plan.progress,
            start_date=plan.start_date,
            end_date=plan.end_date,
            is_ai_generated=plan.is_ai_generated,
            steps=steps,
            created_at=plan.created_at
        ),
        ai_recommendations=plan_data.get("tips", [])
    )


# ============ AI ЧАТ ============

@router.get("/chats", response_model=List[AIChatResponse])
async def get_ai_chats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получение списка AI чатов пользователя"""
    result = await db.execute(
        select(AIChat)
        .where(AIChat.user_id == current_user.id)
        .where(AIChat.is_active == True)
        .order_by(AIChat.updated_at.desc())
    )
    chats = result.scalars().all()
    return chats


@router.post("/chats", response_model=AIChatResponse)
async def create_ai_chat(
    data: AIChatCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Создание нового AI чата"""
    chat = AIChat(
        user_id=current_user.id,
        title=data.title,
        tool_type=data.tool_type,
        system_prompt=data.system_prompt
    )
    
    db.add(chat)
    await db.commit()
    await db.refresh(chat)
    
    return chat


@router.get("/chats/{chat_id}", response_model=AIChatDetailResponse)
async def get_ai_chat(
    chat_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получение AI чата с сообщениями"""
    result = await db.execute(
        select(AIChat)
        .where(AIChat.id == chat_id)
        .where(AIChat.user_id == current_user.id)
    )
    chat = result.scalar_one_or_none()
    
    if not chat:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Чат не найден"
        )
    
    result = await db.execute(
        select(AIMessageModel)
        .where(AIMessageModel.chat_id == chat_id)
        .order_by(AIMessageModel.created_at)
    )
    messages = result.scalars().all()
    
    return AIChatDetailResponse(
        id=chat.id,
        title=chat.title,
        tool_type=chat.tool_type,
        message_count=chat.message_count,
        tokens_used=chat.tokens_used,
        created_at=chat.created_at,
        updated_at=chat.updated_at,
        messages=messages,
        system_prompt=chat.system_prompt
    )


@router.post("/chats/{chat_id}/messages", response_model=AIMessageResponse)
async def send_ai_message(
    chat_id: int,
    data: AIMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Отправка сообщения в AI чат"""
    result = await db.execute(
        select(AIChat)
        .where(AIChat.id == chat_id)
        .where(AIChat.user_id == current_user.id)
    )
    chat = result.scalar_one_or_none()
    
    if not chat:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Чат не найден"
        )
    
    # Сохраняем сообщение пользователя (сразу, до запроса к AI)
    user_message = AIMessageModel(
        chat_id=chat_id,
        role="user",
        content=data.content,
        attachments=data.images
    )
    db.add(user_message)
    await db.commit()
    await db.refresh(user_message)
    
    # Получаем историю сообщений
    result = await db.execute(
        select(AIMessageModel)
        .where(AIMessageModel.chat_id == chat_id)
        .order_by(AIMessageModel.created_at)
        .limit(20)  # Последние 20 сообщений для контекста
    )
    history = result.scalars().all()
    
    # Формируем сообщения для AI
    messages = []
    if chat.system_prompt:
        messages.append(AIMessage(role="system", content=chat.system_prompt))
    else:
        messages.append(AIMessage(
            role="system",
            content="Ты - умный AI-ассистент образовательной платформы EduAI. "
                    "Помогаешь студентам и преподавателям с учебными вопросами, "
                    "объяснением тем, кодом и подготовкой к экзаменам. Отвечай на русском языке."
        ))
    
    for msg in history:
        messages.append(AIMessage(role=msg.role, content=msg.content))
    
    # Генерируем ответ
    response = await ai_service.generate(messages)
    
    ai_content = response.content if not response.error else (
        "Извините, произошла ошибка при генерации ответа. Попробуйте ещё раз."
    )
    
    # Сохраняем ответ AI
    ai_message = AIMessageModel(
        chat_id=chat_id,
        role="assistant",
        content=ai_content,
        tokens=response.tokens_used
    )
    db.add(ai_message)
    
    # Обновляем статистику чата
    chat.message_count += 2
    chat.tokens_used += response.tokens_used
    chat.updated_at = __import__('datetime').datetime.utcnow()
    
    # Логируем использование токенов
    from models.admin_models import TokenUsageLog
    token_log = TokenUsageLog(
        user_id=current_user.id,
        tokens_used=response.tokens_used,
        model=response.model,
        provider=response.provider.value,
        endpoint="ai_chat",
        latency_ms=response.latency_ms,
    )
    db.add(token_log)
    
    await db.commit()
    await db.refresh(ai_message)
    
    return ai_message


@router.delete("/chats/{chat_id}")
async def delete_ai_chat(
    chat_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Удаление AI чата"""
    result = await db.execute(
        select(AIChat)
        .where(AIChat.id == chat_id)
        .where(AIChat.user_id == current_user.id)
    )
    chat = result.scalar_one_or_none()
    
    if not chat:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Чат не найден"
        )
    
    chat.is_active = False
    await db.commit()
    
    return {"message": "Чат удален"}


# ============ AI ИНСТРУМЕНТЫ ============

@router.get("/tools", response_model=List[AIToolResponse])
async def get_ai_tools(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получение AI инструментов для специальности пользователя"""
    # Получаем профиль студента
    result = await db.execute(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    )
    student_profile = result.scalar_one_or_none()
    
    if not student_profile or not student_profile.group:
        # Возвращаем общие инструменты
        result = await db.execute(
            select(SpecializationAITool)
            .where(SpecializationAITool.is_active == True)
            .order_by(SpecializationAITool.display_order)
            .limit(10)
        )
    else:
        # Возвращаем инструменты для специальности
        result = await db.execute(
            select(SpecializationAITool)
            .where(SpecializationAITool.specialization_id == student_profile.group.specialization_id)
            .where(SpecializationAITool.is_active == True)
            .order_by(SpecializationAITool.display_order)
        )
    
    tools = result.scalars().all()
    return tools


@router.post("/tools/{tool_id}/use", response_model=AIToolUseResponse)
async def use_ai_tool(
    tool_id: int,
    data: AIToolUseRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Использование AI инструмента"""
    result = await db.execute(
        select(SpecializationAITool).where(SpecializationAITool.id == tool_id)
    )
    tool = result.scalar_one_or_none()
    
    if not tool:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Инструмент не найден"
        )
    
    start_time = time.time()
    
    # Формируем сообщения
    messages = [
        AIMessage(role="system", content=tool.system_prompt),
        AIMessage(role="user", content=data.prompt, images=data.images)
    ]
    
    # Генерируем ответ
    response = await ai_service.generate(
        messages,
        model=tool.preferred_model,
        **tool.parameters if tool.parameters else {}
    )
    
    processing_time = int((time.time() - start_time) * 1000)
    
    if response.error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Ошибка AI: {response.error}"
        )
    
    # Сохраняем историю использования
    usage = ToolUsageHistory(
        tool_id=tool_id,
        user_id=current_user.id,
        user_prompt=data.prompt,
        ai_response=response.content,
        uploaded_files=data.files,
        tokens_used=response.tokens_used,
        processing_time_ms=processing_time
    )
    db.add(usage)
    
    # Логируем использование токенов
    from models.admin_models import TokenUsageLog
    token_log = TokenUsageLog(
        user_id=current_user.id,
        tokens_used=response.tokens_used,
        model=response.model,
        provider=response.provider.value,
        endpoint="ai_tool",
        latency_ms=processing_time,
    )
    db.add(token_log)
    await db.commit()
    
    return AIToolUseResponse(
        response=response.content,
        tokens_used=response.tokens_used,
        processing_time_ms=processing_time
    )
