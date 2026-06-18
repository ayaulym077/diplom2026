"""
Smart Learning Service — объединяет все 10 продвинутых модулей:
1. Cognitive State Detection
2. Knowledge Graph
3. Forgetting Curve (Ebbinghaus SM-2)
4. Early Warning System
5. Explainable Recommendations
6. What-If Simulator
7. Peer Matching Engine
8. Telegram Bot Integration
9. Anti-Procrastination Engine
10. Dynamic Difficulty Adjustment
"""
import json
import math
import random
from datetime import datetime, date, timedelta
from typing import Dict, List, Optional, Any, Tuple

from loguru import logger
from sqlalchemy import select, func, and_, or_, desc
from sqlalchemy.ext.asyncio import AsyncSession

from models.smart_learning import (
    SessionEvent, CognitiveSnapshot, CognitiveState,
    KnowledgeNode, KnowledgeEdge, StudentTopicMastery,
    SpacedRepetitionCard,
    EarlyWarningAlert,
    StudentLearningProfile, PeerMatch,
    StudentStreak, MicroTask,
    DifficultyProfile,
    TelegramBinding, WhatIfSimulation,
)
from models.education import StudentProfile, Grade, Attendance, Subject
from models.user import User


# ═══════════════════════════════════════════
# 1. COGNITIVE STATE DETECTION
# ═══════════════════════════════════════════

class CognitiveStateEngine:
    """Анализирует поведение в сессии для определения когнитивного состояния"""

    @staticmethod
    async def record_event(db: AsyncSession, user_id: int, event_type: str,
                           page_url: str = None, metadata: dict = None):
        event = SessionEvent(
            user_id=user_id,
            event_type=event_type,
            page_url=page_url,
            event_metadata=metadata or {}
        )
        db.add(event)
        await db.flush()
        return event

    @staticmethod
    async def analyze_state(db: AsyncSession, user_id: int) -> Dict:
        """Анализирует последние 30 минут сессии"""
        since = datetime.utcnow() - timedelta(minutes=30)
        result = await db.execute(
            select(SessionEvent)
            .where(SessionEvent.user_id == user_id)
            .where(SessionEvent.created_at >= since)
            .order_by(SessionEvent.created_at)
        )
        events = result.scalars().all()

        if len(events) < 3:
            return {
                "state": CognitiveState.UNKNOWN.value,
                "confidence": 0.0,
                "recommendation": "Недостаточно данных. Продолжайте работу для анализа.",
                "metrics": {}
            }

        # Расчёт метрик
        clicks = [e for e in events if e.event_type == "click"]
        pauses = [e for e in events if e.event_type == "pause"]
        idles = [e for e in events if e.event_type == "idle"]
        completions = [e for e in events if e.event_type == "task_complete"]
        abandons = [e for e in events if e.event_type == "task_abandon"]

        total_events = len(events)
        idle_ratio = len(idles) / max(total_events, 1)
        completion_rate = len(completions) / max(len(completions) + len(abandons), 1)

        avg_click_speed = 0
        if clicks:
            speeds = [e.event_metadata.get("speed_ms", 500) for e in clicks if e.event_metadata]
            avg_click_speed = sum(speeds) / max(len(speeds), 1)

        avg_pause = 0
        if pauses:
            durations = [e.event_metadata.get("duration_s", 5) for e in pauses if e.event_metadata]
            avg_pause = sum(durations) / max(len(durations), 1)

        hour = datetime.utcnow().hour
        session_minutes = (events[-1].created_at - events[0].created_at).total_seconds() / 60

        # Определение состояния
        state = CognitiveState.FOCUSED
        confidence = 0.6

        if idle_ratio > 0.5 or (avg_pause > 30 and completion_rate < 0.3):
            state = CognitiveState.PROCRASTINATING
            confidence = min(0.5 + idle_ratio * 0.4, 0.95)
        elif avg_click_speed > 1500 or (session_minutes > 90 and completion_rate < 0.5):
            state = CognitiveState.TIRED
            confidence = min(0.5 + (session_minutes / 180), 0.9)
        elif avg_click_speed < 300 and completion_rate > 0.8:
            state = CognitiveState.FLOW
            confidence = min(0.6 + completion_rate * 0.3, 0.95)
        elif idle_ratio > 0.3:
            state = CognitiveState.DISTRACTED
            confidence = 0.6

        recommendations = {
            CognitiveState.FOCUSED: "Отличная концентрация! Продолжайте в том же духе.",
            CognitiveState.TIRED: "Вы устали. Сделайте перерыв 15 минут, прогуляйтесь.",
            CognitiveState.PROCRASTINATING: "Замечена прокрастинация. Попробуйте технику Pomodoro — 25 мин работы, 5 мин отдыха.",
            CognitiveState.DISTRACTED: "Вы отвлекаетесь. Закройте лишние вкладки и поставьте телефон на беззвучный.",
            CognitiveState.FLOW: "Вы в состоянии потока! Не отвлекайтесь — это ваше пиковое время.",
            CognitiveState.UNKNOWN: "Продолжайте работу для получения анализа."
        }

        # Сохраняем снимок
        snapshot = CognitiveSnapshot(
            user_id=user_id,
            state=state,
            confidence=confidence,
            avg_click_speed_ms=avg_click_speed,
            avg_pause_duration_s=avg_pause,
            idle_ratio=idle_ratio,
            task_completion_rate=completion_rate,
            session_duration_min=session_minutes,
            time_of_day_hour=hour,
            recommendation=recommendations[state]
        )
        db.add(snapshot)
        await db.flush()

        return {
            "state": state.value,
            "confidence": round(confidence, 2),
            "recommendation": recommendations[state],
            "metrics": {
                "avg_click_speed_ms": round(avg_click_speed, 1),
                "avg_pause_duration_s": round(avg_pause, 1),
                "idle_ratio": round(idle_ratio, 2),
                "task_completion_rate": round(completion_rate, 2),
                "session_duration_min": round(session_minutes, 1),
                "time_of_day_hour": hour,
                "total_events": total_events
            }
        }


# ═══════════════════════════════════════════
# 2. KNOWLEDGE GRAPH ENGINE
# ═══════════════════════════════════════════

