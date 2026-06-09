"""
API маршруты для Smart Learning — все 10 продвинутых модулей.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from loguru import logger

from database.connection import get_db
from models.user import User
from models.smart_learning import SpacedRepetitionCard
from routes.deps import get_current_user, require_admin
from schemas.smart_learning import (
    SessionEventCreate, CognitiveStateResponse,
    KnowledgeGraphResponse, PrerequisiteCheckResponse, TopicMasteryUpdate,
    CardReviewRequest, CardCreateRequest, CardResponse, ReviewResultResponse, RepetitionStatsResponse,
    RiskAnalysisResponse, AlertResponse,
    ExplainableRecommendation,
    WhatIfRequest, WhatIfResponse,
    PeerMatchResponse,
    StreakResponse, MicroTaskResponse, TaskCompleteResponse,
    DifficultyProfileResponse, DifficultyResultRequest, DifficultyResultResponse,
    TelegramBindRequest, TelegramSettingsUpdate, TelegramBindingResponse,
)
from services.smart_learning_service import (
    CognitiveStateEngine,
    KnowledgeGraphEngine,
    ForgettingCurveEngine,
    EarlyWarningEngine,
    ExplainableRecommendationEngine,
    WhatIfSimulatorEngine,
    PeerMatchingEngine,
    AntiProcrastinationEngine,
    DynamicDifficultyEngine,
    TelegramIntegrationEngine,
)

router = APIRouter()


# ═══════════════════════════════════════════
# 1. COGNITIVE STATE
# ═══════════════════════════════════════════

@router.post("/cognitive/event")
async def record_session_event(
    data: SessionEventCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Записать событие сессии (клик, пауза, и т.д.)"""
    await CognitiveStateEngine.record_event(
        db, current_user.id, data.event_type, data.page_url, data.metadata
    )
    logger.info(
        "ACTIVITY user={} role={} event={} page={} metadata={}",
        current_user.id,
        current_user.role.value if current_user.role else "unknown",
        data.event_type,
        data.page_url or "-",
        data.metadata or {},
    )
    return {"recorded": True}


