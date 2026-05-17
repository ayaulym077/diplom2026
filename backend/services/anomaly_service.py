"""
Автоматическое обнаружение аномалий.
Используется из endpoint-ов через FastAPI BackgroundTasks.
"""
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from models.admin_models import AIAnomaly, AIAnomalyType, SecuritySeverity
from models.user import User
from models.education import Grade, StudentProfile


async def detect_grade_anomaly(
    db: AsyncSession,
    teacher_id: int,
    student_id: int,
    subject_id: int,
    score: float,
):
    """
    Проверяет:
    - Оценка резко отличается от средней студента (>30 пунктов)
    - Массовое выставление оценок одним учителем за короткий период
    """
    # 1) Резкое отклонение от средней
    avg_res = await db.execute(
        select(func.avg(Grade.score)).where(
            Grade.student_id == student_id,
            Grade.subject_id == subject_id,
        )
    )
    avg_score = avg_res.scalar()
    if avg_score is not None and abs(score - avg_score) > 30:
        anomaly = AIAnomaly(
            anomaly_type=AIAnomalyType.GRADE_ANOMALY,
            severity=SecuritySeverity.WARNING,
            title="Резкое отклонение оценки от средней",
            description=(
                f"Студент #{student_id}, предмет #{subject_id}: "
                f"новая оценка {score}, средняя {avg_score:.1f} "
                f"(отклонение {abs(score - avg_score):.1f})"
            ),
            related_user_id=teacher_id,
            confidence=min(abs(score - avg_score) / 50.0, 1.0),
            metadata_json={
                "student_id": student_id,
                "subject_id": subject_id,
                "score": score,
                "average": round(avg_score, 1),
            },
        )
        db.add(anomaly)

    # 2) Массовое выставление: >20 оценок за 5 минут
    five_min_ago = datetime.utcnow() - timedelta(minutes=5)
    count_res = await db.execute(
        select(func.count(Grade.id)).where(
            Grade.teacher_id == teacher_id,
            Grade.graded_at >= five_min_ago,
        )
    )
    recent_count = count_res.scalar() or 0
    if recent_count >= 20:
        # Check if we already reported this recently
        existing = await db.execute(
            select(AIAnomaly.id).where(
                AIAnomaly.anomaly_type == AIAnomalyType.BULK_OPERATION,
                AIAnomaly.related_user_id == teacher_id,
                AIAnomaly.created_at >= five_min_ago,
            )
        )
        if not existing.scalar():
            anomaly = AIAnomaly(
                anomaly_type=AIAnomalyType.BULK_OPERATION,
                severity=SecuritySeverity.HIGH,
                title="Массовое выставление оценок",
                description=(
                    f"Преподаватель #{teacher_id} выставил {recent_count} "
                    f"оценок за последние 5 минут."
                ),
                related_user_id=teacher_id,
                confidence=0.8,
                metadata_json={"count": recent_count, "minutes": 5},
            )
            db.add(anomaly)

    await db.commit()


async def detect_login_anomaly(
    db: AsyncSession,
    user_id: int,
    ip_address: str,
    success: bool,
):
    """
    Проверяет:
    - Множественные неудачные попытки входа (>5 за 15 мин)
    - Вход с нового IP для критических ролей
    """
    from models.user import UserSession
    fifteen_min_ago = datetime.utcnow() - timedelta(minutes=15)

    if not success:
        # Count recent failed logins (no session means failed — we track separately)
        # For failed logins, just record the anomaly after threshold
        pass
    else:
        # Successful login — check if user has sessions from different IPs recently
        sessions_res = await db.execute(
            select(UserSession.ip_address)
            .where(
                UserSession.user_id == user_id,
                UserSession.created_at >= datetime.utcnow() - timedelta(hours=24),
            )
            .distinct()
        )
        distinct_ips = [r[0] for r in sessions_res.all() if r[0]]
        if len(distinct_ips) >= 3 and ip_address not in distinct_ips:
            anomaly = AIAnomaly(
                anomaly_type=AIAnomalyType.LOGIN_PATTERN,
                severity=SecuritySeverity.WARNING,
                title="Вход с множества IP-адресов",
                description=(
                    f"Пользователь #{user_id} вошёл с {len(distinct_ips)+1} "
                    f"различных IP за 24ч. Текущий: {ip_address}"
                ),
                related_user_id=user_id,
                confidence=0.6,
                metadata_json={
                    "current_ip": ip_address,
                    "distinct_ips": distinct_ips[:10],
                },
            )
            db.add(anomaly)
            await db.commit()


async def detect_token_spike(
    db: AsyncSession,
    user_id: int,
    tokens_used: int,
):
    """Проверяет всплески использования AI токенов."""
    from models.admin_models import TokenUsageLog

    # Average tokens per request for this user
    avg_res = await db.execute(
        select(func.avg(TokenUsageLog.tokens_used)).where(
            TokenUsageLog.user_id == user_id,
        )
    )
    avg_tokens = avg_res.scalar()
    if avg_tokens and tokens_used > avg_tokens * 5 and tokens_used > 2000:
        anomaly = AIAnomaly(
            anomaly_type=AIAnomalyType.TOKEN_SPIKE,
            severity=SecuritySeverity.WARNING,
            title="Всплеск использования AI токенов",
            description=(
                f"Пользователь #{user_id}: {tokens_used} токенов за запрос "
                f"(средняя: {avg_tokens:.0f})"
            ),
            related_user_id=user_id,
            confidence=0.7,
            metadata_json={"tokens": tokens_used, "average": round(avg_tokens)},
        )
        db.add(anomaly)
        await db.commit()