class KnowledgeGraphEngine:
    """Граф знаний с prerequisite mapping"""

    @staticmethod
    async def get_graph(db: AsyncSession, subject_id: int = None) -> Dict:
        """Получить граф знаний"""
        query = select(KnowledgeNode).where(KnowledgeNode.is_active == True)
        if subject_id:
            query = query.where(KnowledgeNode.subject_id == subject_id)

        result = await db.execute(query)
        nodes = result.scalars().all()
        node_ids = [n.id for n in nodes]

        # Получаем рёбра
        result = await db.execute(
            select(KnowledgeEdge).where(
                or_(
                    KnowledgeEdge.from_node_id.in_(node_ids),
                    KnowledgeEdge.to_node_id.in_(node_ids)
                )
            )
        )
        edges = result.scalars().all()

        return {
            "nodes": [
                {
                    "id": n.id,
                    "title": n.title,
                    "description": n.description,
                    "difficulty": n.difficulty_level,
                    "estimated_hours": n.estimated_hours,
                    "category": n.category,
                    "x": min((n.x_pos or 0) / 8.0, 100) if (n.x_pos and n.x_pos > 100) else (n.x_pos or random.uniform(5, 95)),
                    "y": min((n.y_pos or 0) / 6.0, 100) if (n.y_pos and n.y_pos > 100) else (n.y_pos or random.uniform(5, 95)),
                    "subject_id": n.subject_id
                }
                for n in nodes
            ],
            "edges": [
                {
                    "id": e.id,
                    "from": e.from_node_id,
                    "to": e.to_node_id,
                    "type": e.edge_type,
                    "weight": e.weight
                }
                for e in edges
            ]
        }

    @staticmethod
    async def get_student_graph(db: AsyncSession, user_id: int,
                                 subject_id: int = None) -> Dict:
        """Граф с прогрессом студента"""
        graph = await KnowledgeGraphEngine.get_graph(db, subject_id)
        node_ids = [n["id"] for n in graph["nodes"]]

        # Получаем mastery
        result = await db.execute(
            select(StudentTopicMastery)
            .where(StudentTopicMastery.user_id == user_id)
            .where(StudentTopicMastery.node_id.in_(node_ids))
        )
        masteries = {m.node_id: m for m in result.scalars().all()}

        for node in graph["nodes"]:
            m = masteries.get(node["id"])
            if m:
                node["mastery"] = round(m.mastery_level, 1)
                node["times_reviewed"] = m.times_reviewed
                node["last_reviewed"] = m.last_reviewed_at.isoformat() if m.last_reviewed_at else None
            else:
                node["mastery"] = 0
                node["times_reviewed"] = 0
                node["last_reviewed"] = None

            # Цвет в зависимости от mastery
            if node["mastery"] >= 80:
                node["color"] = "#22c55e"  # green
            elif node["mastery"] >= 50:
                node["color"] = "#f59e0b"  # yellow
            elif node["mastery"] > 0:
                node["color"] = "#3b82f6"  # blue
            else:
                node["color"] = "#6b7280"  # gray

        return graph

    @staticmethod
    async def check_prerequisites(db: AsyncSession, user_id: int,
                                   target_node_id: int) -> Dict:
        """Проверить, освоены ли пререквизиты для темы"""
        result = await db.execute(
            select(KnowledgeEdge)
            .where(KnowledgeEdge.to_node_id == target_node_id)
            .where(KnowledgeEdge.edge_type == "prerequisite")
        )
        prereq_edges = result.scalars().all()
        prereq_node_ids = [e.from_node_id for e in prereq_edges]

        if not prereq_node_ids:
            return {"ready": True, "missing": [], "message": "Нет пререквизитов."}

        result = await db.execute(
            select(StudentTopicMastery)
            .where(StudentTopicMastery.user_id == user_id)
            .where(StudentTopicMastery.node_id.in_(prereq_node_ids))
        )
        masteries = {m.node_id: m.mastery_level for m in result.scalars().all()}

        result = await db.execute(
            select(KnowledgeNode).where(KnowledgeNode.id.in_(prereq_node_ids))
        )
        prereq_nodes = result.scalars().all()

        missing = []
        for node in prereq_nodes:
            level = masteries.get(node.id, 0)
            if level < 60:  # нужен хотя бы 60% mastery
                missing.append({
                    "id": node.id,
                    "title": node.title,
                    "current_mastery": round(level, 1),
                    "required_mastery": 60
                })

        return {
            "ready": len(missing) == 0,
            "missing": missing,
            "message": "Все пререквизиты освоены!" if not missing
                       else f"Необходимо освоить {len(missing)} тем(ы) перед началом."
        }

    @staticmethod
    async def seed_demo_graph(db: AsyncSession):
        """Создаёт демо-граф если база пуста"""
        result = await db.execute(select(func.count(KnowledgeNode.id)))
        count = result.scalar()
        if count > 0:
            return

        topics = [
            ("Переменные и типы данных", "Основы работы с переменными", 1, 2.0, "Основы"),
            ("Условные операторы", "if/else конструкции", 2, 3.0, "Основы"),
            ("Циклы", "for/while циклы", 3, 3.0, "Основы"),
            ("Функции", "Создание и вызов функций", 3, 4.0, "Основы"),
            ("Массивы и списки", "Работа с массивами", 4, 4.0, "Структуры данных"),
            ("Словари и множества", "Хеш-структуры", 4, 3.0, "Структуры данных"),
            ("ООП: Классы", "Объектно-ориентированное программирование", 5, 6.0, "ООП"),
            ("ООП: Наследование", "Наследование и полиморфизм", 6, 5.0, "ООП"),
            ("Алгоритмы сортировки", "Bubble, Quick, Merge sort", 6, 5.0, "Алгоритмы"),
            ("Алгоритмы поиска", "Линейный и бинарный поиск", 5, 4.0, "Алгоритмы"),
            ("Рекурсия", "Рекурсивные алгоритмы", 7, 5.0, "Алгоритмы"),
            ("Базы данных SQL", "Основы SQL запросов", 5, 6.0, "Базы данных"),
            ("Графы и деревья", "Структуры графов", 8, 6.0, "Структуры данных"),
            ("Веб-разработка", "HTML/CSS/JS основы", 4, 8.0, "Веб"),
            ("REST API", "Создание API", 6, 5.0, "Веб"),
        ]

        nodes = []
        for i, (title, desc, diff, hours, cat) in enumerate(topics):
            node = KnowledgeNode(
                title=title, description=desc,
                difficulty_level=diff, estimated_hours=hours,
                category=cat,
                x_pos=10 + (i % 5) * 20,
                y_pos=10 + (i // 5) * 30
            )
            db.add(node)
            nodes.append(node)

        await db.flush()

        # Зависимости
        deps = [
            (0, 1), (0, 2), (1, 3), (2, 3), (2, 4),
            (3, 6), (4, 5), (6, 7), (4, 8), (4, 9),
            (3, 10), (0, 11), (4, 12), (0, 13), (3, 14), (13, 14)
        ]
        for from_idx, to_idx in deps:
            edge = KnowledgeEdge(
                from_node_id=nodes[from_idx].id,
                to_node_id=nodes[to_idx].id,
                edge_type="prerequisite"
            )
            db.add(edge)

        await db.flush()


# ═══════════════════════════════════════════
# 3. FORGETTING CURVE ENGINE (SM-2)
# ═══════════════════════════════════════════

class ForgettingCurveEngine:
    """Ebbinghaus Spaced Repetition с алгоритмом SM-2"""

    @staticmethod
    def calculate_next_review(quality: int, easiness: float,
                               interval: int, repetition: int) -> Tuple[float, int, int]:
        """
        SM-2 алгоритм.
        quality: 0-5 (0 — полный провал, 5 — идеально)
        """
        if quality < 3:
            repetition = 0
            interval = 1
        else:
            if repetition == 0:
                interval = 1
            elif repetition == 1:
                interval = 6
            else:
                interval = round(interval * easiness)
            repetition += 1

        easiness = max(1.3, easiness + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
        return easiness, interval, repetition

    @staticmethod
    async def get_due_cards(db: AsyncSession, user_id: int, limit: int = 20) -> List[Dict]:
        """Получить карточки для повторения"""
        today = date.today()
        result = await db.execute(
            select(SpacedRepetitionCard)
            .where(SpacedRepetitionCard.user_id == user_id)
            .where(SpacedRepetitionCard.is_active == True)
            .where(SpacedRepetitionCard.next_review_date <= today)
            .order_by(SpacedRepetitionCard.next_review_date)
            .limit(limit)
        )
        cards = result.scalars().all()

        return [
            {
                "id": c.id,
                "question": c.question,
                "answer": c.answer,
                "interval_days": c.interval_days,
                "repetition_number": c.repetition_number,
                "streak": c.correct_streak,
                "total_reviews": c.total_reviews,
                "node_id": c.node_id
            }
            for c in cards
        ]

    @staticmethod
    async def review_card(db: AsyncSession, card_id: int, quality: int) -> Dict:
        """Ответ на карточку (quality 0-5)"""
        result = await db.execute(
            select(SpacedRepetitionCard).where(SpacedRepetitionCard.id == card_id)
        )
        card = result.scalar_one_or_none()
        if not card:
            return {"error": "Карточка не найдена"}

        new_ef, new_interval, new_rep = ForgettingCurveEngine.calculate_next_review(
            quality, card.easiness_factor, card.interval_days, card.repetition_number
        )

        card.easiness_factor = new_ef
        card.interval_days = new_interval
        card.repetition_number = new_rep
        card.next_review_date = date.today() + timedelta(days=new_interval)
        card.last_review_date = date.today()
        card.total_reviews += 1
        if quality >= 3:
            card.correct_streak += 1
        else:
            card.correct_streak = 0

        await db.flush()

        # Обновляем mastery если привязана к теме
        if card.node_id:
            result = await db.execute(
                select(StudentTopicMastery)
                .where(StudentTopicMastery.user_id == card.user_id)
                .where(StudentTopicMastery.node_id == card.node_id)
            )
            mastery = result.scalar_one_or_none()
            if mastery:
                mastery.times_reviewed += 1
                mastery.last_reviewed_at = datetime.utcnow()
                mastery.total_attempts += 1
                if quality >= 3:
                    mastery.correct_answers += 1
                mastery.mastery_level = min(100,
                    mastery.correct_answers / max(mastery.total_attempts, 1) * 100
                )
                mastery.next_review_at = datetime.combine(
                    card.next_review_date, datetime.min.time()
                )

        return {
            "next_review": card.next_review_date.isoformat(),
            "interval_days": new_interval,
            "easiness_factor": round(new_ef, 2),
            "streak": card.correct_streak,
            "message": "Отлично!" if quality >= 4 else "Хорошо" if quality >= 3 else "Нужно повторить"
        }

    @staticmethod
    async def get_stats(db: AsyncSession, user_id: int) -> Dict:
        """Статистика по повторениям"""
        today = date.today()
        result = await db.execute(
            select(SpacedRepetitionCard)
            .where(SpacedRepetitionCard.user_id == user_id)
            .where(SpacedRepetitionCard.is_active == True)
        )
        cards = result.scalars().all()

        due_today = sum(1 for c in cards if c.next_review_date <= today)
        due_week = sum(1 for c in cards if c.next_review_date <= today + timedelta(days=7))
        mastered = sum(1 for c in cards if c.correct_streak >= 5)

        return {
            "total_cards": len(cards),
            "due_today": due_today,
            "due_this_week": due_week,
            "mastered": mastered,
            "avg_easiness": round(sum(c.easiness_factor for c in cards) / max(len(cards), 1), 2),
            "retention_rate": round(
                sum(c.correct_streak > 0 for c in cards) / max(len(cards), 1) * 100, 1
            )
        }


# ═══════════════════════════════════════════
# 4. EARLY WARNING SYSTEM
# ═══════════════════════════════════════════

class EarlyWarningEngine:
    """Предсказание провала на экзамене за 2-3 недели"""

    @staticmethod
    async def analyze_risk(db: AsyncSession, user_id: int) -> Dict:
        """Полный анализ рисков студента"""
        # Получаем профиль студента
        result = await db.execute(
            select(StudentProfile).where(StudentProfile.user_id == user_id)
        )
        profile = result.scalar_one_or_none()

        alerts = []
        overall_risk = 0.0

        if profile:
            # 1. Тренд оценок
            result = await db.execute(
                select(Grade)
                .where(Grade.student_id == profile.id)
                .order_by(Grade.graded_at.desc())
                .limit(20)
            )
            grades = result.scalars().all()

            if len(grades) >= 5:
                recent_5 = [g.score / max(g.max_score, 1) * 100 for g in grades[:5]]
                older_5 = [g.score / max(g.max_score, 1) * 100 for g in grades[5:10]] if len(grades) >= 10 else recent_5
                recent_avg = sum(recent_5) / len(recent_5)
                older_avg = sum(older_5) / len(older_5)
                trend = recent_avg - older_avg

                if trend < -10:
                    risk = min(abs(trend) * 3, 95)
                    alerts.append({
                        "type": "grade_decline",
                        "severity": "critical" if risk > 70 else "high",
                        "title": "Снижение оценок",
                        "description": f"Средний балл снизился на {abs(trend):.1f}% за последние задания.",
                        "risk_score": risk,
                        "recommendation": "Рекомендуем уделить больше времени подготовке и обратиться к преподавателю."
                    })
                    overall_risk = max(overall_risk, risk)

            # 2. Посещаемость
            result = await db.execute(
                select(Attendance)
                .where(Attendance.student_id == profile.id)
                .order_by(Attendance.date.desc())
                .limit(20)
            )
            attendances = result.scalars().all()
            if attendances:
                absent_count = sum(1 for a in attendances if a.status.value in ("absent",))
                rate = (1 - absent_count / len(attendances)) * 100
                if rate < 70:
                    risk = (70 - rate) * 2
                    alerts.append({
                        "type": "attendance_drop",
                        "severity": "critical" if rate < 50 else "high",
                        "title": "Низкая посещаемость",
                        "description": f"Посещаемость {rate:.0f}% за последние занятия.",
                        "risk_score": risk,
                        "recommendation": "Посещаемость критически влияет на успеваемость. По данным исследований, студенты с посещаемостью ниже 70% в 3 раза чаще проваливают экзамены."
                    })
                    overall_risk = max(overall_risk, risk)

        # 3. Topic coverage gaps
        result = await db.execute(
            select(StudentTopicMastery)
            .where(StudentTopicMastery.user_id == user_id)
        )
        masteries = result.scalars().all()
        if masteries:
            low_mastery = [m for m in masteries if m.mastery_level < 40]
            if len(low_mastery) > len(masteries) * 0.4:
                risk = len(low_mastery) / len(masteries) * 80
                alerts.append({
                    "type": "topic_gap",
                    "severity": "high" if risk > 60 else "medium",
                    "title": "Пробелы в знаниях",
                    "description": f"{len(low_mastery)} из {len(masteries)} тем освоены менее чем на 40%.",
                    "risk_score": risk,
                    "recommendation": "Используйте систему интервального повторения для закрытия пробелов."
                })
                overall_risk = max(overall_risk, risk)

        # Сохраняем алерты
        for alert_data in alerts:
            alert = EarlyWarningAlert(
                user_id=user_id,
                alert_type=alert_data["type"],
                severity=alert_data["severity"],
                title=alert_data["title"],
                description=alert_data["description"],
                recommendation=alert_data.get("recommendation"),
                risk_score=alert_data["risk_score"]
            )
            db.add(alert)

        return {
            "overall_risk": round(overall_risk, 1),
            "risk_level": "critical" if overall_risk > 70 else "high" if overall_risk > 50 else "medium" if overall_risk > 30 else "low",
            "alerts": alerts,
            "total_alerts": len(alerts),
            "analyzed_at": datetime.utcnow().isoformat()
        }

    @staticmethod
    async def get_alerts(db: AsyncSession, user_id: int, unread_only: bool = False) -> List[Dict]:
        query = select(EarlyWarningAlert).where(
            EarlyWarningAlert.user_id == user_id
        ).order_by(EarlyWarningAlert.created_at.desc()).limit(20)

        if unread_only:
            query = query.where(EarlyWarningAlert.is_read == False)

        result = await db.execute(query)
        alerts = result.scalars().all()

        return [
            {
                "id": a.id,
                "type": a.alert_type,
                "severity": a.severity,
                "title": a.title,
                "description": a.description,
                "recommendation": a.recommendation,
                "risk_score": a.risk_score,
                "is_read": a.is_read,
                "created_at": a.created_at.isoformat()
            }
            for a in alerts
        ]


# ═══════════════════════════════════════════
# 5. EXPLAINABLE RECOMMENDATIONS
# ═══════════════════════════════════════════

class LegacyExplainableRecommendationEngine:
    """Каждая рекомендация с объяснением: почему, зачем, что если пропустить"""

    @staticmethod
    async def generate_recommendations(db: AsyncSession, user_id: int) -> List[Dict]:
        """Генерирует объяснимые рекомендации"""
        recommendations = []

        # 1. На основе mastery тем
        result = await db.execute(
            select(StudentTopicMastery)
            .where(StudentTopicMastery.user_id == user_id)
            .order_by(StudentTopicMastery.mastery_level.asc())
            .limit(5)
        )
        weak_topics = result.scalars().all()

        for m in weak_topics:
            result = await db.execute(
                select(KnowledgeNode).where(KnowledgeNode.id == m.node_id)
            )
            node = result.scalar_one_or_none()
            if not node:
                continue

            # Проверяем, есть ли зависимые темы
            result = await db.execute(
                select(func.count(KnowledgeEdge.id))
                .where(KnowledgeEdge.from_node_id == m.node_id)
            )
            dependent_count = result.scalar() or 0

            recommendations.append({
                "topic": node.title,
                "topic_id": node.id,
                "current_mastery": round(m.mastery_level, 1),
                "priority": "high" if m.mastery_level < 30 else "medium",
                "why": f"Ваш уровень освоения темы «{node.title}» составляет {m.mastery_level:.0f}%, что ниже рекомендуемого минимума (60%).",
                "why_now": f"Эта тема является базой для {dependent_count} других тем. Откладывание создаст эффект снежного кома." if dependent_count > 0
                    else "Чем раньше закрыть пробел, тем легче будет на экзамене.",
                "if_skipped": f"Без освоения «{node.title}» вы не сможете перейти к {dependent_count} зависимым темам, что снизит общую подготовку на ~{dependent_count * 8}%." if dependent_count > 0
                    else f"Риск получить низкую оценку на экзамене увеличивается на ~{max(60 - m.mastery_level, 10):.0f}%.",
                "action": f"Пройдите повторение карточек по теме «{node.title}» (≈15 мин) и выполните тест.",
                "estimated_time_min": 15 + node.difficulty_level * 5
            })

        # 2. На основе кривой забывания
        today = date.today()
        result = await db.execute(
            select(SpacedRepetitionCard)
            .where(SpacedRepetitionCard.user_id == user_id)
            .where(SpacedRepetitionCard.is_active == True)
            .where(SpacedRepetitionCard.next_review_date <= today)
        )
        due_cards = result.scalars().all()
        if due_cards:
            recommendations.append({
                "topic": "Интервальное повторение",
                "topic_id": None,
                "current_mastery": None,
                "priority": "high" if len(due_cards) > 10 else "medium",
                "why": f"У вас {len(due_cards)} карточек, срок повторения которых истёк. Без повторения вы забудете до 80% материала.",
                "why_now": "Согласно кривой Эббингауза, оптимальный момент повторения — сегодня. Каждый день задержки увеличивает время на восстановление.",
                "if_skipped": "Потеря 40-80% материала. Придётся тратить в 3 раза больше времени на переучивание.",
                "action": f"Повторите {min(len(due_cards), 20)} карточек (≈{min(len(due_cards), 20) * 2} мин).",
                "estimated_time_min": min(len(due_cards), 20) * 2
            })

        return recommendations


# ═══════════════════════════════════════════
# 6. WHAT-IF SIMULATOR
# ═══════════════════════════════════════════

class ExplainableRecommendationEngine:
    """Explainable recommendations built from Smart mastery and real grades."""

    @staticmethod
    async def generate_recommendations(db: AsyncSession, user_id: int) -> List[Dict]:
        recommendations: List[Dict] = []

        result = await db.execute(
            select(StudentTopicMastery)
            .where(StudentTopicMastery.user_id == user_id)
            .order_by(StudentTopicMastery.mastery_level.asc())
            .limit(5)
        )
        weak_topics = result.scalars().all()

        for mastery in weak_topics:
            result = await db.execute(select(KnowledgeNode).where(KnowledgeNode.id == mastery.node_id))
            node = result.scalar_one_or_none()
            if not node:
                continue

            result = await db.execute(
                select(func.count(KnowledgeEdge.id)).where(KnowledgeEdge.from_node_id == mastery.node_id)
            )
            dependent_count = result.scalar() or 0
            level = float(mastery.mastery_level or 0)

            recommendations.append({
                "topic": node.title,
                "topic_id": node.id,
                "current_mastery": round(level, 1),
                "priority": "critical" if level < 30 else "high" if level < 60 else "medium",
                "why": f"Освоение темы «{node.title}» сейчас {level:.0f}%. Это ниже безопасного порога 70%.",
                "why_now": (
                    f"Эта тема связана с {dependent_count} следующими темами. Если закрыть её сейчас, дальше будет легче."
                    if dependent_count > 0
                    else "Сейчас лучше закрыть пробел, пока он не перешёл в следующую контрольную точку."
                ),
                "if_skipped": (
                    f"Без этой темы могут просесть ещё {dependent_count} связанных разделов."
                    if dependent_count > 0
                    else "Если пропустить сейчас, к экзамену придётся возвращаться к теме с нуля."
                ),
                "action": f"Сделайте короткое повторение по теме «{node.title}», затем решите 5 проверочных вопросов.",
                "estimated_time_min": 15 + int(getattr(node, "difficulty_level", 1) or 1) * 5,
            })

        recommendations.extend(
            await ExplainableRecommendationEngine._grade_based_recommendations(
                db, user_id, limit=max(0, 5 - len(recommendations))
            )
        )

        today = date.today()
        result = await db.execute(
            select(SpacedRepetitionCard)
            .where(SpacedRepetitionCard.user_id == user_id)
            .where(SpacedRepetitionCard.is_active == True)
            .where(SpacedRepetitionCard.next_review_date <= today)
        )
        due_cards = result.scalars().all()
        if due_cards:
            recommendations.append({
                "topic": "Интервальное повторение",
                "topic_id": None,
                "current_mastery": None,
                "priority": "high" if len(due_cards) > 10 else "medium",
                "why": f"У вас {len(due_cards)} карточек, срок повторения которых уже наступил.",
                "why_now": "Сегодня лучший момент для повторения: задержка быстро снижает удержание материала.",
                "if_skipped": "Если пропустить повторение, тему придётся восстанавливать дольше.",
                "action": f"Повторите {min(len(due_cards), 20)} карточек и отметьте сложные ответы.",
                "estimated_time_min": min(len(due_cards), 20) * 2,
            })

        if not recommendations:
            recommendations.append({
                "topic": "Стартовая диагностика",
                "topic_id": None,
                "current_mastery": None,
                "priority": "medium",
                "why": "Пока мало данных об оценках и активности, поэтому система не видит точный пробел.",
                "why_now": "Один короткий диагностический шаг даст AI основу для персонального плана.",
                "if_skipped": "Рекомендации останутся общими и менее точными.",
                "action": "Откройте индивидуальный план и выполните первый диагностический шаг.",
                "estimated_time_min": 20,
            })

        return recommendations[:6]

    @staticmethod
    async def _grade_based_recommendations(db: AsyncSession, user_id: int, limit: int = 3) -> List[Dict]:
        if limit <= 0:
            return []

        profile_result = await db.execute(select(StudentProfile).where(StudentProfile.user_id == user_id))
        profile = profile_result.scalar_one_or_none()
        if not profile:
            return []

        grades_result = await db.execute(
            select(Grade)
            .where(Grade.student_id == profile.id)
            .order_by(Grade.graded_at.desc())
            .limit(60)
        )
        grades = grades_result.scalars().all()
        if not grades:
            return []

        subject_ids = list({grade.subject_id for grade in grades})
        subjects_result = await db.execute(select(Subject).where(Subject.id.in_(subject_ids)))
        subjects = {subject.id: subject.name for subject in subjects_result.scalars().all()}

        by_subject: Dict[int, List[float]] = {}
        for grade in grades:
            percent = (float(grade.score) / max(float(grade.max_score or 100), 1)) * 100
            by_subject.setdefault(grade.subject_id, []).append(percent)

        ranked = sorted(
            (
                {
                    "subject_id": subject_id,
                    "subject": subjects.get(subject_id, "Предмет"),
                    "average": sum(scores) / len(scores),
                }
                for subject_id, scores in by_subject.items()
            ),
            key=lambda item: item["average"],
        )

        recommendations: List[Dict] = []
        for item in ranked[:limit]:
            average = float(item["average"])
            subject = str(item["subject"])
            if average >= 85 and recommendations:
                continue

            priority = "critical" if average < 50 else "high" if average < 70 else "medium"
            recommendations.append({
                "topic": subject,
                "topic_id": None,
                "current_mastery": round(average, 1),
                "priority": priority,
                "why": f"Средний балл по предмету «{subject}» сейчас {average:.0f}. Это реальная оценочная динамика студента.",
                "why_now": "Этот предмет уже влияет на GPA и может стать точкой риска к ближайшему РК или экзамену.",
                "if_skipped": "Если не закрыть пробел, индивидуальный план будет компенсировать его дольше и менее эффективно.",
                "action": f"Откройте AI-маршрут восстановления по предмету «{subject}»: начните со слабой темы, затем мини-проверка.",
                "estimated_time_min": 30 if average < 70 else 20,
            })

        return recommendations


class WhatIfSimulatorEngine:
    """Симулятор «Что если я буду учиться X часов в день»"""

    @staticmethod
    async def simulate(db: AsyncSession, user_id: int,
                        hours_per_day: float, days_until_exam: int,
                        focus_topics: List[int] = None) -> Dict:
        """Запуск симуляции"""
        # Получаем текущее состояние
        result = await db.execute(
            select(StudentTopicMastery)
            .where(StudentTopicMastery.user_id == user_id)
        )
        masteries = result.scalars().all()

        result = await db.execute(
            select(KnowledgeNode).where(KnowledgeNode.is_active == True)
        )
        all_topics = result.scalars().all()
        topic_map = {t.id: t for t in all_topics}

        total_available_hours = hours_per_day * days_until_exam
        current_avg = sum(m.mastery_level for m in masteries) / max(len(masteries), 1)

        # Симуляция обучения
        topics_coverable = 0
        weekly_plan = []
        risk_zones = []

        remaining_hours = total_available_hours
        topics_sorted = sorted(
            masteries if masteries else [],
            key=lambda m: m.mastery_level
        )

        for m in topics_sorted:
            topic = topic_map.get(m.node_id)
            if not topic:
                continue
            hours_needed = topic.estimated_hours * (1 - m.mastery_level / 100)
            if remaining_hours >= hours_needed:
                remaining_hours -= hours_needed
                topics_coverable += 1
            else:
                risk_zones.append({
                    "topic": topic.title,
                    "current_mastery": round(m.mastery_level, 1),
                    "hours_needed": round(hours_needed, 1),
                    "risk": "Не хватит времени для полного освоения"
                })

        # Прогнозируемая оценка
        coverage_ratio = topics_coverable / max(len(all_topics), 1)
        effort_factor = min(hours_per_day / 4, 1.5)  # diminishing returns after 4h
        projected_grade = min(100, current_avg * 0.3 + coverage_ratio * 70 * effort_factor)

        # Прогноз по неделям
        weeks = days_until_exam // 7 + 1
        for w in range(1, weeks + 1):
            weekly_plan.append({
                "week": w,
                "hours": round(hours_per_day * min(7, days_until_exam - (w - 1) * 7), 1),
                "focus": f"Слабые темы (приоритет {w})" if w <= weeks // 2
                         else "Повторение и тесты",
                "projected_progress": round(min(100,
                    current_avg + (projected_grade - current_avg) * (w / weeks)), 1)
            })

        confidence = 0.85 if hours_per_day >= 3 and days_until_exam >= 14 else 0.6

        # Сохраняем
        sim = WhatIfSimulation(
            user_id=user_id,
            hours_per_day=hours_per_day,
            days_until_exam=days_until_exam,
            focus_topics=focus_topics,
            projected_grade=projected_grade,
            topics_coverable=topics_coverable,
            risk_zones=risk_zones,
            weekly_plan=weekly_plan,
            confidence_level=confidence
        )
        db.add(sim)
        await db.flush()

        return {
            "projected_grade": round(projected_grade, 1),
            "current_average": round(current_avg, 1),
            "topics_coverable": topics_coverable,
            "total_topics": len(all_topics),
            "total_study_hours": round(total_available_hours, 1),
            "risk_zones": risk_zones,
            "weekly_plan": weekly_plan,
            "confidence_level": round(confidence, 2),
            "message": _get_simulation_message(projected_grade, hours_per_day)
        }


def _get_simulation_message(grade: float, hours: float) -> str:
    if grade >= 85:
        return f"При {hours:.0f} часах в день — отличный прогноз! Продолжайте."
    elif grade >= 70:
        return f"При {hours:.0f} часах в день — хороший результат, но рекомендуем добавить {max(0.5, 4 - hours):.1f}ч для уверенности."
    elif grade >= 50:
        return f"При {hours:.0f} часах в день — риск. Рекомендуем минимум {max(hours + 1, 3):.0f}ч/день."
    else:
        return f"При {hours:.0f} часах в день — высокий риск провала. Необходимо как минимум 4 часа/день."


# ═══════════════════════════════════════════
# 7. PEER MATCHING ENGINE
# ═══════════════════════════════════════════

class PeerMatchingEngine:
    """Кластеризация и подбор партнёров для обучения"""

    @staticmethod
    async def find_matches(db: AsyncSession, user_id: int, limit: int = 5) -> List[Dict]:
        """Найти лучших peer-партнёров"""
        # Мой профиль
        result = await db.execute(
            select(StudentTopicMastery)
            .where(StudentTopicMastery.user_id == user_id)
        )
        my_masteries = {m.node_id: m.mastery_level for m in result.scalars().all()}

        if not my_masteries:
            return []

        # Все остальные студенты
        result = await db.execute(
            select(StudentTopicMastery.user_id).where(
                StudentTopicMastery.user_id != user_id
            ).distinct()
        )
        other_users = [r[0] for r in result.all()]

        matches = []
        for other_id in other_users:
            result = await db.execute(
                select(StudentTopicMastery)
                .where(StudentTopicMastery.user_id == other_id)
            )
            their_masteries = {m.node_id: m.mastery_level for m in result.scalars().all()}

            # Вычисляем совместимость
            common_topics = set(my_masteries.keys()) & set(their_masteries.keys())
            if not common_topics:
                continue

            complementary = []
            shared_weak = []

            for tid in common_topics:
                my_level = my_masteries[tid]
                their_level = their_masteries[tid]

                #  I'm weak, they're strong → they can teach me
                if my_level < 50 and their_level > 70:
                    complementary.append({"topic_id": tid, "direction": "they_help_me",
                                          "my_level": round(my_level, 1),
                                          "their_level": round(their_level, 1)})
                # They're weak, I'm strong → I can teach them
                elif their_level < 50 and my_level > 70:
                    complementary.append({"topic_id": tid, "direction": "i_help_them",
                                          "my_level": round(my_level, 1),
                                          "their_level": round(their_level, 1)})
                # Both weak
                elif my_level < 50 and their_level < 50:
                    shared_weak.append(tid)

            if not complementary:
                continue

            score = len(complementary) * 20 + (10 if shared_weak else 0)
            score = min(score, 100)

            # Получяем имя
            result = await db.execute(select(User).where(User.id == other_id))
            other_user = result.scalar_one_or_none()

            matches.append({
                "user_id": other_id,
                "name": other_user.full_name if other_user else "Студент",
                "avatar_url": other_user.avatar_url if other_user else None,
                "compatibility_score": score,
                "complementary_topics": complementary[:5],
                "shared_weak_topics": shared_weak[:3],
                "reason": f"Может помочь с {len([c for c in complementary if c['direction'] == 'they_help_me'])} темами, вы поможете с {len([c for c in complementary if c['direction'] == 'i_help_them'])}."
            })

        matches.sort(key=lambda m: m["compatibility_score"], reverse=True)
        return matches[:limit]


# ═══════════════════════════════════════════
# 8. ANTI-PROCRASTINATION ENGINE
# ═══════════════════════════════════════════

class AntiProcrastinationEngine:
    """Обнаружение прокрастинации + gamified challenges"""

    @staticmethod
    async def get_streak(db: AsyncSession, user_id: int) -> Dict:
        result = await db.execute(
            select(StudentStreak).where(StudentStreak.user_id == user_id)
        )
        streak = result.scalar_one_or_none()

        if not streak:
            streak = StudentStreak(user_id=user_id)
            db.add(streak)
            await db.flush()

        today = date.today()
        if streak.last_activity_date and streak.last_activity_date < today - timedelta(days=1):
            streak.current_streak = 0

        return {
            "current_streak": streak.current_streak,
            "longest_streak": streak.longest_streak,
            "total_study_days": streak.total_study_days,
            "micro_tasks_today": streak.micro_tasks_completed_today,
            "total_micro_tasks": streak.total_micro_tasks,
            "streak_message": _get_streak_message(streak.current_streak),
            "next_milestone": _get_next_milestone(streak.current_streak)
        }

    @staticmethod
    async def record_activity(db: AsyncSession, user_id: int):
        """Записать активность (для поддержания серии)"""
        result = await db.execute(
            select(StudentStreak).where(StudentStreak.user_id == user_id)
        )
        streak = result.scalar_one_or_none()
        if not streak:
            streak = StudentStreak(user_id=user_id)
            db.add(streak)

        today = date.today()
        if streak.last_activity_date != today:
            if streak.last_activity_date == today - timedelta(days=1):
                streak.current_streak += 1
            elif streak.last_activity_date is None or streak.last_activity_date < today - timedelta(days=1):
                streak.current_streak = 1
            streak.total_study_days += 1
            streak.last_activity_date = today
            streak.longest_streak = max(streak.longest_streak, streak.current_streak)
            streak.micro_tasks_completed_today = 0

        await db.flush()

    @staticmethod
    async def get_micro_tasks(db: AsyncSession, user_id: int, limit: int = 5) -> List[Dict]:
        """Получить микрозадания"""
        result = await db.execute(
            select(MicroTask)
            .where(MicroTask.user_id == user_id)
            .where(func.date(MicroTask.created_at) == datetime.utcnow().date())
            .order_by(MicroTask.created_at.desc())
            .limit(limit)
        )
        tasks = result.scalars().all()

        if not tasks:
            tasks = await AntiProcrastinationEngine._generate_micro_tasks(db, user_id)

        return [
            {
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "type": t.task_type,
                "difficulty": t.difficulty,
                "minutes": t.estimated_minutes,
                "points": t.points_reward,
                "completed": t.is_completed
            }
            for t in tasks
        ]

    @staticmethod
    async def _generate_micro_tasks(db: AsyncSession, user_id: int) -> List[MicroTask]:
        """Автогенерация микрозаданий"""
        result = await db.execute(
            select(StudentTopicMastery)
            .where(StudentTopicMastery.user_id == user_id)
            .order_by(StudentTopicMastery.mastery_level.asc())
            .limit(5)
        )
        weak_topics = result.scalars().all()

        task_templates = [
            ("Быстрый тест: {topic}", "Ответьте на 5 вопросов по теме «{topic}»", "quiz", 10, 15),
            ("Повторение карточек: {topic}", "Пройдите 10 карточек по теме «{topic}»", "flashcard", 8, 10),
            ("Мини-конспект: {topic}", "Напишите краткое резюме темы «{topic}» за 10 минут", "summary", 10, 20),
            ("Практика: {topic}", "Решите 3 задачи по теме «{topic}»", "practice", 15, 25),
        ]

        tasks = []
        for m in weak_topics:
            result = await db.execute(
                select(KnowledgeNode).where(KnowledgeNode.id == m.node_id)
            )
            node = result.scalar_one_or_none()
            if not node:
                continue

            template = random.choice(task_templates)
            task = MicroTask(
                user_id=user_id,
                node_id=node.id,
                title=template[0].format(topic=node.title),
                description=template[1].format(topic=node.title),
                task_type=template[2],
                estimated_minutes=template[3],
                points_reward=template[4],
                difficulty=min(node.difficulty_level, 10)
            )
            db.add(task)
            tasks.append(task)

        if not tasks:
            # Генерируем общие задания если нет привязки к темам 
            fallback = [
                ("Ежедневный тест", "Пройдите быстрый тест для поддержания знаний", "quiz", 10, 10),
                ("Повторите материал", "Просмотрите последние конспекты и выделите ключевые моменты", "read", 15, 15),
                ("Решите задачу", "Выберите одну сложную задачу и разберите её пошагово", "practice", 15, 20),
            ]
            for title, desc, ttype, mins, pts in fallback:
                task = MicroTask(
                    user_id=user_id,
                    title=title, description=desc,
                    task_type=ttype,
                    estimated_minutes=mins,
                    points_reward=pts,
                    difficulty=5
                )
                db.add(task)
                tasks.append(task)

        await db.flush()
        return tasks

    @staticmethod
    async def complete_micro_task(db: AsyncSession, task_id: int, user_id: int) -> Dict:
        result = await db.execute(
            select(MicroTask)
            .where(MicroTask.id == task_id)
            .where(MicroTask.user_id == user_id)
        )
        task = result.scalar_one_or_none()
        if not task:
            return {"error": "Задание не найдено"}

        if task.is_completed:
            return {
                "completed": True,
                "points_earned": 0,
                "message": "Задание уже выполнено. Повторные баллы не начисляются.",
            }

        task.is_completed = True
        task.completed_at = datetime.utcnow()

        # Обновляем streak
        result = await db.execute(
            select(StudentStreak).where(StudentStreak.user_id == user_id)
        )
        streak = result.scalar_one_or_none()
        if streak:
            streak.micro_tasks_completed_today += 1
            streak.total_micro_tasks += 1

        profile_result = await db.execute(
            select(StudentProfile).where(StudentProfile.user_id == user_id)
        )
        profile = profile_result.scalar_one_or_none()
        if profile and task.points_reward:
            from models.bonuses import StudentPoints, PointsTransaction

            points_result = await db.execute(
                select(StudentPoints).where(StudentPoints.student_id == profile.id)
            )
            points = points_result.scalar_one_or_none()
            if not points:
                points = StudentPoints(student_id=profile.id, total_points=0, current_xp=0, available_points=0, spent_points=0, level=1)
                db.add(points)
                await db.flush()

            reward = int(task.points_reward)
            points.total_points += reward
            points.available_points += reward
            points.current_xp += reward
            if streak:
                points.daily_streak = streak.current_streak
                points.best_streak = max(points.best_streak, streak.longest_streak)

            while points.current_xp >= points.xp_to_next_level:
                points.current_xp -= points.xp_to_next_level
                points.level += 1
                points.xp_to_next_level = max(100, int(points.xp_to_next_level * 1.25))

            db.add(PointsTransaction(
                student_id=profile.id,
                amount=reward,
                reason=f"Smart micro-task: {task.title}",
                transaction_type="smart_task",
                related_object_type="micro_task",
                related_object_id=task.id,
            ))

        await db.flush()

        return {
            "completed": True,
            "points_earned": task.points_reward,
            "message": f"🎉 +{task.points_reward} очков! Отличная работа!"
        }


def _get_streak_message(streak: int) -> str:
    if streak == 0:
        return "Начните серию занятий сегодня! 🔥"
    elif streak < 3:
        return f"🔥 {streak} дней подряд! Продолжайте!"
    elif streak < 7:
        return f"🔥🔥 {streak} дней! Вы набираете обороты!"
    elif streak < 30:
        return f"🔥🔥🔥 {streak} дней! Невероятная серия!"
    else:
        return f"💎 {streak} дней! Вы — легенда!"


def _get_next_milestone(streak: int) -> Dict:
    milestones = [3, 7, 14, 21, 30, 60, 90, 180, 365]
    for m in milestones:
        if streak < m:
            return {"target": m, "remaining": m - streak,
                    "reward": f"Достижение за {m} дней серии"}
    return {"target": 365, "remaining": 0, "reward": "Максимальное достижение!"}


# ═══════════════════════════════════════════
# 9. DYNAMIC DIFFICULTY ADJUSTMENT
# ═══════════════════════════════════════════

class DynamicDifficultyEngine:
    """Автокалибровка сложности заданий"""

    @staticmethod
    async def get_profile(db: AsyncSession, user_id: int) -> Dict:
        result = await db.execute(
            select(DifficultyProfile).where(DifficultyProfile.user_id == user_id)
        )
        profile = result.scalar_one_or_none()
        if not profile:
            profile = DifficultyProfile(user_id=user_id)
            db.add(profile)
            await db.flush()

        return {
            "current_difficulty": round(profile.current_difficulty, 1),
            "target_success_rate": profile.target_success_rate,
            "recent_success_rate": round(profile.recent_success_rate, 2),
            "comfort_zone": {
                "min": profile.comfort_zone_min,
                "max": profile.comfort_zone_max
            },
            "tasks_completed": profile.tasks_completed,
            "status": _difficulty_status(profile.current_difficulty, profile.recent_success_rate)
        }

    @staticmethod
    async def record_result(db: AsyncSession, user_id: int,
                             difficulty: float, correct: bool,
                             time_seconds: float = 0) -> Dict:
        """Записать результат и пересчитать сложность"""
        result = await db.execute(
            select(DifficultyProfile).where(DifficultyProfile.user_id == user_id)
        )
        profile = result.scalar_one_or_none()
        if not profile:
            profile = DifficultyProfile(user_id=user_id)
            db.add(profile)

        # Обновляем историю
        recent = profile.recent_results or []
        recent.append({
            "difficulty": difficulty,
            "correct": correct,
            "time_s": time_seconds,
            "timestamp": datetime.utcnow().isoformat()
        })
        recent = recent[-20:]  # Храним последние 20
        profile.recent_results = recent

        # Пересчёт success rate
        correct_count = sum(1 for r in recent if r["correct"])
        profile.recent_success_rate = correct_count / len(recent)
        profile.tasks_completed += 1

        # Адаптация сложности
        target = profile.target_success_rate
        actual = profile.recent_success_rate

        if actual > target + 0.1:
            # Слишком легко → повысить
            profile.current_difficulty = min(10, profile.current_difficulty + 0.5)
        elif actual < target - 0.1:
            # Слишком сложно → понизить
            profile.current_difficulty = max(1, profile.current_difficulty - 0.5)

        # Обновляем зону комфорта
        profile.comfort_zone_min = max(1, profile.current_difficulty - 2)
        profile.comfort_zone_max = min(10, profile.current_difficulty + 2)

        await db.flush()

        return {
            "new_difficulty": round(profile.current_difficulty, 1),
            "success_rate": round(profile.recent_success_rate, 2),
            "adjustment": "повышена" if actual > target + 0.1
                         else "снижена" if actual < target - 0.1
                         else "без изменений",
            "message": _difficulty_feedback(profile.current_difficulty, actual, target)
        }


def _difficulty_status(difficulty: float, success_rate: float) -> str:
    if success_rate > 0.85:
        return "Задания слишком лёгкие — сложность будет повышена"
    elif success_rate < 0.55:
        return "Задания слишком сложные — сложность будет снижена"
    return "Оптимальный уровень сложности"


def _difficulty_feedback(difficulty: float, actual: float, target: float) -> str:
    if actual > target + 0.1:
        return f"Вы справляетесь отлично ({actual:.0%})! Повышаем сложность до {difficulty:.1f}/10."
    elif actual < target - 0.1:
        return f"Текущий уровень ({actual:.0%}) ниже цели. Снижаем сложность до {difficulty:.1f}/10 для комфортного обучения."
    return f"Идеальный баланс! Сложность {difficulty:.1f}/10, успешность {actual:.0%}."


# ═══════════════════════════════════════════
# 10. TELEGRAM INTEGRATION
# ═══════════════════════════════════════════

class TelegramIntegrationEngine:
    """Привязка Telegram и управление уведомлениями"""

    @staticmethod
    async def bind_telegram(db: AsyncSession, user_id: int,
                             telegram_chat_id: str,
                             telegram_username: str = None) -> Dict:
        result = await db.execute(
            select(TelegramBinding).where(TelegramBinding.user_id == user_id)
        )
        binding = result.scalar_one_or_none()

        if binding:
            binding.telegram_chat_id = telegram_chat_id
            binding.telegram_username = telegram_username
            binding.is_active = True
        else:
            binding = TelegramBinding(
                user_id=user_id,
                telegram_chat_id=telegram_chat_id,
                telegram_username=telegram_username
            )
            db.add(binding)

        await db.flush()

        return {
            "bound": True,
            "chat_id": telegram_chat_id,
            "username": telegram_username,
            "message": "Telegram успешно привязан! Вы будете получать ежедневные планы и напоминания."
        }

    @staticmethod
    async def get_binding(db: AsyncSession, user_id: int) -> Optional[Dict]:
        result = await db.execute(
            select(TelegramBinding).where(TelegramBinding.user_id == user_id)
        )
        binding = result.scalar_one_or_none()
        if not binding:
            return None

        return {
            "chat_id": binding.telegram_chat_id,
            "username": binding.telegram_username,
            "notify_daily_plan": binding.notify_daily_plan,
            "notify_reminders": binding.notify_reminders,
            "notify_alerts": binding.notify_alerts,
            "notify_micro_tasks": binding.notify_micro_tasks,
            "preferred_time": binding.preferred_time,
            "is_active": binding.is_active
        }

    @staticmethod
    async def update_settings(db: AsyncSession, user_id: int,
                               settings: Dict) -> Dict:
        result = await db.execute(
            select(TelegramBinding).where(TelegramBinding.user_id == user_id)
        )
        binding = result.scalar_one_or_none()
        if not binding:
            return {"error": "Telegram не привязан"}

        for key, value in settings.items():
            if hasattr(binding, key):
                setattr(binding, key, value)

        await db.flush()
        return {"updated": True, "message": "Настройки уведомлений обновлены."}