@router.get("/cognitive/state", response_model=CognitiveStateResponse)
async def get_cognitive_state(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить текущее когнитивное состояние"""
    result = await CognitiveStateEngine.analyze_state(db, current_user.id)
    return result


# ═══════════════════════════════════════════
# 2. KNOWLEDGE GRAPH
# ═══════════════════════════════════════════

@router.get("/knowledge-graph", response_model=KnowledgeGraphResponse)
async def get_knowledge_graph(
    subject_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить граф знаний (с прогрессом студента)"""
    return await KnowledgeGraphEngine.get_student_graph(db, current_user.id, subject_id)


@router.get("/knowledge-graph/prerequisites/{node_id}", response_model=PrerequisiteCheckResponse)
async def check_topic_prerequisites(
    node_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Проверить пререквизиты для темы"""
    return await KnowledgeGraphEngine.check_prerequisites(db, current_user.id, node_id)


@router.post("/knowledge-graph/seed-demo")
async def seed_demo_knowledge_graph(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Создать демо-граф знаний"""
    await KnowledgeGraphEngine.seed_demo_graph(db)
    return {"message": "Демо-граф создан"}


# ═══════════════════════════════════════════
# 3. SPACED REPETITION (FORGETTING CURVE)
# ═══════════════════════════════════════════

@router.get("/repetition/cards", response_model=List[CardResponse])
async def get_due_cards(
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить карточки для повторения сегодня"""
    return await ForgettingCurveEngine.get_due_cards(db, current_user.id, limit)


@router.post("/repetition/cards", response_model=CardResponse)
async def create_card(
    data: CardCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Создать карточку для повторения"""
    from datetime import date as date_cls
    card = SpacedRepetitionCard(
        user_id=current_user.id,
        node_id=data.node_id,
        question=data.question,
        answer=data.answer,
        next_review_date=date_cls.today()
    )
    db.add(card)
    await db.flush()

    return CardResponse(
        id=card.id,
        question=card.question,
        answer=card.answer,
        interval_days=card.interval_days,
        repetition_number=card.repetition_number,
        streak=card.correct_streak,
        total_reviews=card.total_reviews,
        node_id=card.node_id
    )


@router.post("/repetition/cards/{card_id}/review", response_model=ReviewResultResponse)
async def review_card(
    card_id: int,
    data: CardReviewRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Ответить на карточку (quality 0-5)"""
    result = await ForgettingCurveEngine.review_card(db, card_id, data.quality)
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    return result


@router.get("/repetition/stats", response_model=RepetitionStatsResponse)
async def get_repetition_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Статистика по интервальному повторению"""
    return await ForgettingCurveEngine.get_stats(db, current_user.id)


# ═══════════════════════════════════════════
# 4. EARLY WARNING SYSTEM
# ═══════════════════════════════════════════

@router.get("/warnings/analyze", response_model=RiskAnalysisResponse)
async def analyze_student_risk(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Анализ рисков (провал на экзамене, снижение оценок)"""
    return await EarlyWarningEngine.analyze_risk(db, current_user.id)


@router.get("/warnings/alerts", response_model=List[AlertResponse])
async def get_warning_alerts(
    unread_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить алерты раннего предупреждения"""
    return await EarlyWarningEngine.get_alerts(db, current_user.id, unread_only)


# ═══════════════════════════════════════════
# 5. EXPLAINABLE RECOMMENDATIONS
# ═══════════════════════════════════════════

@router.get("/recommendations/explainable", response_model=List[ExplainableRecommendation])
async def get_explainable_recommendations(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить рекомендации с объяснениями"""
    return await ExplainableRecommendationEngine.generate_recommendations(db, current_user.id)


# ═══════════════════════════════════════════
# 6. WHAT-IF SIMULATOR
# ═══════════════════════════════════════════

@router.post("/simulator/what-if", response_model=WhatIfResponse)
async def run_what_if_simulation(
    data: WhatIfRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Запустить What-If симуляцию"""
    return await WhatIfSimulatorEngine.simulate(
        db, current_user.id, data.hours_per_day, data.days_until_exam, data.focus_topics
    )


# ═══════════════════════════════════════════
# 7. PEER MATCHING
# ═══════════════════════════════════════════

@router.get("/peers/matches", response_model=List[PeerMatchResponse])
async def find_peer_matches(
    limit: int = 5,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Найти подходящих партнёров для обучения"""
    return await PeerMatchingEngine.find_matches(db, current_user.id, limit)


# ═══════════════════════════════════════════
# 8. ANTI-PROCRASTINATION & STREAKS
# ═══════════════════════════════════════════

@router.get("/streak", response_model=StreakResponse)
async def get_streak(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить серию занятий"""
    return await AntiProcrastinationEngine.get_streak(db, current_user.id)


@router.post("/streak/activity")
async def record_study_activity(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Записать активность (поддержание серии)"""
    await AntiProcrastinationEngine.record_activity(db, current_user.id)
    return {"recorded": True}


@router.get("/micro-tasks", response_model=List[MicroTaskResponse])
async def get_micro_tasks(
    limit: int = 5,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить микрозадания (10-15 мин)"""
    return await AntiProcrastinationEngine.get_micro_tasks(db, current_user.id, limit)


@router.post("/micro-tasks/{task_id}/complete", response_model=TaskCompleteResponse)
async def complete_micro_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Завершить микрозадание"""
    result = await AntiProcrastinationEngine.complete_micro_task(db, task_id, current_user.id)
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    return result


# ═══════════════════════════════════════════
# 9. DYNAMIC DIFFICULTY
# ═══════════════════════════════════════════

@router.get("/difficulty/profile", response_model=DifficultyProfileResponse)
async def get_difficulty_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить профиль динамической сложности"""
    return await DynamicDifficultyEngine.get_profile(db, current_user.id)


@router.post("/difficulty/result", response_model=DifficultyResultResponse)
async def record_difficulty_result(
    data: DifficultyResultRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Записать результат и пересчитать сложность"""
    return await DynamicDifficultyEngine.record_result(
        db, current_user.id, data.difficulty, data.correct, data.time_seconds
    )


# ═══════════════════════════════════════════
# 10. TELEGRAM
# ═══════════════════════════════════════════

@router.post("/telegram/bind")
async def bind_telegram(
    data: TelegramBindRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Привязать Telegram"""
    return await TelegramIntegrationEngine.bind_telegram(
        db, current_user.id, data.telegram_chat_id, data.telegram_username
    )


@router.get("/telegram/binding")
async def get_telegram_binding(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Получить привязку Telegram"""
    result = await TelegramIntegrationEngine.get_binding(db, current_user.id)
    if not result:
        return {"bound": False}
    return {**result, "bound": True}


@router.patch("/telegram/settings")
async def update_telegram_settings(
    data: TelegramSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Обновить настройки Telegram уведомлений"""
    return await TelegramIntegrationEngine.update_settings(
        db, current_user.id, data.model_dump(exclude_none=True)
    )
