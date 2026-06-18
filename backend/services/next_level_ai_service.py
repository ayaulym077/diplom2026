"""
Next Level EduAI algorithms.

This module is intentionally separate from the existing AI service. It reads
the platform's real grades/plans/events and stores only the new interaction
state required for error maps, boss fights, debate, panic mode, digital twin
and Predictive SOS.
"""
from __future__ import annotations

import json
import math
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Iterable, Optional

import httpx
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import flag_modified

from config.settings import settings
from models.ai_learning import IndividualPlan, PlanStep, StepStatus
from models.education import (
    Grade,
    GradeType,
    Group,
    Schedule,
    StudentProfile,
    Subject,
    TeacherProfile,
    Topic,
)
from models.smart_learning import (
    BehaviorEvent,
    BossBattleSession,
    DebateSession,
    EarlyWarningAlert,
    IndependentWorkAssignment,
    IndependentWork,
    PanicSession,
    RiskSnapshot,
)
from models.user import User, UserRole


class NextLevelAIEngine:
    """Working algorithms behind the Next Level section in Individual Plan."""

    RISK_WEIGHTS = {
        "sessions_drop": 0.10,
        "error_rate_spike": 0.16,
        "session_length_drop": 0.08,
        "no_activity_2d": 0.11,
        "panic_triggers_up": 0.12,
        "battle_losses": 0.10,
        "debate_low": 0.09,
        "night_sessions_only": 0.06,
        "coverage_stalled": 0.08,
        "deadline_proximity": 0.07,
        "twin_forecast_drop": 0.08,
        "error_map_cluster": 0.15,
        "independent_missing": 0.12,
        "independent_low": 0.16,
    }

    @classmethod
    async def get_student_overview(cls, db: AsyncSession, user_id: int) -> dict[str, Any]:
        grades = await cls._grade_rows(db, user_id)
        topic_stats = cls._topic_stats(grades)
        behavior = await cls._behavior_events(db, user_id)
        risk = await cls._compute_risk(db, user_id, grades, topic_stats, behavior)
        twin = cls._build_digital_twin(grades, topic_stats, behavior, risk)
        error_map = cls._build_error_map(grades, topic_stats)
        primary = cls._primary_topic(topic_stats)
        panic = cls._panic_summary(behavior, primary)

        modules = [
            {"id": "error_map", "title": "Карта ошибок", "status": "ready", "count": len(error_map["weak_topics"])},
            {"id": "boss", "title": "Босс-файт", "status": "ready", "count": risk["signals"].get("battle_losses", 0)},
            {"id": "debate", "title": "Голосовой дебат", "status": "ready", "count": risk["signals"].get("debate_low", 0)},
            {"id": "panic", "title": "Антипаника", "status": "active" if panic["active"] else "ready", "count": panic["trigger_count"]},
            {"id": "twin", "title": "Цифровой двойник", "status": "ready", "count": twin["confidence"]},
            {"id": "sos", "title": "Predictive SOS", "status": risk["level"], "count": round(risk["score"] * 100)},
        ]

        return {
            "risk": risk,
            "error_map": error_map,
            "digital_twin": twin,
            "panic": panic,
            "primary_topic": primary,
            "modules": modules,
        }

    @classmethod
    async def record_behavior_events(
        cls,
        db: AsyncSession,
        user_id: int,
        events: Iterable[dict[str, Any]],
    ) -> dict[str, Any]:
        rows: list[BehaviorEvent] = []
        for event in events:
            event_type = str(event.get("event_type") or "").strip()
            if not event_type:
                continue
            rows.append(
                BehaviorEvent(
                    user_id=user_id,
                    event_type=event_type[:80],
                    source=str(event.get("source") or "platform")[:80],
                    page_url=event.get("page_url"),
                    subject_id=event.get("subject_id"),
                    topic_id=event.get("topic_id"),
                    plan_id=event.get("plan_id"),
                    step_id=event.get("step_id"),
                    session_id=event.get("session_id"),
                    value_float=event.get("value_float"),
                    event_metadata=event.get("metadata") or event.get("event_metadata") or {},
                )
            )
        if rows:
            db.add_all(rows)
            await db.commit()
        return {"saved": len(rows)}

    @classmethod
    async def check_panic(
        cls,
        db: AsyncSession,
        user_id: int,
        topic: Optional[str] = None,
        subject: Optional[str] = None,
    ) -> dict[str, Any]:
        overview = await cls.get_student_overview(db, user_id)
        target = topic or overview["primary_topic"].get("topic") or "текущая слабая тема"
        subj = subject or overview["primary_topic"].get("subject") or "предмет"
        context = cls._panic_context(overview)
        fallback = {
            "active": overview["panic"]["active"],
            "urgency": "high" if overview["risk"]["score"] >= 0.7 else "medium",
            "topic": target,
            "questions": cls._fallback_exam_questions(target, subj)[:3],
            "mode": [
                "Ответьте на 3 вопроса без открытия новых материалов.",
                "AI сравнит ответы с пробелами по оценкам и поведению.",
                "После ответа получите короткий план: что повторить, что решить, где проверить себя.",
            ],
            "reason": overview["panic"]["reason"],
        }
        prompt = (
            "Return JSON only. Generate emergency anti-panic mode for a student. "
            "Use grades, weak topics, behavior signals and forecast. "
            "Fields: active boolean, urgency string, topic string, reason string, "
            "questions array of exactly 3 concise key exam/control questions, mode array of 3 concrete actions."
        )
        payload = await cls._llm_json(
            prompt,
            f"Subject: {subj}\nTopic: {target}\nContext: {json.dumps(context, ensure_ascii=False)}",
            fallback,
        )
        questions = payload.get("questions") if isinstance(payload, dict) else None
        if not isinstance(questions, list) or len(questions) < 3:
            questions = fallback["questions"]
        questions = [str(q) for q in questions[:3]]

        session = PanicSession(
            user_id=user_id,
            subject=subj,
            topic=target,
            urgency=str(payload.get("urgency") or fallback["urgency"]),
            context=context,
            questions={"items": questions},
            answers={"items": []},
            status="active",
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)
        await cls.record_behavior_events(
            db,
            user_id,
            [{"event_type": "panic_session_started", "source": "next_level", "metadata": {"topic": target, "subject": subj}}],
        )
        payload.update({"session_id": session.id, "questions": questions, "context": context, "status": session.status})
        return payload

    @classmethod
    async def answer_panic(
        cls,
        db: AsyncSession,
        user_id: int,
        session_id: int,
        answers: list[str],
    ) -> dict[str, Any]:
        session = await cls._panic_session(db, user_id, session_id)
        clean_answers = [str(item).strip() for item in answers if str(item).strip()]
        questions = (session.questions or {}).get("items", [])
        paired = [
            {"question": questions[index] if index < len(questions) else f"Вопрос {index + 1}", "answer": answer}
            for index, answer in enumerate(clean_answers[:3])
        ]
        fallback = {
            "understanding": min(100, 35 + sum(len(a.split()) for a in clean_answers) * 4),
            "gaps": [f"Нужно точнее объяснить тему «{session.topic}» на примере."],
            "action_plan": [
                "15 минут: выписать правило и 2 типовые ошибки.",
                "20 минут: решить короткую практику без подсказок.",
                "5 минут: объяснить ответ вслух и перейти к Босс-карте.",
            ],
            "memory_note": f"Антипаника запомнила ответы по теме «{session.topic}».",
        }
        system = (
            "Return JSON only. Evaluate a student's 3 anti-panic answers. "
            "Use the stored context and produce: understanding number 0-100, gaps array, action_plan array of 3 short steps, memory_note string."
        )
        payload = await cls._llm_json(
            system,
            f"Topic: {session.topic}\nSubject: {session.subject}\nContext: {json.dumps(session.context or {}, ensure_ascii=False)}\nQA: {json.dumps(paired, ensure_ascii=False)}",
            fallback,
        )
        session.answers = {"items": paired}
        session.feedback = payload
        session.status = "completed"
        session.completed_at = datetime.utcnow()
        flag_modified(session, "answers")
        flag_modified(session, "feedback")
        await db.commit()
        await db.refresh(session)
        await cls.record_behavior_events(
            db,
            user_id,
            [{
                "event_type": "panic_session_completed",
                "source": "next_level",
                "value_float": float(payload.get("understanding") or 0) / 100,
                "metadata": {"topic": session.topic, "understanding": payload.get("understanding")},
            }],
        )
        return cls._panic_response(session)

    @classmethod
    async def start_boss(
        cls,
        db: AsyncSession,
        user_id: int,
        topic: str,
        subject: Optional[str] = None,
    ) -> dict[str, Any]:
        topic = (topic or "слабая тема").strip()
        subject = (subject or "предмет").strip()
        fallback = {"nodes": cls._fallback_boss_nodes(topic, subject)}
        system = (
            "Return JSON only. Create a mini game map for a weak academic topic. "
            "Use 6 nodes. Each node must be one of: fragment, quiz, draw. "
            "Schema: {\"nodes\":[{\"id\":\"n1\",\"kind\":\"fragment|quiz|draw\",\"title\":\"short\","
            "\"prompt\":\"task for student\",\"expected\":\"short expected idea\","
            "\"options\":[\"A\",\"B\",\"C\",\"D\"],\"correct_index\":0,\"x\":10,\"y\":60,\"damage\":18}]}"
        )
        payload = await cls._llm_json(system, f"Subject: {subject}\nTopic: {topic}", fallback)
        nodes = payload.get("nodes") if isinstance(payload, dict) else None
        if not isinstance(nodes, list) or not nodes:
            nodes = fallback["nodes"]
        nodes = cls._normalize_boss_nodes(nodes, topic, subject)
        game_map = {
            "boss": {"name": f"Босс: {topic}", "hp": 100, "max_hp": 100},
            "nodes": nodes,
            "current_node_id": nodes[0]["id"] if nodes else None,
            "completed_nodes": [],
            "map_title": f"{subject}: маршрут победы над пробелом",
        }

        session = BossBattleSession(
            user_id=user_id,
            subject=subject,
            topic=topic,
            hp=100,
            current_index=0,
            score=0.0,
            status="active",
            questions={
                "items": cls._boss_nodes_to_questions(nodes),
                "game_map": game_map,
            },
            answers={"items": [], "node_actions": []},
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)
        await cls.record_behavior_events(
            db,
            user_id,
            [{"event_type": "boss_started", "source": "next_level", "metadata": {"topic": topic, "subject": subject}}],
        )
        return cls._boss_response(session)

    @classmethod
    async def boss_action(
        cls,
        db: AsyncSession,
        user_id: int,
        session_id: int,
        node_id: str,
        answer_text: Optional[str] = None,
        answer_index: Optional[int] = None,
    ) -> dict[str, Any]:
        session = await cls._boss_session(db, user_id, session_id)
        if session.status != "active":
            return cls._boss_response(session, completed=True)

        data = session.questions or {}
        game_map = data.get("game_map") or {}
        nodes = game_map.get("nodes") or []
        node = next((item for item in nodes if item.get("id") == node_id), None)
        if not node:
            node = next((item for item in nodes if item.get("status") != "completed"), None)
        if not node:
            session.status = "won"
            session.completed_at = datetime.utcnow()
            await db.commit()
            await db.refresh(session)
            return cls._boss_response(session, completed=True)

        correct, explanation = await cls._score_boss_node(node, answer_text, answer_index)
        damage = int(node.get("damage") or 16)
        if correct:
            node["status"] = "completed"
            session.hp = max(0, session.hp - damage)
            session.score = min(100, session.score + damage)
        else:
            node["status"] = "retry"
            session.hp = min(100, session.hp + 4)

        completed_ids = [item.get("id") for item in nodes if item.get("status") == "completed"]
        next_node = next((item for item in nodes if item.get("status") not in {"completed"}), None)
        if next_node and next_node.get("status") == "locked":
            next_node["status"] = "active"
        game_map["nodes"] = nodes
        game_map["completed_nodes"] = completed_ids
        game_map["current_node_id"] = next_node.get("id") if next_node else None
        game_map["boss"] = {"name": f"Босс: {session.topic}", "hp": session.hp, "max_hp": 100}
        data["game_map"] = game_map
        session.questions = data
        actions = (session.answers or {}).get("node_actions", [])
        actions.append(
            {
                "node_id": node.get("id"),
                "kind": node.get("kind"),
                "answer": answer_text,
                "answer_index": answer_index,
                "correct": correct,
                "damage": damage if correct else 0,
                "explanation": explanation,
                "answered_at": datetime.utcnow().isoformat(),
            }
        )
        session.answers = {**(session.answers or {}), "node_actions": actions}
        session.current_index = len(completed_ids)
        flag_modified(session, "questions")
        flag_modified(session, "answers")

        if session.hp <= 0 or len(completed_ids) >= len(nodes):
            session.hp = 0
            session.status = "won"
            session.completed_at = datetime.utcnow()

        await db.commit()
        await db.refresh(session)
        await cls.record_behavior_events(
            db,
            user_id,
            [{
                "event_type": "boss_node_completed" if correct else "boss_node_failed",
                "source": "next_level",
                "value_float": 1.0 if correct else 0.0,
                "metadata": {"topic": session.topic, "node_id": node.get("id"), "kind": node.get("kind")},
            }],
        )
        response = cls._boss_response(session)
        response["last_result"] = {"correct": correct, "explanation": explanation, "node_id": node.get("id")}
        return response

    @classmethod
    async def answer_boss(
        cls,
        db: AsyncSession,
        user_id: int,
        session_id: int,
        answer_index: int,
    ) -> dict[str, Any]:
        session = await cls._boss_session(db, user_id, session_id)
        questions = (session.questions or {}).get("items", [])
        if session.status != "active" or session.current_index >= len(questions):
            return cls._boss_response(session, completed=True)

        question = questions[session.current_index]
        correct_index = int(question.get("correct_index", 0))
        is_correct = int(answer_index) == correct_index
        answers = (session.answers or {}).get("items", [])
        answers.append(
            {
                "question_index": session.current_index,
                "answer_index": int(answer_index),
                "correct": is_correct,
                "answered_at": datetime.utcnow().isoformat(),
            }
        )
        session.answers = {"items": answers}
        session.current_index += 1
        if is_correct:
            session.hp = max(0, session.hp - 20)
            session.score += 20
        elif len(answers) >= 3:
            session.hp = min(100, session.hp + 5)

        if session.hp <= 0:
            session.status = "won"
            session.completed_at = datetime.utcnow()
        elif session.current_index >= len(questions):
            session.status = "won" if session.score >= 60 else "lost"
            session.completed_at = datetime.utcnow()

        await db.commit()
        await db.refresh(session)
        await cls.record_behavior_events(
            db,
            user_id,
            [
                {
                    "event_type": "boss_answer",
                    "source": "next_level",
                    "value_float": 1.0 if is_correct else 0.0,
                    "metadata": {"topic": session.topic, "correct": is_correct},
                }
            ],
        )
        response = cls._boss_response(session)
        response["last_result"] = {
            "correct": is_correct,
            "correct_index": correct_index,
            "explanation": question.get("explanation", "Разберите правило и попробуйте следующий вопрос."),
        }
        return response

    @classmethod
    async def start_debate(
        cls,
        db: AsyncSession,
        user_id: int,
        topic: str,
        thesis: str,
        subject: Optional[str] = None,
    ) -> dict[str, Any]:
        topic = (topic or "слабая тема").strip()
        subject = (subject or "предмет").strip()
        thesis = (thesis or "").strip()
        if len(thesis) < 10:
            thesis = f"Я объясняю тему: {topic}"

        fallback = {"questions": cls._fallback_debate_questions(topic)}
        system = (
            "Return JSON only. You are a skeptical professor. "
            "Read student's thesis and return exactly 3 challenging questions. "
            "Schema: {\"questions\":[\"question1\",\"question2\",\"question3\"]}"
        )
        payload = await cls._llm_json(system, f"Subject: {subject}\nTopic: {topic}\nStudent thesis: {thesis}", fallback)
        questions = payload.get("questions") if isinstance(payload, dict) else None
        if not isinstance(questions, list) or not questions:
            questions = fallback["questions"]

        session = DebateSession(
            user_id=user_id,
            subject=subject,
            topic=topic,
            thesis=thesis,
            questions={"items": [str(q) for q in questions[:3]]},
            answers={"items": []},
            status="active",
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)
        await cls.record_behavior_events(
            db,
            user_id,
            [{"event_type": "debate_started", "source": "next_level", "metadata": {"topic": topic, "subject": subject}}],
        )
        return cls._debate_response(session)

    @classmethod
    async def answer_debate(
        cls,
        db: AsyncSession,
        user_id: int,
        session_id: int,
        answer: str,
    ) -> dict[str, Any]:
        session = await cls._debate_session(db, user_id, session_id)
        questions = (session.questions or {}).get("items", [])
        answers = (session.answers or {}).get("items", [])
        if session.status != "active" or len(answers) >= len(questions):
            return cls._debate_response(session)

        answer = (answer or "").strip()
        answers.append({"question_index": len(answers), "answer": answer, "answered_at": datetime.utcnow().isoformat()})
        session.answers = {"items": answers}

        if len(answers) >= len(questions):
            score, feedback = await cls._score_debate(session)
            session.score = score
            session.feedback = feedback
            session.status = "completed"
            session.completed_at = datetime.utcnow()

        await db.commit()
        await db.refresh(session)
        await cls.record_behavior_events(
            db,
            user_id,
            [
                {
                    "event_type": "debate_answer",
                    "source": "next_level",
                    "value_float": session.score if session.status == "completed" else None,
                    "metadata": {"topic": session.topic, "completed": session.status == "completed"},
                }
            ],
        )
        return cls._debate_response(session)

    @classmethod
    async def evaluate_sos(cls, db: AsyncSession, user_id: int) -> dict[str, Any]:
        overview = await cls.get_student_overview(db, user_id)
        risk = overview["risk"]
        weak_topics = overview["error_map"]["weak_topics"][:5]
        recovery_plan = cls._seven_day_plan(weak_topics, risk)

        snapshot = RiskSnapshot(
            user_id=user_id,
            risk_score=risk["score"],
            risk_level=risk["level"],
            signals=risk["signals"],
            weak_topics={"items": weak_topics},
            recommendations={"items": recovery_plan},
        )
        db.add(snapshot)

        if risk["score"] >= 0.45:
            recent_alert = await db.scalar(
                select(EarlyWarningAlert)
                .where(EarlyWarningAlert.user_id == user_id)
                .where(EarlyWarningAlert.alert_type == "predictive_sos")
                .where(EarlyWarningAlert.is_resolved == False)  # noqa: E712
                .where(EarlyWarningAlert.created_at >= datetime.utcnow() - timedelta(hours=24))
            )
            if not recent_alert:
                db.add(
                    EarlyWarningAlert(
                        user_id=user_id,
                        alert_type="predictive_sos",
                        severity="critical" if risk["score"] >= 0.7 else "high",
                        title="Predictive SOS: риск снижения успеваемости",
                        description="EduAI обнаружил риск по оценкам, активности и слабым темам до фактического провала.",
                        recommendation=recovery_plan[0]["task"] if recovery_plan else "Начать с самой слабой темы.",
                        risk_score=round(risk["score"] * 100, 1),
                        alert_metadata={"signals": risk["signals"], "weak_topics": weak_topics},
                    )
                )

        await db.commit()
        return {"risk": risk, "weak_topics": weak_topics, "recovery_plan": recovery_plan}

    @classmethod
    async def create_independent_work_assignment(
        cls,
        db: AsyncSession,
        current_user: User,
        group_id: int,
        subject_id: int,
        work_type: str = "rk1",
        title: Optional[str] = None,
        instructions: Optional[str] = None,
        due_at: Optional[datetime] = None,
    ) -> dict[str, Any]:
        from fastapi import HTTPException

        work_type = (work_type or "rk1").strip().lower()
        week_number = 15 if work_type == "rk2" else 7
        group = await db.scalar(select(Group).where(Group.id == group_id))
        subject = await db.scalar(select(Subject).where(Subject.id == subject_id))
        if not group or not subject:
            raise HTTPException(status_code=404, detail="Group or subject not found")

        admin_scope = current_user.role in {
            UserRole.SUPER_ADMIN,
            UserRole.ADMIN,
            UserRole.DEAN,
            UserRole.DEPARTMENT_HEAD,
        }
        if not admin_scope:
            group_ids = await cls._visible_group_ids(db, current_user)
            if group_id not in group_ids:
                raise HTTPException(status_code=403, detail="Group is not available for this teacher")

        teacher = await db.scalar(select(TeacherProfile).where(TeacherProfile.user_id == current_user.id))
        assignment = IndependentWorkAssignment(
            teacher_id=teacher.id if teacher else None,
            group_id=group_id,
            subject_id=subject_id,
            title=(title or f"{work_type.upper()} - {subject.name}").strip()[:255],
            work_type=work_type,
            week_number=week_number,
            instructions=(instructions or "").strip() or None,
            due_at=due_at or (datetime.utcnow() + timedelta(days=7)),
            status="open",
        )
        db.add(assignment)
        await db.commit()
        await db.refresh(assignment)
        return await cls._independent_assignment_response(db, assignment)

    @classmethod
    async def list_independent_work_assignments(
        cls,
        db: AsyncSession,
        current_user: User,
        staff_scope: bool = False,
    ) -> list[dict[str, Any]]:
        if staff_scope:
            query = (
                select(IndependentWorkAssignment)
                .order_by(desc(IndependentWorkAssignment.created_at))
                .limit(80)
            )
            if current_user.role not in {UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEAN, UserRole.DEPARTMENT_HEAD}:
                group_ids = await cls._visible_group_ids(db, current_user)
                query = query.where(IndependentWorkAssignment.group_id.in_(group_ids)) if group_ids else query.where(IndependentWorkAssignment.id == -1)
            rows = (await db.execute(query)).scalars().all()
            return [await cls._independent_assignment_response(db, item, include_submissions=True) for item in rows]

        profile = await db.scalar(select(StudentProfile).where(StudentProfile.user_id == current_user.id))
        if not profile or not profile.group_id:
            return []
        rows = (
            await db.execute(
                select(IndependentWorkAssignment)
                .where(IndependentWorkAssignment.group_id == profile.group_id)
                .where(IndependentWorkAssignment.status == "open")
                .order_by(desc(IndependentWorkAssignment.created_at))
            )
        ).scalars().all()
        return [await cls._independent_assignment_response(db, item, user_id=current_user.id) for item in rows]

    @classmethod
    async def submit_independent_work(
        cls,
        db: AsyncSession,
        user_id: int,
        title: str,
        work_type: str = "rk1",
        subject_id: Optional[int] = None,
        content_text: Optional[str] = None,
        file_path: Optional[str] = None,
        original_filename: Optional[str] = None,
        assignment_id: Optional[int] = None,
    ) -> dict[str, Any]:
        from fastapi import HTTPException

        title = (title or "Самостоятельная работа").strip()[:255]
        work_type = (work_type or "rk1").strip().lower()[:40]
        content_text = (content_text or "").strip()
        assignment = None
        if assignment_id:
            assignment = await db.scalar(select(IndependentWorkAssignment).where(IndependentWorkAssignment.id == assignment_id))
            if not assignment or assignment.status != "open":
                raise HTTPException(status_code=404, detail="Independent work assignment is not open")
            profile = await db.scalar(select(StudentProfile).where(StudentProfile.user_id == user_id))
            if not profile or profile.group_id != assignment.group_id:
                raise HTTPException(status_code=403, detail="This assignment is not available for the student")
            title = assignment.title
            work_type = assignment.work_type
            subject_id = assignment.subject_id
        subject = None
        if subject_id:
            subject = await db.scalar(select(Subject).where(Subject.id == subject_id))

        feedback = await cls._review_independent_work(
            subject.name if subject else "предмет",
            title,
            work_type,
            content_text,
            original_filename,
        )
        work = None
        if assignment_id:
            work = await db.scalar(
                select(IndependentWork)
                .where(IndependentWork.assignment_id == assignment_id)
                .where(IndependentWork.user_id == user_id)
            )
            if work and work.status in {"accepted", "graded", "zero"}:
                raise HTTPException(status_code=400, detail="This work is already closed by teacher")
        if not work:
            work = IndependentWork(user_id=user_id, assignment_id=assignment_id)
            db.add(work)
        work.subject_id = subject_id
        work.title = title
        work.work_type = work_type
        work.content_text = content_text[:20000] if content_text else None
        work.file_path = file_path
        work.original_filename = original_filename
        work.ai_score = feedback.get("score")
        work.ai_feedback = feedback
        work.status = "ai_reviewed" if feedback.get("score") is not None else "submitted"
        await db.commit()
        await db.refresh(work)
        await cls.record_behavior_events(
            db,
            user_id,
            [{
                "event_type": "independent_work_submitted",
                "source": "next_level",
                "value_float": float(feedback.get("score") or 0) / 100,
                "metadata": {"work_id": work.id, "work_type": work.work_type, "subject_id": subject_id},
            }],
        )
        return cls._independent_work_response(work, subject, assignment=assignment)

    @classmethod
    async def list_independent_works(
        cls,
        db: AsyncSession,
        current_user: User,
        staff_scope: bool = False,
    ) -> list[dict[str, Any]]:
        if staff_scope:
            query = (
                select(IndependentWork, User, Subject)
                .join(User, IndependentWork.user_id == User.id)
                .outerjoin(Subject, IndependentWork.subject_id == Subject.id)
                .order_by(desc(IndependentWork.created_at))
                .limit(120)
            )
            if current_user.role not in {UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEAN, UserRole.DEPARTMENT_HEAD}:
                group_ids = await cls._visible_group_ids(db, current_user)
                if group_ids:
                    query = (
                        query.join(StudentProfile, StudentProfile.user_id == User.id)
                        .where(StudentProfile.group_id.in_(group_ids))
                    )
                else:
                    query = query.where(IndependentWork.id == -1)
            rows = (await db.execute(query)).all()
            return [cls._independent_work_response(work, subject, student=user) for work, user, subject in rows]

        rows = (
            await db.execute(
                select(IndependentWork, Subject)
                .outerjoin(Subject, IndependentWork.subject_id == Subject.id)
                .where(IndependentWork.user_id == current_user.id)
                .order_by(desc(IndependentWork.created_at))
            )
        ).all()
        return [cls._independent_work_response(work, subject) for work, subject in rows]

    @classmethod
    async def grade_independent_work(
        cls,
        db: AsyncSession,
        current_user: User,
        work_id: int,
        score: Optional[float] = None,
        comment: Optional[str] = None,
        status: str = "graded",
    ) -> dict[str, Any]:
        work = await db.scalar(select(IndependentWork).where(IndependentWork.id == work_id))
        if not work:
            from fastapi import HTTPException

            raise HTTPException(status_code=404, detail="Independent work not found")
        status = (status or "graded").strip().lower()
        if status in {"accepted", "graded"} and not (work.content_text or work.original_filename or work.file_path):
            from fastapi import HTTPException

            raise HTTPException(status_code=400, detail="Cannot accept an empty submission")
        teacher = await db.scalar(select(TeacherProfile).where(TeacherProfile.user_id == current_user.id))
        if teacher:
            work.teacher_id = teacher.id
        if status in {"accepted", "graded"}:
            score_value = score if score is not None else work.ai_score
            work.teacher_score = max(0.0, min(100.0, float(score_value or 0)))
        elif status == "needs_revision":
            work.teacher_score = None
        else:
            work.teacher_score = max(0.0, min(100.0, float(score or 0)))
        work.teacher_comment = comment
        work.status = "accepted" if status == "graded" else status
        await db.commit()
        subject = await db.scalar(select(Subject).where(Subject.id == work.subject_id)) if work.subject_id else None
        return cls._independent_work_response(work, subject)

    @classmethod
    async def close_independent_work_assignment(
        cls,
        db: AsyncSession,
        current_user: User,
        assignment_id: int,
    ) -> dict[str, Any]:
        from fastapi import HTTPException

        assignment = await db.scalar(
            select(IndependentWorkAssignment).where(IndependentWorkAssignment.id == assignment_id)
        )
        if not assignment:
            raise HTTPException(status_code=404, detail="Assignment not found")
        await cls._ensure_assignment_access(db, current_user, assignment)

        existing_ids = set(
            (
                await db.execute(
                    select(IndependentWork.user_id).where(IndependentWork.assignment_id == assignment.id)
                )
            ).scalars().all()
        )
        students = (
            await db.execute(
                select(StudentProfile.user_id)
                .where(StudentProfile.group_id == assignment.group_id)
                .where(StudentProfile.is_active == True)  # noqa: E712
            )
        ).scalars().all()
        teacher = await db.scalar(select(TeacherProfile).where(TeacherProfile.user_id == current_user.id))
        for user_id in students:
            if user_id in existing_ids:
                continue
            db.add(
                IndependentWork(
                    user_id=int(user_id),
                    assignment_id=assignment.id,
                    subject_id=assignment.subject_id,
                    teacher_id=teacher.id if teacher else assignment.teacher_id,
                    title=assignment.title,
                    work_type=assignment.work_type,
                    teacher_score=0,
                    teacher_comment="Работа не загружена в срок.",
                    status="zero",
                )
            )
        assignment.status = "closed"
        await db.commit()
        await db.refresh(assignment)
        return await cls._independent_assignment_response(db, assignment, include_submissions=True)

    @classmethod
    async def staff_overview(cls, db: AsyncSession, current_user: User, admin_scope: bool = False) -> dict[str, Any]:
        query = (
            select(StudentProfile, User, Group)
            .join(User, StudentProfile.user_id == User.id)
            .outerjoin(Group, StudentProfile.group_id == Group.id)
            .where(StudentProfile.is_active == True)  # noqa: E712
            .order_by(Group.name, User.last_name, User.first_name)
        )

        if not admin_scope and current_user.role not in {UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEAN, UserRole.DEPARTMENT_HEAD}:
            group_ids = await cls._visible_group_ids(db, current_user)
            if group_ids:
                query = query.where(StudentProfile.group_id.in_(group_ids))
            else:
                query = query.where(StudentProfile.id == -1)

        rows = (await db.execute(query.limit(120))).all()
        students: list[dict[str, Any]] = []
        critical = 0
        warning = 0
        total_score = 0.0
        for profile, user, group in rows:
            overview = await cls.get_student_overview(db, user.id)
            risk = overview["risk"]
            primary = overview["primary_topic"]
            if risk["level"] == "critical":
                critical += 1
            elif risk["level"] == "warning":
                warning += 1
            total_score += risk["score"]
            students.append(
                {
                    "user_id": user.id,
                    "student_profile_id": profile.id,
                    "name": user.full_name,
                    "group": group.name if group else None,
                    "gpa": profile.gpa,
                    "risk": risk,
                    "primary_topic": primary,
                    "forecast": overview["digital_twin"],
                    "weak_count": len(overview["error_map"]["weak_topics"]),
                }
            )

        count = len(students)
        return {
            "summary": {
                "students": count,
                "critical": critical,
                "warning": warning,
                "avg_risk": round((total_score / count) * 100, 1) if count else 0,
            },
            "students": students,
        }

    @classmethod
    async def _visible_group_ids(cls, db: AsyncSession, current_user: User) -> list[int]:
        ids: set[int] = set()
        curated = await db.execute(select(Group.id).where(Group.curator_id == current_user.id))
        ids.update(int(row[0]) for row in curated.all())

        teacher = await db.scalar(select(TeacherProfile).where(TeacherProfile.user_id == current_user.id))
        if teacher:
            scheduled = await db.execute(select(Schedule.group_id).where(Schedule.teacher_id == teacher.id))
            ids.update(int(row[0]) for row in scheduled.all())
        return sorted(ids)

    @classmethod
    async def _ensure_assignment_access(
        cls,
        db: AsyncSession,
        current_user: User,
        assignment: IndependentWorkAssignment,
    ) -> None:
        from fastapi import HTTPException

        if current_user.role in {UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEAN, UserRole.DEPARTMENT_HEAD}:
            return
        group_ids = await cls._visible_group_ids(db, current_user)
        if assignment.group_id not in group_ids:
            raise HTTPException(status_code=403, detail="Assignment is not available for this teacher")

    @classmethod
    async def _grade_rows(cls, db: AsyncSession, user_id: int) -> list[tuple[Grade, Subject, Optional[Topic]]]:
        result = await db.execute(
            select(Grade, Subject, Topic)
            .join(StudentProfile, Grade.student_id == StudentProfile.id)
            .join(Subject, Grade.subject_id == Subject.id)
            .outerjoin(Topic, Grade.topic_id == Topic.id)
            .where(StudentProfile.user_id == user_id)
            .order_by(Grade.graded_at)
        )
        return list(result.all())

    @classmethod
    async def _behavior_events(cls, db: AsyncSession, user_id: int, days: int = 21) -> list[BehaviorEvent]:
        result = await db.execute(
            select(BehaviorEvent)
            .where(BehaviorEvent.user_id == user_id)
            .where(BehaviorEvent.created_at >= datetime.utcnow() - timedelta(days=days))
            .order_by(desc(BehaviorEvent.created_at))
            .limit(500)
        )
        return list(result.scalars().all())

    @staticmethod
    def _topic_stats(rows: list[tuple[Grade, Subject, Optional[Topic]]]) -> list[dict[str, Any]]:
        buckets: dict[tuple[int, Optional[int]], dict[str, Any]] = {}
        for grade, subject, topic in rows:
            key = (subject.id, topic.id if topic else None)
            if key not in buckets:
                buckets[key] = {
                    "subject_id": subject.id,
                    "subject": subject.name,
                    "topic_id": topic.id if topic else None,
                    "topic": topic.display_name if topic else "Без темы",
                    "scores": [],
                    "weeks": [],
                    "errors": 0,
                }
            percent = (grade.score / (grade.max_score or 100)) * 100
            buckets[key]["scores"].append(percent)
            if grade.week_number:
                buckets[key]["weeks"].append(grade.week_number)
            if percent < 65:
                buckets[key]["errors"] += 1

        stats = []
        for item in buckets.values():
            scores = item.pop("scores")
            avg = sum(scores) / len(scores) if scores else 0
            first = scores[0] if scores else 0
            last = scores[-1] if scores else 0
            item.update(
                {
                    "average": round(avg, 1),
                    "count": len(scores),
                    "trend": round(last - first, 1),
                    "is_weak": avg < 65,
                    "is_strong": avg >= 85,
                    "lowest_score": round(min(scores), 1) if scores else 0,
                }
            )
            stats.append(item)
        return sorted(stats, key=lambda x: (x["average"], -x["count"]))

    @classmethod
    async def _compute_risk(
        cls,
        db: AsyncSession,
        user_id: int,
        grades: list[tuple[Grade, Subject, Optional[Topic]]],
        topic_stats: list[dict[str, Any]],
        behavior: list[BehaviorEvent],
    ) -> dict[str, Any]:
        signals: dict[str, int] = {}
        scores = [(g.score / (g.max_score or 100)) * 100 for g, _, _ in grades]
        weak = [t for t in topic_stats if t["is_weak"]]

        recent_scores = scores[-5:]
        previous_scores = scores[-10:-5]
        if recent_scores and previous_scores and (sum(recent_scores) / len(recent_scores)) < (sum(previous_scores) / len(previous_scores)) - 10:
            signals["error_rate_spike"] = 1
        if weak:
            signals["error_map_cluster"] = 1 if len(weak) >= 2 else 0
        if scores and sum(scores) / len(scores) < 65:
            signals["twin_forecast_drop"] = 1

        event_counts = Counter(e.event_type for e in behavior)
        last_event = behavior[0].created_at if behavior else None
        if not last_event or last_event < datetime.utcnow() - timedelta(days=2):
            signals["no_activity_2d"] = 1
        if event_counts.get("panic_trigger", 0) + event_counts.get("reread", 0) >= 3:
            signals["panic_triggers_up"] = 1
        if event_counts.get("session_short", 0) >= 2:
            signals["session_length_drop"] = 1
        night_events = [e for e in behavior if e.created_at.hour <= 5 or e.created_at.hour >= 23]
        if behavior and len(night_events) / max(len(behavior), 1) > 0.7:
            signals["night_sessions_only"] = 1
        if event_counts.get("plan_view", 0) == 0 and event_counts.get("step_completed", 0) == 0 and weak:
            signals["coverage_stalled"] = 1

        recent_losses = await db.scalar(
            select(func.count(BossBattleSession.id))
            .where(BossBattleSession.user_id == user_id)
            .where(BossBattleSession.status == "lost")
            .where(BossBattleSession.created_at >= datetime.utcnow() - timedelta(days=14))
        )
        if recent_losses and recent_losses >= 2:
            signals["battle_losses"] = 1

        low_debates = await db.scalar(
            select(func.count(DebateSession.id))
            .where(DebateSession.user_id == user_id)
            .where(DebateSession.status == "completed")
            .where(DebateSession.score < 0.45)
            .where(DebateSession.created_at >= datetime.utcnow() - timedelta(days=14))
        )
        if low_debates:
            signals["debate_low"] = 1

        independent_rows = (
            await db.execute(
                select(IndependentWork)
                .where(IndependentWork.user_id == user_id)
                .where(IndependentWork.created_at >= datetime.utcnow() - timedelta(days=45))
                .order_by(desc(IndependentWork.created_at))
                .limit(10)
            )
        ).scalars().all()
        if weak and not independent_rows:
            signals["independent_missing"] = 1
        independent_scores = [
            float(work.teacher_score if work.teacher_score is not None else work.ai_score)
            for work in independent_rows
            if (work.teacher_score is not None or work.ai_score is not None)
        ]
        if independent_scores and sum(independent_scores) / len(independent_scores) < 65:
            signals["independent_low"] = 1

        upcoming = await db.scalar(
            select(func.count(PlanStep.id))
            .join(IndividualPlan, PlanStep.plan_id == IndividualPlan.id)
            .join(StudentProfile, IndividualPlan.student_id == StudentProfile.id)
            .where(StudentProfile.user_id == user_id)
            .where(PlanStep.deadline != None)  # noqa: E711
            .where(PlanStep.status != StepStatus.COMPLETED)
        )
        if upcoming:
            signals["deadline_proximity"] = 1

        score = sum(cls.RISK_WEIGHTS.get(key, 0.05) * value for key, value in signals.items())
        score = min(1.0, round(score, 3))
        level = "critical" if score >= 0.7 else "warning" if score >= 0.45 else "ok"
        recommendations = cls._risk_recommendations(signals, weak)
        return {"score": score, "level": level, "signals": signals, "recommendations": recommendations}

    @staticmethod
    def _build_error_map(
        rows: list[tuple[Grade, Subject, Optional[Topic]]],
        topic_stats: list[dict[str, Any]],
    ) -> dict[str, Any]:
        weak_topics = [t for t in topic_stats if t["average"] < 75][:8]
        timeline = []
        for grade, subject, topic in rows[-30:]:
            percent = round((grade.score / (grade.max_score or 100)) * 100, 1)
            if percent < 75:
                timeline.append(
                    {
                        "week": grade.week_number,
                        "score": percent,
                        "subject": subject.name,
                        "topic": topic.display_name if topic else "Без темы",
                        "reason": "низкая оценка" if percent < 65 else "зона риска",
                    }
                )
        clusters = []
        by_subject: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for item in weak_topics:
            by_subject[item["subject"]].append(item)
        for subject, items in by_subject.items():
            clusters.append(
                {
                    "subject": subject,
                    "count": len(items),
                    "avg": round(sum(i["average"] for i in items) / len(items), 1),
                    "topics": [i["topic"] for i in items[:4]],
                    "fix": f"Начать с темы «{items[0]['topic']}» и проверить себя через Босс-файт.",
                }
            )
        visual_steps = []
        for index, item in enumerate((weak_topics or topic_stats)[:7]):
            severity = "critical" if item["average"] < 50 else "warning" if item["average"] < 75 else "ok"
            visual_steps.append(
                {
                    "index": index + 1,
                    "subject": item["subject"],
                    "topic": item["topic"],
                    "score": item["average"],
                    "height": max(18, min(90, 100 - item["average"])),
                    "severity": severity,
                    "fall_reason": "низкий балл и повторяющийся пробел" if severity == "critical" else "тема проседает относительно остальных",
                }
            )
        return {"weak_topics": weak_topics, "timeline": timeline, "clusters": clusters, "visual_steps": visual_steps}

    @staticmethod
    def _build_digital_twin(
        grades: list[tuple[Grade, Subject, Optional[Topic]]],
        topic_stats: list[dict[str, Any]],
        behavior: list[BehaviorEvent],
        risk: dict[str, Any],
    ) -> dict[str, Any]:
        scores = [(g.score / (g.max_score or 100)) * 100 for g, _, _ in grades]
        avg = sum(scores) / len(scores) if scores else 70
        recent = sum(scores[-5:]) / len(scores[-5:]) if scores[-5:] else avg
        risk_penalty = risk["score"] * 18
        current_forecast = max(0, min(100, recent - risk_penalty))
        improvement = 8 + min(12, len([t for t in topic_stats if t["is_weak"]]) * 2)
        improved_forecast = max(current_forecast, min(100, current_forecast + improvement))

        hour_counter = Counter(e.created_at.hour for e in behavior)
        peak_hour = hour_counter.most_common(1)[0][0] if hour_counter else None
        if peak_hour is None:
            energy_peak = "данных мало"
        elif 6 <= peak_hour < 12:
            energy_peak = "утро"
        elif 12 <= peak_hour < 18:
            energy_peak = "день"
        elif 18 <= peak_hour < 23:
            energy_peak = "вечер"
        else:
            energy_peak = "ночь"
        style = "практика" if any(e.event_type.startswith("boss") for e in behavior) else "чтение + короткие проверки"
        confidence = min(100, 30 + len(scores) * 2 + len(behavior))
        weak_count = len([t for t in topic_stats if t["is_weak"]])
        student_progress = max(0, min(100, int(current_forecast)))
        twin_progress = max(student_progress, min(100, student_progress + int(improvement)))
        daily_tracks = [
            {"day": "Сегодня", "student": student_progress, "twin": min(100, twin_progress), "task": "закрыть 1 слабый узел"},
            {"day": "3 дня", "student": max(0, student_progress + 4 - weak_count), "twin": min(100, twin_progress + 8), "task": "повтор + мини-проверка"},
            {"day": "7 дней", "student": max(0, student_progress + 7 - weak_count), "twin": min(100, twin_progress + 14), "task": "босс-карта + дебат"},
        ]
        return {
            "current_forecast": round(current_forecast, 1),
            "improved_forecast": round(improved_forecast, 1),
            "gap": round(improved_forecast - current_forecast, 1),
            "energy_peak": energy_peak,
            "study_style": style,
            "confidence": int(confidence),
            "student_progress": student_progress,
            "twin_progress": twin_progress,
            "daily_tracks": daily_tracks,
        }

    @staticmethod
    def _primary_topic(topic_stats: list[dict[str, Any]]) -> dict[str, Any]:
        if not topic_stats:
            return {"topic": "первая слабая тема", "subject": "предмет", "average": 0}
        weak = [t for t in topic_stats if t["average"] < 75]
        target = (weak or topic_stats)[0]
        return {
            "topic": target["topic"],
            "subject": target["subject"],
            "average": target["average"],
            "topic_id": target.get("topic_id"),
            "subject_id": target.get("subject_id"),
        }

    @staticmethod
    def _panic_summary(events: list[BehaviorEvent], primary: dict[str, Any]) -> dict[str, Any]:
        count = sum(1 for e in events if e.event_type in {"panic_trigger", "reread", "rapid_scroll", "idle_loop"})
        active = count >= 3
        reason = "частые повторные чтения/резкие переходы" if active else "критичных паттернов нет"
        return {
            "active": active,
            "trigger_count": count,
            "reason": reason,
            "topic": primary.get("topic"),
            "next_action": "режим антипаники" if active else "короткая проверка по слабой теме",
        }

    @staticmethod
    def _panic_context(overview: dict[str, Any]) -> dict[str, Any]:
        return {
            "risk": overview.get("risk"),
            "primary_topic": overview.get("primary_topic"),
            "weak_topics": (overview.get("error_map") or {}).get("weak_topics", [])[:5],
            "timeline": (overview.get("error_map") or {}).get("timeline", [])[-8:],
            "digital_twin": overview.get("digital_twin"),
            "panic": overview.get("panic"),
        }

    @staticmethod
    def _risk_recommendations(signals: dict[str, int], weak: list[dict[str, Any]]) -> list[str]:
        target = weak[0]["topic"] if weak else "слабая тема"
        recs = []
        if signals.get("error_map_cluster"):
            recs.append(f"Разобрать кластер ошибок вокруг темы «{target}».")
        if signals.get("panic_triggers_up"):
            recs.append("Включить антипанику: только 5 вероятных вопросов и 20 минут фокуса.")
        if signals.get("battle_losses"):
            recs.append("Повторить Босс-файт после микроурока, а не сразу.")
        if signals.get("debate_low"):
            recs.append("Объяснить тему голосом/текстом и защитить тезис в дебате.")
        if signals.get("independent_missing"):
            recs.append("Загрузить самостоятельную работу/РК: без неё прогноз по семестру неполный.")
        if signals.get("independent_low"):
            recs.append("Доработать самостоятельную работу: она влияет на итог сильнее обычной недельной оценки.")
        if not recs:
            recs.append(f"Удерживать темп и закрыть ближайший пробел: «{target}».")
        return recs

    @staticmethod
    def _seven_day_plan(weak_topics: list[dict[str, Any]], risk: dict[str, Any]) -> list[dict[str, Any]]:
        focus = weak_topics[:3] or [{"topic": "текущая слабая тема", "subject": "предмет", "average": 0}]
        stages = [
            ("Микроурок", "разобрать правило и 2 типовые ошибки", 35),
            ("Практика", "решить 10 коротких задач без подсказок", 45),
            ("Мини-тест", "ответить на 10 вопросов и отметить ошибки", 25),
            ("Повтор", "вернуться через 3 дня и обновить конспект", 30),
            ("Босс-файт", "проверить тему в режиме боя", 20),
            ("Дебат", "защитить объяснение темы перед AI-скептиком", 20),
            ("Контрольная точка", "сравнить прогноз и выбрать следующий пробел", 25),
        ]
        plan = []
        for idx, (stage, action, minutes) in enumerate(stages, start=1):
            topic = focus[(idx - 1) % len(focus)]
            plan.append(
                {
                    "day": idx,
                    "stage": stage,
                    "task": f"{stage}: {action} по теме «{topic['topic']}»",
                    "subject": topic.get("subject"),
                    "duration_min": minutes,
                    "risk_level": risk["level"],
                }
            )
        return plan

    @classmethod
    async def _boss_session(cls, db: AsyncSession, user_id: int, session_id: int) -> BossBattleSession:
        session = await db.scalar(
            select(BossBattleSession).where(BossBattleSession.id == session_id).where(BossBattleSession.user_id == user_id)
        )
        if not session:
            from fastapi import HTTPException

            raise HTTPException(status_code=404, detail="Boss battle not found")
        return session

    @classmethod
    async def _panic_session(cls, db: AsyncSession, user_id: int, session_id: int) -> PanicSession:
        session = await db.scalar(
            select(PanicSession).where(PanicSession.id == session_id).where(PanicSession.user_id == user_id)
        )
        if not session:
            from fastapi import HTTPException

            raise HTTPException(status_code=404, detail="Panic session not found")
        return session

    @classmethod
    async def _debate_session(cls, db: AsyncSession, user_id: int, session_id: int) -> DebateSession:
        session = await db.scalar(
            select(DebateSession).where(DebateSession.id == session_id).where(DebateSession.user_id == user_id)
        )
        if not session:
            from fastapi import HTTPException

            raise HTTPException(status_code=404, detail="Debate not found")
        return session

    @staticmethod
    def _boss_response(session: BossBattleSession, completed: bool = False) -> dict[str, Any]:
        data = session.questions or {}
        questions = data.get("items", [])
        game_map = data.get("game_map")
        if isinstance(game_map, dict):
            game_map["boss"] = {"name": f"Босс: {session.topic}", "hp": session.hp, "max_hp": 100}
            nodes = game_map.get("nodes") or []
            completed_nodes = [item.get("id") for item in nodes if item.get("status") == "completed"]
            game_map["completed_nodes"] = completed_nodes
            game_map["current_node_id"] = game_map.get("current_node_id") or (nodes[0].get("id") if nodes else None)
        question = None
        if session.status == "active" and session.current_index < len(questions):
            raw = questions[session.current_index]
            question = {
                "index": session.current_index,
                "prompt": raw.get("prompt"),
                "options": raw.get("options", []),
                "difficulty": raw.get("difficulty", "medium"),
            }
        return {
            "id": session.id,
            "topic": session.topic,
            "subject": session.subject,
            "hp": session.hp,
            "score": session.score,
            "status": session.status,
            "current_index": session.current_index,
            "total": len(questions),
            "question": question,
            "game_map": game_map,
            "completed": completed or session.status != "active",
        }

    @staticmethod
    def _panic_response(session: PanicSession) -> dict[str, Any]:
        return {
            "session_id": session.id,
            "active": session.status == "active",
            "urgency": session.urgency,
            "topic": session.topic,
            "subject": session.subject,
            "questions": (session.questions or {}).get("items", []),
            "answers": (session.answers or {}).get("items", []),
            "feedback": session.feedback,
            "context": session.context,
            "status": session.status,
        }

    @staticmethod
    def _debate_response(session: DebateSession) -> dict[str, Any]:
        questions = (session.questions or {}).get("items", [])
        answers = (session.answers or {}).get("items", [])
        next_question = questions[len(answers)] if session.status == "active" and len(answers) < len(questions) else None
        return {
            "id": session.id,
            "topic": session.topic,
            "subject": session.subject,
            "status": session.status,
            "score": session.score,
            "feedback": session.feedback,
            "questions": questions,
            "answers": answers,
            "next_question": next_question,
            "progress": {"answered": len(answers), "total": len(questions)},
        }

    @staticmethod
    def _independent_work_response(
        work: IndependentWork,
        subject: Optional[Subject] = None,
        student: Optional[User] = None,
        assignment: Optional[IndependentWorkAssignment] = None,
    ) -> dict[str, Any]:
        return {
            "id": work.id,
            "assignment_id": work.assignment_id,
            "title": work.title,
            "work_type": work.work_type,
            "week_number": assignment.week_number if assignment else None,
            "subject_id": work.subject_id,
            "subject_name": subject.name if subject else None,
            "student": {"id": student.id, "name": student.full_name} if student else None,
            "original_filename": work.original_filename,
            "ai_score": work.ai_score,
            "ai_feedback": work.ai_feedback,
            "teacher_score": work.teacher_score,
            "teacher_comment": work.teacher_comment,
            "status": work.status,
            "created_at": work.created_at.isoformat() if work.created_at else None,
        }

    @classmethod
    async def _independent_assignment_response(
        cls,
        db: AsyncSession,
        assignment: IndependentWorkAssignment,
        user_id: Optional[int] = None,
        include_submissions: bool = False,
    ) -> dict[str, Any]:
        group = await db.scalar(select(Group).where(Group.id == assignment.group_id))
        subject = await db.scalar(select(Subject).where(Subject.id == assignment.subject_id))
        teacher_user = None
        if assignment.teacher_id:
            teacher_profile = await db.scalar(select(TeacherProfile).where(TeacherProfile.id == assignment.teacher_id))
            if teacher_profile:
                teacher_user = await db.scalar(select(User).where(User.id == teacher_profile.user_id))

        response: dict[str, Any] = {
            "id": assignment.id,
            "title": assignment.title,
            "work_type": assignment.work_type,
            "week_number": assignment.week_number,
            "instructions": assignment.instructions,
            "status": assignment.status,
            "group_id": assignment.group_id,
            "group_name": group.name if group else None,
            "subject_id": assignment.subject_id,
            "subject_name": subject.name if subject else None,
            "teacher_name": teacher_user.full_name if teacher_user else None,
            "opens_at": assignment.opens_at.isoformat() if assignment.opens_at else None,
            "due_at": assignment.due_at.isoformat() if assignment.due_at else None,
            "created_at": assignment.created_at.isoformat() if assignment.created_at else None,
            "submission": None,
            "submissions": [],
            "submitted_count": 0,
            "students_count": 0,
            "missing_count": 0,
        }

        if user_id:
            submission = await db.scalar(
                select(IndependentWork)
                .where(IndependentWork.assignment_id == assignment.id)
                .where(IndependentWork.user_id == user_id)
            )
            if submission:
                response["submission"] = cls._independent_work_response(submission, subject, assignment=assignment)

        if include_submissions:
            work_rows = (
                await db.execute(
                    select(IndependentWork, User)
                    .join(User, IndependentWork.user_id == User.id)
                    .where(IndependentWork.assignment_id == assignment.id)
                    .order_by(desc(IndependentWork.updated_at))
                )
            ).all()
            submissions = [
                cls._independent_work_response(work, subject, student=user, assignment=assignment)
                for work, user in work_rows
            ]
            students_count = await db.scalar(
                select(func.count(StudentProfile.id))
                .where(StudentProfile.group_id == assignment.group_id)
                .where(StudentProfile.is_active == True)  # noqa: E712
            )
            response["submissions"] = submissions
            response["submitted_count"] = len([item for item in submissions if item["status"] != "zero"])
            response["students_count"] = int(students_count or 0)
            response["missing_count"] = max(0, int(students_count or 0) - len(work_rows))
        return response

    @classmethod
    async def _review_independent_work(
        cls,
        subject: str,
        title: str,
        work_type: str,
        content_text: str,
        filename: Optional[str],
    ) -> dict[str, Any]:
        if len(content_text.strip()) < 80:
            return {
                "score": None,
                "summary": "Файл/текст принят, но для AI-проверки недостаточно извлеченного текста.",
                "strengths": [],
                "issues": ["Добавьте текст работы или загрузите файл, из которого можно извлечь содержимое."],
                "recommendations": ["После добавления текста AI сможет оценить самостоятельную работу и прогноз риска."],
                "risk_impact": "unknown",
            }
        fallback = {
            "score": min(92, max(45, len(content_text.split()) // 8)),
            "summary": "Работа проверена первично. Нужна оценка преподавателя.",
            "strengths": ["Есть содержательная попытка раскрыть тему."],
            "issues": ["Проверьте структуру ответа, примеры и вывод."],
            "recommendations": ["Добавить 1 практический пример и короткий вывод по теме."],
            "risk_impact": "medium",
        }
        system = (
            "Return JSON only. Review a university student's independent work. "
            "Score 0-100. Fields: score number, summary string, strengths array, issues array, recommendations array, risk_impact low|medium|high. "
            "Be strict but helpful. This is preliminary AI review; teacher grades separately."
        )
        user = (
            f"Subject: {subject}\nTitle: {title}\nType: {work_type}\nFilename: {filename or '-'}\n"
            f"Work text:\n{content_text[:12000]}"
        )
        payload = await cls._llm_json(system, user, fallback)
        try:
            payload["score"] = max(0.0, min(100.0, float(payload.get("score"))))
        except Exception:
            payload["score"] = fallback["score"]
        for key in ("strengths", "issues", "recommendations"):
            if not isinstance(payload.get(key), list):
                payload[key] = fallback[key]
        return payload

    @classmethod
    async def _score_debate(cls, session: DebateSession) -> tuple[float, str]:
        answers = (session.answers or {}).get("items", [])
        joined = " ".join(str(a.get("answer") or "") for a in answers)
        fallback_score = min(1.0, max(0.2, len(joined.split()) / 120))
        fallback = {
            "score": round(fallback_score, 2),
            "feedback": "Ответ засчитан частично. Добавьте причинно-следственную связь, пример и вывод по теме.",
        }
        system = (
            "Return JSON only. Score the student's debate answers from 0 to 1. "
            "Schema: {\"score\":0.78,\"feedback\":\"short concrete feedback\"}"
        )
        payload = await cls._llm_json(system, f"Topic: {session.topic}\nThesis: {session.thesis}\nAnswers: {joined}", fallback)
        try:
            score = float(payload.get("score", fallback["score"]))
        except Exception:
            score = fallback["score"]
        score = max(0.0, min(1.0, score))
        feedback = str(payload.get("feedback") or fallback["feedback"])
        return round(score, 2), feedback

    @staticmethod
    def _normalize_boss_question(question: Any, topic: str) -> dict[str, Any]:
        if not isinstance(question, dict):
            return NextLevelAIEngine._fallback_boss_questions(topic, "предмет")[0]
        options = question.get("options")
        if not isinstance(options, list) or len(options) < 2:
            options = ["Правильное определение", "Случайный факт", "Несвязанное правило", "Неверное обобщение"]
        try:
            correct_index = int(question.get("correct_index", 0))
        except Exception:
            correct_index = 0
        correct_index = max(0, min(correct_index, len(options) - 1))
        return {
            "prompt": str(question.get("prompt") or f"Что главное в теме «{topic}»?"),
            "options": [str(option) for option in options[:4]],
            "correct_index": correct_index,
            "explanation": str(question.get("explanation") or "Повторите правило и пример из темы."),
            "difficulty": str(question.get("difficulty") or "medium"),
        }

    @staticmethod
    def _fallback_boss_nodes(topic: str, subject: str) -> list[dict[str, Any]]:
        return [
            {
                "id": "n1",
                "kind": "fragment",
                "title": "Ключевое правило",
                "prompt": f"Заполните недостающий фрагмент: тема «{topic}» нужна для ____ в предмете «{subject}».",
                "expected": "объяснить правило и применить его в задаче",
                "x": 8,
                "y": 62,
                "damage": 16,
            },
            {
                "id": "n2",
                "kind": "quiz",
                "title": "Типовая ловушка",
                "prompt": f"Что чаще всего ломает решение по теме «{topic}»?",
                "options": ["Пропуск условия задачи", "Красивый конспект", "Повторение через 3 дня", "Проверка ответа"],
                "correct_index": 0,
                "expected": "пропуск условия задачи",
                "x": 24,
                "y": 36,
                "damage": 18,
            },
            {
                "id": "n3",
                "kind": "draw",
                "title": "Схема понимания",
                "prompt": f"Опишите схему темы «{topic}»: входные данные → правило → результат.",
                "expected": "входные данные, правило, результат",
                "x": 42,
                "y": 58,
                "damage": 18,
            },
            {
                "id": "n4",
                "kind": "fragment",
                "title": "Ошибка недели",
                "prompt": f"Дополните: если оценка по теме «{topic}» падает, первым делом нужно проверить ____.",
                "expected": "типовые ошибки и слабое место",
                "x": 60,
                "y": 32,
                "damage": 16,
            },
            {
                "id": "n5",
                "kind": "quiz",
                "title": "Контрольный ход",
                "prompt": f"Как понять, что тема «{topic}» закрыта?",
                "options": ["Могу объяснить и решить пример без подсказок", "Просто прочитал материал", "Открыл курс", "Запомнил название"],
                "correct_index": 0,
                "expected": "объяснить и решить пример без подсказок",
                "x": 76,
                "y": 56,
                "damage": 18,
            },
            {
                "id": "n6",
                "kind": "draw",
                "title": "Финальный щит",
                "prompt": f"Соберите мини-карту: 2 правила темы «{topic}» + 1 пример + 1 ошибка.",
                "expected": "правило пример ошибка",
                "x": 92,
                "y": 28,
                "damage": 20,
            },
        ]

    @staticmethod
    def _normalize_boss_nodes(nodes: list[Any], topic: str, subject: str) -> list[dict[str, Any]]:
        normalized: list[dict[str, Any]] = []
        fallback = NextLevelAIEngine._fallback_boss_nodes(topic, subject)
        for index, raw in enumerate(nodes[:6]):
            base = fallback[index] if index < len(fallback) else fallback[-1]
            item = raw if isinstance(raw, dict) else {}
            kind = str(item.get("kind") or base["kind"]).lower()
            if kind not in {"fragment", "quiz", "draw"}:
                kind = base["kind"]
            node = {
                "id": str(item.get("id") or base["id"] or f"n{index + 1}"),
                "kind": kind,
                "title": str(item.get("title") or base["title"]),
                "prompt": str(item.get("prompt") or base["prompt"]),
                "expected": str(item.get("expected") or base["expected"]),
                "x": int(item.get("x") or base["x"]),
                "y": int(item.get("y") or base["y"]),
                "damage": int(item.get("damage") or base["damage"]),
                "status": "locked" if index > 0 else "active",
            }
            options = item.get("options") or base.get("options")
            if kind == "quiz":
                node["options"] = [str(option) for option in (options or [])[:4]]
                if len(node["options"]) < 2:
                    node["options"] = base.get("options", [])[:]
                try:
                    node["correct_index"] = int(item.get("correct_index", base.get("correct_index", 0)))
                except Exception:
                    node["correct_index"] = int(base.get("correct_index", 0))
            normalized.append(node)
        return normalized or fallback

    @staticmethod
    def _boss_nodes_to_questions(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
        questions = []
        for node in nodes:
            options = node.get("options") or ["Понимаю и могу применить", "Не уверен", "Пропустить", "Только прочитать"]
            questions.append(
                {
                    "prompt": node.get("prompt"),
                    "options": options,
                    "correct_index": int(node.get("correct_index", 0)),
                    "explanation": f"Узел карты: {node.get('title')}.",
                    "difficulty": node.get("kind", "adaptive"),
                }
            )
        return questions

    @classmethod
    async def _score_boss_node(
        cls,
        node: dict[str, Any],
        answer_text: Optional[str],
        answer_index: Optional[int],
    ) -> tuple[bool, str]:
        if node.get("kind") == "quiz":
            correct_index = int(node.get("correct_index", 0))
            return (
                int(answer_index if answer_index is not None else -1) == correct_index,
                "Верный ход: вы закрыли узел карты." if int(answer_index if answer_index is not None else -1) == correct_index else "Босс контратакует: проверьте условие и типовую ошибку.",
            )

        text = (answer_text or "").strip()
        expected = str(node.get("expected") or "")
        expected_words = {w.lower() for w in re.findall(r"[A-Za-zА-Яа-яЁёІіҢңҒғҮүҰұҚқӨөҺһӘә0-9]+", expected) if len(w) > 3}
        answer_words = {w.lower() for w in re.findall(r"[A-Za-zА-Яа-яЁёІіҢңҒғҮүҰұҚқӨөҺһӘә0-9]+", text) if len(w) > 3}
        overlap = len(expected_words & answer_words)
        fallback = {
            "correct": bool(text and (overlap >= 1 or len(text) >= 40)),
            "explanation": "Ответ принят: смысл совпадает с ожидаемым узлом." if text else "Нужно написать ответ, иначе узел не закрывается.",
        }
        if not settings.NEXTLEVEL_GROQ_API_KEY and not settings.NEXTLEVEL_GEMINI_API_KEY:
            return bool(fallback["correct"]), str(fallback["explanation"])
        payload = await cls._llm_json(
            "Return JSON only. Check if student answer closes a mini-game learning node. Fields: correct boolean, explanation string.",
            f"Node kind: {node.get('kind')}\nPrompt: {node.get('prompt')}\nExpected: {expected}\nStudent answer: {text}",
            fallback,
        )
        return bool(payload.get("correct")), str(payload.get("explanation") or fallback["explanation"])

    @staticmethod
    def _fallback_exam_questions(topic: str, subject: str) -> list[str]:
        return [
            f"Как объяснить тему «{topic}» простыми словами?",
            f"Какая типовая ошибка чаще всего встречается в теме «{topic}»?",
            f"Какой пример из предмета «{subject}» доказывает понимание темы?",
            f"Что нужно проверить первым при решении задачи по теме «{topic}»?",
            f"Какая формулировка может попасться на экзамене по этой теме?",
        ]

    @staticmethod
    def _fallback_boss_questions(topic: str, subject: str) -> list[dict[str, Any]]:
        return [
            {
                "prompt": f"Что лучше всего показывает понимание темы «{topic}»?",
                "options": [
                    "Умение объяснить правило и применить его в задаче",
                    "Запоминание названия темы",
                    "Пропуск практики после чтения",
                    "Выбор ответа без проверки условия",
                ],
                "correct_index": 0,
                "explanation": f"Тема «{topic}» считается закрытой, когда вы объясняете правило и применяете его.",
                "difficulty": "easy",
            },
            {
                "prompt": f"Какой первый шаг восстановления по теме «{topic}» в {subject}?",
                "options": ["Короткий микроурок", "Сразу сложный экзамен", "Игнорировать ошибки", "Менять тему"],
                "correct_index": 0,
                "explanation": "Сначала нужно закрыть пробел, затем закрепить практикой.",
                "difficulty": "medium",
            },
            {
                "prompt": "Что делать после неправильного ответа в Босс-файте?",
                "options": ["Разобрать объяснение ошибки", "Начать другую тему", "Сбросить прогресс", "Повторить без чтения"],
                "correct_index": 0,
                "explanation": "Ошибки превращаются в карту пробелов и уточняют следующий шаг.",
                "difficulty": "medium",
            },
            {
                "prompt": f"Когда тема «{topic}» готова к контрольной точке?",
                "options": ["После урока, практики, мини-теста и повтора", "После одного просмотра", "После паузы на неделю", "После случайной оценки"],
                "correct_index": 0,
                "explanation": "Маршрут восстановления требует проверки и повторения, а не только чтения.",
                "difficulty": "hard",
            },
            {
                "prompt": "Зачем нужен повтор через 3 дня?",
                "options": ["Чтобы защитить тему от забывания", "Чтобы увеличить список задач", "Чтобы заменить тест", "Чтобы скрыть слабую тему"],
                "correct_index": 0,
                "explanation": "Интервальное повторение помогает удержать тему в памяти.",
                "difficulty": "hard",
            },
        ]

    @staticmethod
    def _fallback_debate_questions(topic: str) -> list[str]:
        return [
            f"Почему ваше объяснение темы «{topic}» работает именно в этом случае?",
            f"Какой контрпример может сломать ваше правило по теме «{topic}»?",
            f"Как вы проверите, что ответ по теме «{topic}» не является случайным угадыванием?",
        ]

    @classmethod
    async def _llm_json(cls, system: str, user: str, fallback: dict[str, Any]) -> dict[str, Any]:
        try:
            if settings.NEXTLEVEL_GROQ_API_KEY:
                async with httpx.AsyncClient(timeout=18.0) as client:
                    response = await client.post(
                        f"{settings.NEXTLEVEL_GROQ_BASE_URL}/chat/completions",
                        headers={"Authorization": f"Bearer {settings.NEXTLEVEL_GROQ_API_KEY}"},
                        json={
                            "model": settings.NEXTLEVEL_GROQ_MODEL,
                            "messages": [
                                {"role": "system", "content": system},
                                {"role": "user", "content": user},
                            ],
                            "temperature": 0.35,
                            "response_format": {"type": "json_object"},
                        },
                    )
                    response.raise_for_status()
                    content = response.json()["choices"][0]["message"]["content"]
                    return cls._parse_json_object(content, fallback)

            if settings.NEXTLEVEL_GEMINI_API_KEY:
                model = settings.NEXTLEVEL_GEMINI_MODEL
                async with httpx.AsyncClient(timeout=18.0) as client:
                    response = await client.post(
                        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                        params={"key": settings.NEXTLEVEL_GEMINI_API_KEY},
                        json={
                            "contents": [{"parts": [{"text": f"{system}\n\n{user}"}]}],
                            "generationConfig": {"temperature": 0.35, "response_mime_type": "application/json"},
                        },
                    )
                    response.raise_for_status()
                    content = response.json()["candidates"][0]["content"]["parts"][0]["text"]
                    return cls._parse_json_object(content, fallback)
        except Exception:
            return fallback
        return fallback

    @staticmethod
    def _parse_json_object(text: str, fallback: dict[str, Any]) -> dict[str, Any]:
        if not text:
            return fallback
        cleaned = text.strip()
        cleaned = re.sub(r"^```(?:json)?|```$", "", cleaned, flags=re.IGNORECASE | re.MULTILINE).strip()
        try:
            data = json.loads(cleaned)
            return data if isinstance(data, dict) else fallback
        except Exception:
            match = re.search(r"\{.*\}", cleaned, re.DOTALL)
            if not match:
                return fallback
            try:
                data = json.loads(match.group(0))
                return data if isinstance(data, dict) else fallback
            except Exception:
                return fallback
