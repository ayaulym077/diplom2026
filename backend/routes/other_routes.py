"""
API маршруты: посты, чаты, пользователи, курсы, бонусы, расписание, админ.
"""
from datetime import datetime, timedelta
from typing import Optional, List, Any
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, func, delete
from pydantic import BaseModel, Field
from loguru import logger

from database.connection import get_db
from config.settings import settings
from models.user import User, UserRole, Notification
from models.education import (
    StudentProfile, TeacherProfile, Subject, Topic, Grade, GradeType, SemesterType, Schedule, Group,
    teacher_subjects,
)
from models.communication import (
    Post, PostLike, Comment, PostType,
    Chat, ChatMember, Message, ChatType, MessageType,
)
from routes.deps import get_current_user, require_admin, require_teacher

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _user_avatar_url(u: User) -> Optional[str]:
    return getattr(u, "avatar_url", None)


def _user_banner_url(u: User) -> Optional[str]:
    return getattr(u, "banner_url", None)


def _user_display(u: User) -> dict:
    return {
        "id": u.id,
        "first_name": u.first_name,
        "last_name": u.last_name,
        "role": u.role.value if u.role else "student",
        "avatar_url": _user_avatar_url(u),
        "banner_url": _user_banner_url(u),
    }


def _serialize_notification(notification: Notification) -> dict:
    return {
        "id": notification.id,
        "title": notification.title,
        "message": notification.message,
        "notification_type": notification.notification_type,
        "related_url": notification.related_url,
        "is_read": notification.is_read,
        "created_at": notification.created_at.isoformat() if notification.created_at else None,
        "read_at": notification.read_at.isoformat() if notification.read_at else None,
    }


# ===========================================================================
# NOTIFICATIONS
# ===========================================================================

notifications_router = APIRouter()


@notifications_router.get("")
@notifications_router.get("/")
async def list_notifications(
    skip: int = 0,
    limit: int = 30,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = (
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    items = (await db.execute(q)).scalars().all()
    unread_count = (await db.execute(
        select(func.count(Notification.id)).where(
            Notification.user_id == current_user.id,
            Notification.is_read == False,
        )
    )).scalar_one()
    return {
        "items": [_serialize_notification(item) for item in items],
        "unread_count": unread_count,
    }


@notifications_router.post("/{notification_id}/read")
async def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    notification = await db.get(Notification, notification_id)
    if not notification or notification.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    notification.is_read = True
    notification.read_at = datetime.utcnow()
    await db.commit()
    return {"ok": True}


@notifications_router.post("/read-all")
async def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Notification).where(
            Notification.user_id == current_user.id,
            Notification.is_read == False,
        )
    )
    now = datetime.utcnow()
    updated = 0
    for notification in result.scalars().all():
        notification.is_read = True
        notification.read_at = now
        updated += 1
    await db.commit()
    return {"ok": True, "updated": updated}


# ===========================================================================
# POSTS
# ===========================================================================

posts_router = APIRouter()


class PostCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    content: str = Field(..., min_length=1)
    post_type: str = "news"
    tags: Optional[List[str]] = None


class CommentCreate(BaseModel):
    content: str = Field(..., min_length=1)
    parent_id: Optional[int] = None


@posts_router.get("/")
async def get_posts(
    skip: int = 0,
    limit: int = 30,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Список опубликованных постов с информацией о лайке текущего пользователя."""
    result = await db.execute(
        select(Post)
        .where(Post.is_published == True)
        .order_by(Post.created_at.desc())
        .offset(skip).limit(limit)
    )
    posts = result.scalars().all()

    # Собираем id постов, которые лайкнул текущий пользователь
    liked_result = await db.execute(
        select(PostLike.post_id).where(PostLike.user_id == current_user.id)
    )
    liked_ids = set(liked_result.scalars().all())

    # Загружаем авторов
    author_ids = list({p.author_id for p in posts})
    authors_result = await db.execute(select(User).where(User.id.in_(author_ids)))
    authors = {u.id: u for u in authors_result.scalars().all()}

    output = []
    for p in posts:
        author = authors.get(p.author_id)
        output.append({
            "id": p.id,
            "title": p.title,
            "content": p.content,
            "post_type": p.post_type.value,
            "tags": p.tags or [],
            "cover_image_url": p.cover_image_url,
            "likes_count": p.likes_count,
            "comments_count": p.comments_count,
            "views_count": p.views_count,
            "is_pinned": p.is_pinned,
            "created_at": p.created_at.isoformat(),
            "liked_by_me": p.id in liked_ids,
            "author": _user_display(author) if author else None,
        })
    return output

def _is_admin_like(user: User) -> bool:
    return user.role in (
        UserRole.ADMIN,
        UserRole.SUPER_ADMIN,
        UserRole.IT_SPECIALIST,
        UserRole.DEAN,
        UserRole.DEPARTMENT_HEAD,
    )


async def _get_teacher_profile(db: AsyncSession, user_id: int) -> Optional[TeacherProfile]:
    result = await db.execute(select(TeacherProfile).where(TeacherProfile.user_id == user_id))
    return result.scalar_one_or_none()


async def _teacher_subject_ids(db: AsyncSession, teacher_profile_id: int) -> set[int]:
    result = await db.execute(
        select(teacher_subjects.c.subject_id)
        .where(teacher_subjects.c.teacher_id == teacher_profile_id)
    )
    return {row[0] for row in result.all()}


async def _teacher_allowed_group_ids(
    db: AsyncSession,
    teacher_profile: Optional[TeacherProfile],
    current_user: User,
) -> set[int]:
    group_ids: set[int] = set()
    curator_groups = await db.execute(
        select(Group.id).where(Group.curator_id == current_user.id, Group.is_active == True)
    )
    group_ids |= {row[0] for row in curator_groups.all()}

    if teacher_profile:
        schedule_groups = await db.execute(
            select(Schedule.group_id)
            .where(Schedule.teacher_id == teacher_profile.id, Schedule.is_active == True)
            .distinct()
        )
        group_ids |= {row[0] for row in schedule_groups.all()}

    return group_ids


async def _teacher_allowed_subject_ids_for_group(
    db: AsyncSession,
    teacher_profile: TeacherProfile,
    current_user: User,
    group_id: int,
) -> set[int]:
    scheduled = await db.execute(
        select(Schedule.subject_id)
        .where(
            Schedule.teacher_id == teacher_profile.id,
            Schedule.group_id == group_id,
            Schedule.is_active == True,
        )
        .distinct()
    )
    subject_ids = {row[0] for row in scheduled.all()}

    group = await db.get(Group, group_id)
    if group and group.curator_id == current_user.id:
        subject_ids |= await _teacher_subject_ids(db, teacher_profile.id)

    return subject_ids


async def _ensure_teacher_can_grade(
    db: AsyncSession,
    current_user: User,
    teacher_profile: TeacherProfile,
    student_id: int,
    subject_id: int,
    topic_id: Optional[int],
) -> StudentProfile:
    student = await db.get(StudentProfile, student_id)
    if not student or not student.is_active:
        raise HTTPException(status_code=404, detail="Студент не найден")

    subject = await db.get(Subject, subject_id)
    if not subject or not subject.is_active:
        raise HTTPException(status_code=404, detail="Предмет не найден")

    if topic_id:
        topic = await db.get(Topic, topic_id)
        if not topic or topic.subject_id != subject_id:
            raise HTTPException(status_code=400, detail="Тема не относится к выбранному предмету")

    if _is_admin_like(current_user):
        return student

    subject_ids = await _teacher_subject_ids(db, teacher_profile.id)
    if subject_id not in subject_ids:
        raise HTTPException(status_code=403, detail="Этот предмет не закреплен за преподавателем")

    if not student.group_id:
        raise HTTPException(status_code=403, detail="У студента не указана группа")

    group_ids = await _teacher_allowed_group_ids(db, teacher_profile, current_user)
    if student.group_id not in group_ids:
        raise HTTPException(status_code=403, detail="Студент не входит в доступные группы преподавателя")

    allowed_subjects = await _teacher_allowed_subject_ids_for_group(
        db, teacher_profile, current_user, student.group_id
    )
    if subject_id not in allowed_subjects:
        raise HTTPException(status_code=403, detail="Преподаватель не ведет этот предмет в группе студента")

    return student


def _parse_grade_datetime(value: Optional[str]) -> datetime:
    if not value:
        return datetime.utcnow()
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError:
        raise HTTPException(status_code=400, detail="Неверная дата оценки")


def _infer_week_from_date(graded_at: datetime, semester: SemesterType, academic_year: str) -> Optional[int]:
    try:
        start_year = int(str(academic_year).split("-")[0])
    except (TypeError, ValueError):
        start_year = graded_at.year if graded_at.month >= 8 else graded_at.year - 1

    if semester == SemesterType.SPRING:
        semester_start = datetime(start_year + 1, 2, 1)
    elif semester == SemesterType.SUMMER:
        semester_start = datetime(start_year + 1, 6, 1)
    else:
        semester_start = datetime(start_year, 9, 1)

    week = ((graded_at.date() - semester_start.date()).days // 7) + 1
    return max(1, min(15, week))


def _grade_datetime_for_week(academic_year: str, semester: SemesterType, week_number: int) -> datetime:
    try:
        start_year = int(str(academic_year).split("-")[0])
    except (TypeError, ValueError):
        start_year = datetime.utcnow().year

    if semester == SemesterType.SPRING:
        semester_start = datetime(start_year + 1, 2, 1, 12)
    elif semester == SemesterType.SUMMER:
        semester_start = datetime(start_year + 1, 6, 1, 12)
    else:
        semester_start = datetime(start_year, 9, 1, 12)

    week = max(1, min(15, int(week_number)))
    return semester_start + timedelta(days=(week - 1) * 7 + 2)


async def _infer_topic_id_for_grade(
    db: AsyncSession,
    subject_id: int,
    week_number: Optional[int],
    topic_id: Optional[int] = None,
) -> Optional[int]:
    if topic_id or not week_number:
        return topic_id

    topic_result = await db.execute(
        select(Topic)
        .where(
            Topic.subject_id == subject_id,
            Topic.order_num == week_number,
            Topic.is_active == True,
        )
        .order_by(Topic.id)
        .limit(1)
    )
    topic = topic_result.scalar_one_or_none()
    return topic.id if topic else None


async def _resolve_teacher_for_grade(
    db: AsyncSession,
    current_user: User,
    subject_id: int,
) -> TeacherProfile:
    own_result = await db.execute(
        select(TeacherProfile).where(TeacherProfile.user_id == current_user.id)
    )
    own_teacher = own_result.scalar_one_or_none()
    if own_teacher:
        return own_teacher

    if not _is_admin_like(current_user):
        raise HTTPException(status_code=400, detail="Профиль преподавателя не найден")

    assigned_result = await db.execute(
        select(TeacherProfile)
        .join(teacher_subjects, teacher_subjects.c.teacher_id == TeacherProfile.id)
        .where(teacher_subjects.c.subject_id == subject_id, TeacherProfile.is_active == True)
        .order_by(TeacherProfile.id)
        .limit(1)
    )
    assigned_teacher = assigned_result.scalar_one_or_none()
    if assigned_teacher:
        return assigned_teacher

    fallback_result = await db.execute(
        select(TeacherProfile).where(TeacherProfile.is_active == True).order_by(TeacherProfile.id).limit(1)
    )
    fallback_teacher = fallback_result.scalar_one_or_none()
    if not fallback_teacher:
        raise HTTPException(status_code=400, detail="Нет активного преподавателя для записи оценки")
    return fallback_teacher


def _grade_percent(score: float, max_score: float) -> float:
    if not max_score or max_score <= 0:
        return 0.0
    return max(0.0, min(100.0, (float(score) / float(max_score)) * 100.0))


def _gpa_from_percent(percent: float) -> float:
    return round(max(0.0, min(4.0, percent / 25.0)), 2)


async def _recalculate_student_gpa(db: AsyncSession, student_id: int) -> float:
    student = await db.get(StudentProfile, student_id)
    if not student:
        return 0.0

    result = await db.execute(
        select(Grade, Subject.credits)
        .join(Subject, Subject.id == Grade.subject_id, isouter=True)
        .where(Grade.student_id == student_id)
    )
    rows = result.all()

    if not rows:
        student.gpa = 0.0
        student.total_credits = 0
        await db.flush()
        return 0.0

    by_subject: dict[int, dict[str, float]] = {}
    for grade, credits in rows:
        weight = float(grade.weight or 1.0)
        if weight <= 0:
            weight = 1.0
        bucket = by_subject.setdefault(
            grade.subject_id,
            {"score": 0.0, "weight": 0.0, "credits": float(credits or 1)},
        )
        bucket["score"] += _grade_percent(grade.score, grade.max_score) * weight
        bucket["weight"] += weight

    weighted_percent = 0.0
    total_credits = 0.0
    for bucket in by_subject.values():
        if bucket["weight"] <= 0:
            continue
        subject_percent = bucket["score"] / bucket["weight"]
        credits = max(1.0, bucket["credits"])
        weighted_percent += subject_percent * credits
        total_credits += credits

    average_percent = weighted_percent / total_credits if total_credits else 0.0
    student.gpa = _gpa_from_percent(average_percent)
    student.total_credits = int(total_credits)
    await db.flush()
    return student.gpa


async def _add_grade_notifications(db: AsyncSession, grade: Grade) -> None:
    student = await db.get(StudentProfile, grade.student_id)
    if not student:
        return

    subject = await db.get(Subject, grade.subject_id)
    topic = await db.get(Topic, grade.topic_id) if grade.topic_id else None
    subject_name = subject.name if subject else "предмет"
    topic_part = f" по теме «{topic.display_name}»" if topic else ""
    percent = _grade_percent(grade.score, grade.max_score)

    db.add(Notification(
        user_id=student.user_id,
        title="Новая оценка",
        message=f"Вы получили {grade.score:g}/{grade.max_score:g} по предмету «{subject_name}»{topic_part}.",
        notification_type="grade",
        related_url="/education/grades",
    ))

    if percent < 60:
        db.add(Notification(
            user_id=student.user_id,
            title="Нужна работа над темой",
            message=(
                f"Оценка {percent:.0f}% по предмету «{subject_name}»{topic_part} ниже порога. "
                "Индивидуальный план построит шаги по этой теме."
            ),
            notification_type="warning",
            related_url="/ai/plan",
        ))


async def _add_today_exam_notifications(
    db: AsyncSession,
    current_user: User,
    schedules: List[Schedule],
    subjects_map: dict[int, Subject],
) -> None:
    if current_user.role != UserRole.STUDENT:
        return

    today_start = datetime.combine(datetime.now().date(), datetime.min.time())
    for schedule in schedules:
        lesson_type = (schedule.lesson_type or "").lower()
        if lesson_type not in {"exam", "final"}:
            continue

        subject = subjects_map.get(schedule.subject_id)
        subject_name = subject.name if subject else "предмет"
        message = (
            f"Сегодня экзамен по предмету «{subject_name}» "
            f"в {schedule.start_time.strftime('%H:%M')}."
        )
        existing = await db.execute(
            select(Notification.id).where(
                Notification.user_id == current_user.id,
                Notification.notification_type == "schedule",
                Notification.related_url == "/education/schedule",
                Notification.message == message,
                Notification.created_at >= today_start,
            )
        )
        if existing.scalar_one_or_none():
            continue
        db.add(Notification(
            user_id=current_user.id,
            title="Сегодня экзамен",
            message=message,
            notification_type="schedule",
            related_url="/education/schedule",
        ))


def _dedupe_schedules(schedules: List[Schedule]) -> List[Schedule]:
    seen = set()
    result: List[Schedule] = []
    for item in schedules:
        key = (
            item.group_id,
            item.subject_id,
            item.teacher_id,
            item.day_of_week,
            item.start_time,
            item.end_time,
            item.room,
            item.lesson_type,
        )
        if key in seen:
            continue
        seen.add(key)
        result.append(item)
    return result


async def _add_chat_notifications(db: AsyncSession, chat_id: int, sender: User, content: str) -> None:
    member_rows = await db.execute(
        select(ChatMember.user_id).where(
            ChatMember.chat_id == chat_id,
            ChatMember.user_id != sender.id,
        )
    )
    preview = (content or "").strip()
    if len(preview) > 120:
        preview = preview[:117] + "..."
    for user_id in member_rows.scalars().all():
        db.add(Notification(
            user_id=user_id,
            title="Новое сообщение",
            message=f"{sender.full_name}: {preview}",
            notification_type="message",
            related_url=f"/social/chat/{chat_id}",
        ))






@posts_router.post("/", status_code=status.HTTP_201_CREATED)
async def create_post(
    body: PostCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Создать новый пост."""
    try:
        pt = PostType(body.post_type)
    except ValueError:
        pt = PostType.NEWS

    post = Post(
        author_id=current_user.id,
        post_type=pt,
        title=body.title,
        content=body.content,
        tags=body.tags,
        is_published=True,
        published_at=datetime.utcnow(),
    )
    db.add(post)
    await db.commit()
    await db.refresh(post)
    return {
        "id": post.id,
        "title": post.title,
        "content": post.content,
        "post_type": post.post_type.value,
        "tags": post.tags or [],
        "likes_count": 0,
        "comments_count": 0,
        "views_count": 0,
        "is_pinned": False,
        "created_at": post.created_at.isoformat(),
        "liked_by_me": False,
        "author": _user_display(current_user),
    }


@posts_router.post("/{post_id}/like")
async def toggle_like(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Поставить / убрать лайк."""
    post = await db.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Пост не найден")

    existing = await db.execute(
        select(PostLike).where(and_(PostLike.post_id == post_id, PostLike.user_id == current_user.id))
    )
    like = existing.scalar_one_or_none()

    if like:
        await db.delete(like)
        post.likes_count = max(0, post.likes_count - 1)
        liked = False
    else:
        db.add(PostLike(post_id=post_id, user_id=current_user.id))
        post.likes_count += 1
        liked = True

    await db.commit()
    return {"liked": liked, "likes_count": post.likes_count}


@posts_router.get("/{post_id}/comments")
async def get_comments(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Комментарии к посту (только верхний уровень)."""
    result = await db.execute(
        select(Comment)
        .where(and_(Comment.post_id == post_id, Comment.parent_id == None, Comment.is_deleted == False))
        .order_by(Comment.created_at.asc())
    )
    comments = result.scalars().all()

    author_ids = list({c.author_id for c in comments})
    authors_result = await db.execute(select(User).where(User.id.in_(author_ids)))
    authors = {u.id: u for u in authors_result.scalars().all()}

    return [
        {
            "id": c.id,
            "content": c.content,
            "created_at": c.created_at.isoformat(),
            "likes_count": c.likes_count,
            "author": _user_display(authors[c.author_id]) if c.author_id in authors else None,
        }
        for c in comments
    ]


@posts_router.post("/{post_id}/comments", status_code=status.HTTP_201_CREATED)
async def add_comment(
    post_id: int,
    body: CommentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Добавить комментарий."""
    post = await db.get(Post, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Пост не найден")

    comment = Comment(
        post_id=post_id,
        author_id=current_user.id,
        content=body.content,
        parent_id=body.parent_id,
    )
    db.add(comment)
    post.comments_count += 1
    await db.commit()
    await db.refresh(comment)

    return {
        "id": comment.id,
        "content": comment.content,
        "created_at": comment.created_at.isoformat(),
        "likes_count": 0,
        "author": _user_display(current_user),
    }


# ===========================================================================
# CHAT
# ===========================================================================

chat_router = APIRouter()


class ChatCreateBody(BaseModel):
    user_id: int  # Получатель (для private чата)


class MessageSend(BaseModel):
    content: str = Field(..., min_length=1)


async def _get_chat_or_404(chat_id: int, user: User, db: AsyncSession) -> Chat:
    chat = await db.get(Chat, chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Чат не найден")
    # Убеждаемся, что пользователь является участником
    member = await db.execute(
        select(ChatMember).where(and_(ChatMember.chat_id == chat_id, ChatMember.user_id == user.id))
    )
    if not member.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Нет доступа к чату")
    return chat


@chat_router.get("/")
async def list_chats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Список чатов текущего пользователя."""
    memberships_result = await db.execute(
        select(ChatMember).where(ChatMember.user_id == current_user.id)
    )
    memberships = memberships_result.scalars().all()
    chat_ids = [m.chat_id for m in memberships]

    if not chat_ids:
        return []

    chats_result = await db.execute(
        select(Chat).where(and_(Chat.id.in_(chat_ids), Chat.is_active == True))
        .order_by(Chat.last_message_at.desc().nullslast())
    )
    chats = chats_result.scalars().all()

    output = []
    for chat in chats:
        # Найти другого участника (для private чата)
        other_user = None
        if chat.chat_type == ChatType.PRIVATE:
            all_members_result = await db.execute(
                select(ChatMember).where(and_(ChatMember.chat_id == chat.id, ChatMember.user_id != current_user.id))
            )
            other_member = all_members_result.scalar_one_or_none()
            if other_member:
                other_user = await db.get(User, other_member.user_id)

        # Последнее сообщение
        last_msg_result = await db.execute(
            select(Message)
            .where(and_(Message.chat_id == chat.id, Message.is_deleted == False))
            .order_by(Message.created_at.desc()).limit(1)
        )
        last_msg = last_msg_result.scalar_one_or_none()

        output.append({
            "id": chat.id,
            "name": (chat.name or (f"{other_user.first_name} {other_user.last_name}" if other_user else "Чат")),
            "chat_type": chat.chat_type.value,
            "avatar_url": chat.avatar_url or (other_user.avatar_url if other_user else None),
            "other_user": _user_display(other_user) if other_user else None,
            "last_message": {"content": last_msg.content, "created_at": last_msg.created_at.isoformat()} if last_msg else None,
            "created_at": chat.created_at.isoformat(),
        })
    return output


@chat_router.post("/", status_code=status.HTTP_201_CREATED)
async def create_or_open_chat(
    body: ChatCreateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Открыть (или создать) личный чат с пользователем."""
    if body.user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Нельзя создать чат с собой")

    other_user = await db.get(User, body.user_id)
    if not other_user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")

    # Ищем существующий private чат между двумя пользователями
    # Находим чаты, в которых состоит текущий пользователь
    my_chats_result = await db.execute(
        select(ChatMember.chat_id).where(ChatMember.user_id == current_user.id)
    )
    my_chat_ids = set(my_chats_result.scalars().all())

    # Из них – в каких состоит другой пользователь
    other_chats_result = await db.execute(
        select(ChatMember.chat_id).where(
            and_(ChatMember.user_id == body.user_id, ChatMember.chat_id.in_(my_chat_ids))
        )
    )
    common_chat_ids = other_chats_result.scalars().all()

    if common_chat_ids:
        existing_private = await db.execute(
            select(Chat).where(and_(Chat.id.in_(common_chat_ids), Chat.chat_type == ChatType.PRIVATE))
        )
        chat = existing_private.scalar_one_or_none()
        if chat:
            return {"id": chat.id, "created": False}

    # Создаём новый чат
    chat = Chat(
        chat_type=ChatType.PRIVATE,
        created_by_id=current_user.id,
        last_message_at=datetime.utcnow(),
        is_active=True,
    )
    db.add(chat)
    await db.flush()

    db.add(ChatMember(chat_id=chat.id, user_id=current_user.id, role="admin"))
    db.add(ChatMember(chat_id=chat.id, user_id=body.user_id, role="member"))
    await db.commit()
    await db.refresh(chat)

    return {"id": chat.id, "created": True}


@chat_router.get("/{chat_id}/messages")
async def get_messages(
    chat_id: int,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """История сообщений чата."""
    await _get_chat_or_404(chat_id, current_user, db)

    result = await db.execute(
        select(Message)
        .where(and_(Message.chat_id == chat_id, Message.is_deleted == False))
        .order_by(Message.created_at.asc())
        .offset(skip).limit(limit)
    )
    messages = result.scalars().all()

    sender_ids = list({m.sender_id for m in messages})
    senders_result = await db.execute(select(User).where(User.id.in_(sender_ids)))
    senders = {u.id: u for u in senders_result.scalars().all()}

    return [
        {
            "id": m.id,
            "content": m.content,
            "created_at": m.created_at.isoformat(),
            "is_mine": m.sender_id == current_user.id,
            "sender": _user_display(senders[m.sender_id]) if m.sender_id in senders else None,
        }
        for m in messages
    ]


@chat_router.post("/{chat_id}/messages", status_code=status.HTTP_201_CREATED)
async def send_message(
    chat_id: int,
    body: MessageSend,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Отправить сообщение."""
    chat = await _get_chat_or_404(chat_id, current_user, db)

    msg = Message(
        chat_id=chat_id,
        sender_id=current_user.id,
        content=body.content,
        message_type=MessageType.TEXT,
    )
    db.add(msg)
    chat.last_message_at = datetime.utcnow()
    await db.commit()
    await db.refresh(msg)

    return {
        "id": msg.id,
        "content": msg.content,
        "created_at": msg.created_at.isoformat(),
        "is_mine": True,
        "sender": _user_display(current_user),
    }


# ===========================================================================
# USERS (full CRUD)
# ===========================================================================

users_router = APIRouter()


def _user_full(u: User) -> dict:
    return {
        "id": u.id,
        "first_name": u.first_name,
        "last_name": u.last_name,
        "middle_name": u.middle_name,
        "email": u.email,
        "phone": u.phone,
        "iin": u.iin,
        "role": u.role.value if u.role else "student",
        "avatar_url": _user_avatar_url(u),
        "banner_url": _user_banner_url(u),
        "is_active": u.is_active,
        "is_online": u.is_online,
        "verification_status": u.verification_status.value if u.verification_status else "unverified",
        "last_seen": u.last_seen.isoformat() if u.last_seen else None,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


def _user_contact(u: User) -> dict:
    return {
        "id": u.id,
        "first_name": u.first_name,
        "last_name": u.last_name,
        "email": u.email,
        "role": u.role.value if u.role else "student",
        "avatar_url": _user_avatar_url(u),
        "banner_url": _user_banner_url(u),
        "is_active": u.is_active,
        "is_online": u.is_online,
        "last_seen": u.last_seen.isoformat() if u.last_seen else None,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


def _user_search_clause(search: Optional[str]):
    if not search:
        return None

    term = search.strip()
    if not term:
        return None

    pattern = f"%{term}%"
    full_name = User.first_name + " " + User.last_name
    reverse_full_name = User.last_name + " " + User.first_name

    return or_(
        User.first_name.ilike(pattern),
        User.last_name.ilike(pattern),
        User.middle_name.ilike(pattern),
        User.email.ilike(pattern),
        User.phone.ilike(pattern),
        User.iin.ilike(pattern),
        full_name.ilike(pattern),
        reverse_full_name.ilike(pattern),
    )


@users_router.get("/")
async def get_users(
    skip: int = 0,
    limit: int = 50,
    role: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    filters = [User.is_active == True]
    if role:
        try:
            filters.append(User.role == UserRole(role))
        except ValueError:
            pass
    search_clause = _user_search_clause(search)
    if search_clause is not None:
        filters.append(search_clause)

    q = select(User).where(and_(*filters))
    q = q.order_by(User.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(q)
    users = result.scalars().all()
    total = (await db.execute(select(func.count(User.id)).where(and_(*filters)))).scalar_one()
    serializer = _user_full if _is_admin_like(current_user) else _user_contact
    return {"items": [serializer(u) for u in users], "total": total}


class UserUpdateBody(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    email: Optional[str] = None
    phone: Optional[str] = None


class SelfUserUpdateBody(BaseModel):
    email: Optional[str] = None
    bio: Optional[str] = None
    social_links: Optional[dict[str, Any]] = None
    preferred_language: Optional[str] = None


@users_router.put("/{user_id}")
async def update_user(
    user_id: int,
    body: UserUpdateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    if body.first_name is not None:
        user.first_name = body.first_name
    if body.last_name is not None:
        user.last_name = body.last_name
    if body.middle_name is not None:
        user.middle_name = body.middle_name
    if body.role is not None:
        try:
            user.role = UserRole(body.role)
        except ValueError:
            raise HTTPException(status_code=400, detail="Неверная роль")
    if body.is_active is not None:
        user.is_active = body.is_active
    if body.email is not None:
        user.email = body.email
    if body.phone is not None:
        user.phone = body.phone
    await db.commit()
    await db.refresh(user)
    return _user_full(user)


@users_router.patch("/me")
async def update_me(
    body: SelfUserUpdateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if body.email is not None:
        normalized_email = body.email.strip().lower()
        if normalized_email:
            existing = await db.execute(
                select(User).where(User.email == normalized_email, User.id != current_user.id)
            )
            if existing.scalar_one_or_none():
                raise HTTPException(status_code=400, detail="Email already exists")
            current_user.email = normalized_email
        else:
            current_user.email = None

    if body.bio is not None:
        current_user.bio = body.bio
    if body.social_links is not None:
        current_user.social_links = body.social_links
    if body.preferred_language is not None:
        current_user.preferred_language = body.preferred_language

    await db.commit()
    await db.refresh(current_user)
    return _user_full(current_user)


@users_router.delete("/{user_id}")
async def deactivate_user(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    user.is_active = False
    await db.commit()
    return {"ok": True}


@users_router.get("/me/dashboard")
async def my_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Персональные данные текущего пользователя для дашборда."""
    data: dict = {"role": current_user.role.value, "user": _user_full(current_user)}

    # --- Student data ---
    sp_result = await db.execute(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    )
    sp = sp_result.scalar_one_or_none()
    if sp:
        await _recalculate_student_gpa(db, sp.id)
        data["student_profile"] = {
            "id": sp.id, "student_id": sp.student_id,
            "gpa": sp.gpa, "group_id": sp.group_id,
            "current_course": sp.current_course.value if sp.current_course else None,
            "education_type": sp.education_type,
            "payment_type": sp.payment_type,
            "scholarship_status": sp.scholarship_status,
            "total_credits": sp.total_credits,
        }
        # My grades (last 30)
        grades_r = await db.execute(
            select(Grade).where(Grade.student_id == sp.id).order_by(Grade.graded_at.desc()).limit(30)
        )
        grades = grades_r.scalars().all()
        # Subject map
        sids = list({g.subject_id for g in grades})
        subj_map = {}
        if sids:
            sr = await db.execute(select(Subject).where(Subject.id.in_(sids)))
            subj_map = {s.id: s.name for s in sr.scalars().all()}
        data["grades"] = [
            {
                "id": g.id, "subject": subj_map.get(g.subject_id, "—"),
                "grade_type": g.grade_type.value, "score": g.score, "max_score": g.max_score,
                "graded_at": g.graded_at.isoformat() if g.graded_at else None,
            }
            for g in grades
        ]
        # Subject averages
        from collections import defaultdict
        subj_scores: dict = defaultdict(list)
        for g in grades:
            subj_scores[g.subject_id].append(g.score)
        data["subject_averages"] = [
            {"subject_id": sid, "subject_name": subj_map.get(sid, "—"), "average": round(sum(sc)/len(sc), 1)}
            for sid, sc in subj_scores.items()
        ]
        # Points
        from models.bonuses import StudentPoints as SP
        pts_r = await db.execute(select(SP).where(SP.student_id == sp.id))
        pts = pts_r.scalar_one_or_none()
        if pts:
            data["points"] = {
                "total_points": pts.total_points, "available_points": pts.available_points,
                "level": pts.level, "xp": pts.current_xp,
                "streak": pts.daily_streak, "best_streak": pts.best_streak,
            }
        # My group
        if sp.group_id:
            grp = await db.get(Group, sp.group_id)
            if grp:
                data["group"] = {"id": grp.id, "name": grp.name}

    # --- Teacher data ---
    tp_result = await db.execute(
        select(TeacherProfile).where(TeacherProfile.user_id == current_user.id)
    )
    tp = tp_result.scalar_one_or_none()
    if tp:
        data["teacher_profile"] = {
            "id": tp.id, "teacher_id": tp.teacher_id,
            "position": tp.position, "academic_degree": tp.academic_degree,
            "experience_years": tp.experience_years, "office": tp.office,
        }
        group_ids = await _teacher_allowed_group_ids(db, tp, current_user)
        curator_ids_r = await db.execute(
            select(Group.id).where(Group.curator_id == current_user.id, Group.is_active == True)
        )
        curator_group_ids = {row[0] for row in curator_ids_r.all()}
        dashboard_groups = []
        curated_student_count = 0
        if group_ids:
            group_rows = await db.execute(
                select(Group).where(Group.id.in_(group_ids), Group.is_active == True)
            )
            groups = group_rows.scalars().all()
            for group in groups:
                cnt = (await db.execute(
                    select(func.count(StudentProfile.id)).where(
                        StudentProfile.group_id == group.id,
                        StudentProfile.is_active == True,
                    )
                )).scalar_one()
                curated_student_count += cnt
                dashboard_groups.append({
                    "id": group.id,
                    "name": group.name,
                    "student_count": cnt,
                    "is_curator": group.id in curator_group_ids,
                })
        data["curated_groups"] = dashboard_groups
        data["curated_student_count"] = curated_student_count
        # My subjects (via teacher_subjects)
        from sqlalchemy import text
        ts_r = await db.execute(text(
            "SELECT s.id, s.name, s.code, s.credits, s.semester FROM subjects s "
            "JOIN teacher_subjects ts ON ts.subject_id = s.id "
            "WHERE ts.teacher_id = :tid"
        ), {"tid": tp.id})
        data["my_subjects"] = [{"id": r[0], "name": r[1], "code": r[2], "credits": r[3], "semester": r[4]} for r in ts_r.fetchall()]

    return data


@users_router.get("/{user_id}/social-profile")
async def get_user_social_profile(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from models.smart_learning import SessionEvent

    user = await db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=404, detail="РџРѕР»СЊР·РѕРІР°С‚РµР»СЊ РЅРµ РЅР°Р№РґРµРЅ")

    serializer = _user_full if current_user.id == user.id or _is_admin_like(current_user) else _user_contact
    data: dict = {
        "user": serializer(user),
        "student_profile": None,
        "teacher_profile": None,
        "group": None,
        "stats": {},
        "recent_activities": [],
    }

    sp_result = await db.execute(select(StudentProfile).where(StudentProfile.user_id == user.id))
    sp = sp_result.scalar_one_or_none()
    if sp:
        await _recalculate_student_gpa(db, sp.id)
        data["student_profile"] = {
            "id": sp.id,
            "student_id": sp.student_id,
            "gpa": sp.gpa,
            "current_course": sp.current_course.value if sp.current_course else None,
            "education_type": sp.education_type,
            "payment_type": sp.payment_type,
            "scholarship_status": sp.scholarship_status,
            "total_credits": sp.total_credits,
        }
        if sp.group_id:
            group = await db.get(Group, sp.group_id)
            if group:
                data["group"] = {"id": group.id, "name": group.name}

    tp_result = await db.execute(select(TeacherProfile).where(TeacherProfile.user_id == user.id))
    tp = tp_result.scalar_one_or_none()
    if tp:
        data["teacher_profile"] = {
            "id": tp.id,
            "teacher_id": tp.teacher_id,
            "position": tp.position,
            "academic_degree": tp.academic_degree,
            "experience_years": tp.experience_years,
            "office": tp.office,
        }

    posts_count = (await db.execute(
        select(func.count(Post.id)).where(Post.author_id == user.id, Post.is_published == True)
    )).scalar_one()
    messages_count = (await db.execute(
        select(func.count(Message.id)).where(Message.sender_id == user.id, Message.is_deleted == False)
    )).scalar_one()
    chats_count = (await db.execute(
        select(func.count(ChatMember.id)).where(ChatMember.user_id == user.id)
    )).scalar_one()
    activity_since = datetime.utcnow() - timedelta(days=14)
    activity_count = (await db.execute(
        select(func.count(SessionEvent.id)).where(
            SessionEvent.user_id == user.id,
            SessionEvent.created_at >= activity_since,
        )
    )).scalar_one()

    data["stats"] = {
        "posts_count": posts_count,
        "messages_count": messages_count,
        "chats_count": chats_count,
        "activity_count_14d": activity_count,
    }

    recent_events = (await db.execute(
        select(SessionEvent)
        .where(SessionEvent.user_id == user.id)
        .order_by(SessionEvent.created_at.desc())
        .limit(6)
    )).scalars().all()

    recent_posts = (await db.execute(
        select(Post)
        .where(Post.author_id == user.id, Post.is_published == True)
        .order_by(Post.created_at.desc())
        .limit(3)
    )).scalars().all()

    activities = [
        {
            "type": "session_event",
            "title": event.event_type,
            "description": None,
            "page_url": event.page_url,
            "metadata": event.event_metadata or {},
            "created_at": event.created_at.isoformat() if event.created_at else None,
        }
        for event in recent_events
    ]
    activities.extend([
        {
            "type": "post",
            "title": post.title,
            "description": post.content[:160] if post.content else None,
            "page_url": "/social/posts",
            "metadata": {"post_type": post.post_type.value if post.post_type else "news"},
            "created_at": post.created_at.isoformat() if post.created_at else None,
        }
        for post in recent_posts
    ])

    activities.sort(key=lambda item: item.get("created_at") or "", reverse=True)
    data["recent_activities"] = activities[:8]
    return data


@users_router.get("/{user_id}")
async def get_user_public(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user = await db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    if current_user.id == user.id or _is_admin_like(current_user):
        return _user_full(user)
    return _user_contact(user)


# ===========================================================================
# STUDENTS
# ===========================================================================

students_router = APIRouter()


@students_router.get("/")
async def get_students(
    skip: int = 0,
    limit: int = 50,
    group_id: Optional[int] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(StudentProfile).where(StudentProfile.is_active == True)
    if group_id:
        q = q.where(StudentProfile.group_id == group_id)
    q = q.offset(skip).limit(limit)
    result = await db.execute(q)
    profiles = result.scalars().all()

    user_ids = [p.user_id for p in profiles]
    if user_ids:
        users_result = await db.execute(select(User).where(User.id.in_(user_ids)))
        users_map = {u.id: u for u in users_result.scalars().all()}
    else:
        users_map = {}

    items = []
    for p in profiles:
        await _recalculate_student_gpa(db, p.id)
        u = users_map.get(p.user_id)
        if search and u:
            full = f"{u.first_name} {u.last_name}".lower()
            if search.lower() not in full:
                continue
        items.append({
            "id": p.id,
            "student_id": p.student_id,
            "user": _user_display(u) if u else None,
            "group_id": p.group_id,
            "current_course": p.current_course.value if p.current_course else None,
            "gpa": p.gpa,
            "education_type": p.education_type,
            "payment_type": p.payment_type,
            "scholarship_status": p.scholarship_status,
            "enrollment_date": p.enrollment_date.isoformat() if p.enrollment_date else None,
        })

    total = (await db.execute(select(func.count(StudentProfile.id)).where(StudentProfile.is_active == True))).scalar_one()
    return {"items": items, "total": total}


@students_router.get("/{student_id}")
async def get_student_detail(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = await db.get(StudentProfile, student_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Студент не найден")
    await _recalculate_student_gpa(db, profile.id)
    u = await db.get(User, profile.user_id)
    grades_result = await db.execute(
        select(Grade).where(Grade.student_id == student_id).order_by(Grade.graded_at.desc()).limit(20)
    )
    grades = grades_result.scalars().all()
    subject_ids = list({g.subject_id for g in grades})
    subjects_map = {}
    if subject_ids:
        subjects_result = await db.execute(select(Subject).where(Subject.id.in_(subject_ids)))
        subjects_map = {s.id: s for s in subjects_result.scalars().all()}
    topic_ids = list({g.topic_id for g in grades if g.topic_id})
    topics_map = {}
    if topic_ids:
        topics_result = await db.execute(select(Topic).where(Topic.id.in_(topic_ids)))
        topics_map = {t.id: t for t in topics_result.scalars().all()}
    return {
        "profile": {
            "id": profile.id,
            "student_id": profile.student_id,
            "gpa": profile.gpa,
            "current_course": profile.current_course.value if profile.current_course else None,
            "education_type": profile.education_type,
            "payment_type": profile.payment_type,
        },
        "user": _user_full(u) if u else None,
        "grades": [
            {
                "id": g.id,
                "subject_id": g.subject_id,
                "subject_name": subjects_map[g.subject_id].name if g.subject_id in subjects_map else None,
                "subject_credits": subjects_map[g.subject_id].credits if g.subject_id in subjects_map else None,
                "topic_id": g.topic_id,
                "topic_name": topics_map[g.topic_id].display_name if g.topic_id in topics_map else None,
                "score": g.score,
                "max_score": g.max_score,
                "grade_type": g.grade_type.value if g.grade_type else None,
                "week_number": g.week_number,
                "graded_at": g.graded_at.isoformat() if g.graded_at else None,
                "comment": g.comment,
            }
            for g in grades
        ],
    }


# ===========================================================================
# TEACHERS
# ===========================================================================

teachers_router = APIRouter()


@teachers_router.get("/")
async def get_teachers(
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TeacherProfile).where(TeacherProfile.is_active == True).offset(skip).limit(limit)
    )
    profiles = result.scalars().all()
    user_ids = [p.user_id for p in profiles]
    if user_ids:
        users_result = await db.execute(select(User).where(User.id.in_(user_ids)))
        users_map = {u.id: u for u in users_result.scalars().all()}
    else:
        users_map = {}

    items = []
    for p in profiles:
        u = users_map.get(p.user_id)
        items.append({
            "id": p.id,
            "teacher_id": p.teacher_id,
            "user": _user_display(u) if u else None,
            "position": p.position,
            "academic_degree": p.academic_degree,
            "experience_years": p.experience_years,
            "department_id": p.department_id,
            "office": p.office,
        })

    total = (await db.execute(select(func.count(TeacherProfile.id)).where(TeacherProfile.is_active == True))).scalar_one()
    return {"items": items, "total": total}


# ===========================================================================
# SUBJECTS
# ===========================================================================

subjects_router = APIRouter()
topics_router = APIRouter()


class SubjectCreateBody(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    code: str = Field(..., min_length=1, max_length=50)
    credits: int = 3
    semester: Optional[str] = None
    course_year: Optional[int] = None
    description: Optional[str] = None
    is_elective: bool = False


class SubjectUpdateBody(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    credits: Optional[int] = None
    semester: Optional[str] = None
    course_year: Optional[int] = None
    description: Optional[str] = None
    is_elective: Optional[bool] = None
    is_active: Optional[bool] = None


class TopicBody(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    name: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = None
    week_number: Optional[int] = None
    order: Optional[int] = None
    order_num: Optional[int] = None
    learning_outcomes: Optional[str] = None
    hours: Optional[int] = None
    lesson_type: Optional[str] = None


def _serialize_subject(subject: Subject) -> dict:
    return {
        "id": subject.id,
        "name": subject.name,
        "code": subject.code,
        "credits": subject.credits,
        "semester": subject.semester.value if subject.semester else None,
        "course_year": subject.course_year.value if subject.course_year else None,
        "is_elective": subject.is_elective,
        "description": subject.description,
        "is_active": subject.is_active,
        "created_at": subject.created_at.isoformat() if subject.created_at else None,
    }


def _serialize_topic(topic: Topic) -> dict:
    order_num = topic.order_num or 1
    title = topic.title or topic.name
    return {
        "id": topic.id,
        "subject_id": topic.subject_id,
        "name": topic.name,
        "title": title,
        "title_kz": None,
        "title_en": None,
        "description": topic.description,
        "order_num": order_num,
        "week_number": order_num,
        "order": order_num,
        "learning_outcomes": None,
        "hours": 2,
        "lesson_type": "lecture",
        "is_active": topic.is_active,
    }


def _parse_semester(value: Optional[str]) -> Optional[SemesterType]:
    if not value:
        return None
    try:
        return SemesterType(value)
    except ValueError:
        return None


def _parse_course_year(value: Optional[int]):
    if value is None:
        return None
    from models.education import CourseYear
    try:
        return CourseYear(int(value))
    except (TypeError, ValueError):
        return None


def _require_subject_admin(user: User) -> None:
    if user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.DEAN, UserRole.DEPARTMENT_HEAD):
        raise HTTPException(status_code=403, detail="Нет прав для управления предметами")


@subjects_router.get("")
@subjects_router.get("/")
async def get_subjects(
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Subject).where(Subject.is_active == True).order_by(Subject.name).offset(skip).limit(limit)
    )
    subjects = result.scalars().all()
    total = (await db.execute(select(func.count(Subject.id)).where(Subject.is_active == True))).scalar_one()
    return {"items": [_serialize_subject(s) for s in subjects], "total": total}


@subjects_router.get("/{subject_id}")
async def get_subject(
    subject_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subject = await db.get(Subject, subject_id)
    if not subject or not subject.is_active:
        raise HTTPException(status_code=404, detail="Предмет не найден")
    return _serialize_subject(subject)


@subjects_router.post("", status_code=status.HTTP_201_CREATED)
@subjects_router.post("/", status_code=status.HTTP_201_CREATED)
async def create_subject(
    body: SubjectCreateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_subject_admin(current_user)
    existing = (await db.execute(select(Subject).where(Subject.code == body.code))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Предмет с таким кодом уже существует")
    subject = Subject(
        name=body.name,
        code=body.code,
        credits=body.credits,
        semester=_parse_semester(body.semester),
        course_year=_parse_course_year(body.course_year),
        description=body.description,
        is_elective=body.is_elective,
        is_active=True,
    )
    db.add(subject)
    await db.commit()
    await db.refresh(subject)
    return _serialize_subject(subject)


@subjects_router.put("/{subject_id}")
async def update_subject(
    subject_id: int,
    body: SubjectUpdateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_subject_admin(current_user)
    subject = await db.get(Subject, subject_id)
    if not subject or not subject.is_active:
        raise HTTPException(status_code=404, detail="Предмет не найден")
    data = body.model_dump(exclude_unset=True)
    for field in ("name", "code", "credits", "description", "is_elective", "is_active"):
        if field in data:
            setattr(subject, field, data[field])
    if "semester" in data:
        subject.semester = _parse_semester(data["semester"])
    if "course_year" in data:
        subject.course_year = _parse_course_year(data["course_year"])
    await db.commit()
    await db.refresh(subject)
    return _serialize_subject(subject)


@subjects_router.delete("/{subject_id}")
async def delete_subject(
    subject_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_subject_admin(current_user)
    subject = await db.get(Subject, subject_id)
    if not subject:
        raise HTTPException(status_code=404, detail="Предмет не найден")
    subject.is_active = False
    await db.commit()
    return {"ok": True}


@topics_router.get("")
@topics_router.get("/")
async def get_topics(
    subject_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Topic).where(Topic.is_active == True)
    if subject_id:
        q = q.where(Topic.subject_id == subject_id)
    q = q.order_by(Topic.order_num, Topic.id)
    topics = (await db.execute(q)).scalars().all()
    return [_serialize_topic(t) for t in topics]


@subjects_router.get("/{subject_id}/topics")
async def get_subject_topics(
    subject_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subject = await db.get(Subject, subject_id)
    if not subject or not subject.is_active:
        raise HTTPException(status_code=404, detail="Предмет не найден")
    topics = (await db.execute(
        select(Topic)
        .where(Topic.subject_id == subject_id, Topic.is_active == True)
        .order_by(Topic.order_num, Topic.id)
    )).scalars().all()
    return {"topics": [_serialize_topic(t) for t in topics]}


@subjects_router.post("/{subject_id}/topics", status_code=status.HTTP_201_CREATED)
async def create_subject_topic(
    subject_id: int,
    body: TopicBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_subject_admin(current_user)
    subject = await db.get(Subject, subject_id)
    if not subject or not subject.is_active:
        raise HTTPException(status_code=404, detail="Предмет не найден")
    title = (body.title or body.name or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Название темы обязательно")
    order_num = body.order_num or body.order or body.week_number or 1
    topic = Topic(
        subject_id=subject_id,
        name=title,
        title=title,
        description=body.description,
        order_num=order_num,
        is_active=True,
    )
    db.add(topic)
    await db.commit()
    await db.refresh(topic)
    return _serialize_topic(topic)


@subjects_router.put("/{subject_id}/topics/{topic_id}")
async def update_subject_topic(
    subject_id: int,
    topic_id: int,
    body: TopicBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_subject_admin(current_user)
    topic = await db.get(Topic, topic_id)
    if not topic or topic.subject_id != subject_id or not topic.is_active:
        raise HTTPException(status_code=404, detail="Тема не найдена")
    title = (body.title or body.name or "").strip()
    if title:
        topic.name = title
        topic.title = title
    if body.description is not None:
        topic.description = body.description
    order_num = body.order_num or body.order or body.week_number
    if order_num is not None:
        topic.order_num = order_num
    await db.commit()
    await db.refresh(topic)
    return _serialize_topic(topic)


@subjects_router.delete("/{subject_id}/topics/{topic_id}")
async def delete_subject_topic(
    subject_id: int,
    topic_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_subject_admin(current_user)
    topic = await db.get(Topic, topic_id)
    if not topic or topic.subject_id != subject_id:
        raise HTTPException(status_code=404, detail="Тема не найдена")
    topic.is_active = False
    await db.commit()
    return {"ok": True}


# ===========================================================================
# GRADES
# ===========================================================================

grades_router = APIRouter()


class GradeCreateBody(BaseModel):
    student_id: int
    subject_id: int
    topic_id: Optional[int] = None
    grade_type: str = "homework"
    score: float
    max_score: float = 100
    weight: float = 1.0
    comment: Optional[str] = None
    academic_year: str = "2024-2025"
    semester: str = "fall"
    week_number: Optional[int] = None
    graded_at: Optional[str] = None


class WeeklyGradeItem(BaseModel):
    student_id: int
    score: Optional[float] = None
    comment: Optional[str] = None


class WeeklyBulkGradeBody(BaseModel):
    group_id: int
    subject_id: int
    week_number: int = Field(..., ge=1, le=15)
    grades: List[WeeklyGradeItem]
    academic_year: str = "2025-2026"
    semester: str = "fall"


@grades_router.get("/")
async def get_grades(
    student_id: Optional[int] = None,
    subject_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Grade)

    # Auto-filter: students see only their grades
    effective_student_id = student_id
    if not effective_student_id and current_user.role == UserRole.STUDENT:
        sp_r = await db.execute(
            select(StudentProfile).where(StudentProfile.user_id == current_user.id)
        )
        sp = sp_r.scalar_one_or_none()
        if sp:
            effective_student_id = sp.id
    if effective_student_id:
        q = q.where(Grade.student_id == effective_student_id)

    if subject_id:
        q = q.where(Grade.subject_id == subject_id)
    q = q.order_by(Grade.graded_at.desc()).offset(skip).limit(limit)
    result = await db.execute(q)
    grades = result.scalars().all()

    # Load subject names
    sids = list({g.subject_id for g in grades})
    subj_map: dict = {}
    if sids:
        sr = await db.execute(select(Subject).where(Subject.id.in_(sids)))
        subj_map = {s.id: s for s in sr.scalars().all()}
    topic_ids = list({g.topic_id for g in grades if g.topic_id})
    topic_map: dict = {}
    if topic_ids:
        tr = await db.execute(select(Topic).where(Topic.id.in_(topic_ids)))
        topic_map = {t.id: t for t in tr.scalars().all()}

    return [
        {
            "id": g.id,
            "student_id": g.student_id,
            "subject_id": g.subject_id,
            "subject_name": subj_map[g.subject_id].name if g.subject_id in subj_map else None,
            "subject_credits": subj_map[g.subject_id].credits if g.subject_id in subj_map else None,
            "topic_id": g.topic_id,
            "topic_name": topic_map[g.topic_id].display_name if g.topic_id in topic_map else None,
            "grade_type": g.grade_type.value if g.grade_type else None,
            "score": g.score,
            "max_score": g.max_score,
            "weight": g.weight,
            "comment": g.comment,
            "academic_year": g.academic_year,
            "semester": g.semester.value if g.semester else None,
            "week_number": g.week_number,
            "graded_at": g.graded_at.isoformat() if g.graded_at else None,
        }
        for g in grades
    ]


@grades_router.post("/", status_code=status.HTTP_201_CREATED)
async def create_grade(
    body: GradeCreateBody,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Создать оценку (для преподавателей и админов)."""
    if current_user.role not in (UserRole.TEACHER, UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.DEPARTMENT_HEAD):
        raise HTTPException(status_code=403, detail="Нет прав для выставления оценок")
    teacher = await _resolve_teacher_for_grade(db, current_user, body.subject_id)
    teacher_id = teacher.id

    if body.max_score <= 0:
        raise HTTPException(status_code=400, detail="max_score must be greater than 0")
    if body.score < 0 or body.score > body.max_score:
        raise HTTPException(status_code=400, detail="score must be between 0 and max_score")

    from models.education import GradeType, SemesterType
    try:
        gt = GradeType(body.grade_type)
    except ValueError:
        gt = GradeType.HOMEWORK
    try:
        sem = SemesterType(body.semester)
    except ValueError:
        sem = SemesterType.FALL

    graded_at = _parse_grade_datetime(body.graded_at)
    week_number = body.week_number
    if gt == GradeType.WEEKLY and not week_number:
        week_number = _infer_week_from_date(graded_at, sem, body.academic_year)

    topic_id = await _infer_topic_id_for_grade(db, body.subject_id, week_number, body.topic_id)
    await _ensure_teacher_can_grade(
        db, current_user, teacher, body.student_id, body.subject_id, topic_id
    )

    grade = Grade(
        student_id=body.student_id,
        subject_id=body.subject_id,
        teacher_id=teacher_id,
        topic_id=topic_id,
        grade_type=gt,
        score=body.score,
        max_score=body.max_score,
        weight=body.weight,
        comment=body.comment,
        academic_year=body.academic_year,
        semester=sem,
        week_number=week_number,
        graded_at=graded_at,
    )
    db.add(grade)
    await db.flush()
    new_gpa = await _recalculate_student_gpa(db, body.student_id)
    await _add_grade_notifications(db, grade)
    await db.commit()
    await db.refresh(grade)

    # Anomaly detection
    from services.anomaly_service import detect_grade_anomaly
    await detect_grade_anomaly(db, teacher_id, body.student_id, body.subject_id, body.score)

    return {"id": grade.id, "score": grade.score, "created": True, "student_gpa": new_gpa}


# ===========================================================================
# SCHEDULE
# ===========================================================================

schedule_router = APIRouter()


# Обрабатываем как /api/schedule, так и /api/schedule/
@schedule_router.get("")
@schedule_router.get("/")
async def get_schedule(
    group_id: Optional[int] = None,
    day: Optional[str] = None,
    today: Optional[bool] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Schedule).where(Schedule.is_active == True)

    # If today=true, filter to current day of week
    if today:
        from models.education import DayOfWeek
        import calendar
        weekday = datetime.now().isoweekday()  # 1=Mon..7=Sun
        try:
            day_enum = DayOfWeek(weekday)
            q = q.where(Schedule.day_of_week == day_enum)
        except ValueError:
            pass

    # Auto-filter by student's group if no explicit group_id
    if not group_id and current_user.role == UserRole.STUDENT:
        sp_r = await db.execute(
            select(StudentProfile).where(StudentProfile.user_id == current_user.id)
        )
        sp = sp_r.scalar_one_or_none()
        if sp and sp.group_id:
            group_id = sp.group_id

    # For teachers — show schedules where they teach
    if not group_id and current_user.role in (UserRole.TEACHER, UserRole.CURATOR):
        tp_r = await db.execute(
            select(TeacherProfile).where(TeacherProfile.user_id == current_user.id)
        )
        tp = tp_r.scalar_one_or_none()
        if tp:
            q = q.where(Schedule.teacher_id == tp.id)

    if group_id:
        q = q.where(Schedule.group_id == group_id)
    if day:
        from models.education import DayOfWeek
        try:
            q = q.where(Schedule.day_of_week == DayOfWeek(day))
        except ValueError:
            pass
    q = q.order_by(Schedule.day_of_week, Schedule.start_time)
    result = await db.execute(q)
    schedules = _dedupe_schedules(result.scalars().all())

    # Load subjects and teachers for display
    subject_ids = list({s.subject_id for s in schedules})
    teacher_ids = list({s.teacher_id for s in schedules})
    subjects_map = {}
    teachers_map = {}
    if subject_ids:
        res = await db.execute(select(Subject).where(Subject.id.in_(subject_ids)))
        subjects_map = {s.id: s for s in res.scalars().all()}
    if teacher_ids:
        res = await db.execute(select(TeacherProfile).where(TeacherProfile.id.in_(teacher_ids)))
        for tp in res.scalars().all():
            teachers_map[tp.id] = tp

    # Load teacher users
    teacher_user_ids = [tp.user_id for tp in teachers_map.values()]
    teacher_users = {}
    if teacher_user_ids:
        res = await db.execute(select(User).where(User.id.in_(teacher_user_ids)))
        teacher_users = {u.id: u for u in res.scalars().all()}

    if today:
        await _add_today_exam_notifications(db, current_user, schedules, subjects_map)

    items = []
    for s in schedules:
        subj = subjects_map.get(s.subject_id)
        tp = teachers_map.get(s.teacher_id)
        tu = teacher_users.get(tp.user_id) if tp else None
        items.append({
            "id": s.id,
            "group_id": s.group_id,
            "subject": {"id": subj.id, "name": subj.name, "code": subj.code} if subj else None,
            "teacher": _user_display(tu) if tu else None,
            "day_of_week": s.day_of_week.name.lower() if s.day_of_week else None,
            "start_time": s.start_time.isoformat() if s.start_time else None,
            "end_time": s.end_time.isoformat() if s.end_time else None,
            "room": s.room,
            "lesson_type": s.lesson_type,
        })
    return items


# ===========================================================================
# COURSES (external)
# ===========================================================================

courses_router = APIRouter()


@courses_router.get("/")
async def get_courses(
    skip: int = 0,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from models.ai_learning import ExternalCourse
    result = await db.execute(
        select(ExternalCourse).offset(skip).limit(limit)
    )
    courses = result.scalars().all()
    return [
        {
            "id": c.id,
            "title": c.title,
            "description": getattr(c, "description", None),
            "platform": c.platform.value if hasattr(c, "platform") and c.platform else None,
            "url": getattr(c, "url", None),
            "category": c.category.value if hasattr(c, "category") and c.category else None,
            "level": getattr(c, "level", None),
            "duration_hours": getattr(c, "duration_hours", None),
            "rating": getattr(c, "rating", None),
        }
        for c in courses
    ]


# ===========================================================================
# BONUSES
# ===========================================================================

bonuses_router = APIRouter()


@bonuses_router.get("")
@bonuses_router.get("/")
async def get_bonuses(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from models.bonuses import Bonus, StudentBonus, StudentPoints
    # Get student profile
    profile_result = await db.execute(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    )
    profile = profile_result.scalar_one_or_none()

    # Available bonuses
    bonuses_result = await db.execute(select(Bonus).where(Bonus.is_active == True))
    bonuses = bonuses_result.scalars().all()

    # Student points
    points = None
    my_bonuses = []
    if profile:
        pts_result = await db.execute(
            select(StudentPoints).where(StudentPoints.student_id == profile.id)
        )
        pts = pts_result.scalar_one_or_none()
        if pts:
            points = {"total_points": pts.total_points, "available_points": pts.available_points, "level": pts.level}

        sb_result = await db.execute(
            select(StudentBonus).where(StudentBonus.student_id == profile.id)
        )
        my_bonuses = [
            {"id": sb.id, "bonus_id": sb.bonus_id, "status": sb.status.value if sb.status else None}
            for sb in sb_result.scalars().all()
        ]

    return {
        "bonuses": [
            {
                "id": b.id,
                "title": b.name,
                "name": b.name,
                "description": b.description,
                "bonus_type": b.bonus_type.value if b.bonus_type else None,
                "points_cost": b.points,
                "points": b.points,
                "reward_value": b.reward_value,
                "max_claims": b.max_claims,
                "current_claims": b.current_claims,
                "is_active": b.is_active,
                "requirements": b.requirements,
            }
            for b in bonuses
        ],
        "my_bonuses": my_bonuses,
        "points": points,
    }


@bonuses_router.get("/transactions")
async def get_transactions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get point transactions for the current student."""
    from models.bonuses import PointsTransaction, StudentPoints
    profile_result = await db.execute(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    )
    profile = profile_result.scalar_one_or_none()
    if not profile:
        return {"transactions": [], "points": None}
    pts_result = await db.execute(
        select(StudentPoints).where(StudentPoints.student_id == profile.id)
    )
    pts = pts_result.scalar_one_or_none()
    points = None
    if pts:
        points = {
            "total_points": pts.total_points,
            "available_points": pts.available_points,
            "level": pts.level,
            "current_xp": pts.current_xp,
            "daily_streak": pts.daily_streak,
            "best_streak": pts.best_streak,
        }
    txn_result = await db.execute(
        select(PointsTransaction)
        .where(PointsTransaction.student_id == profile.id)
        .order_by(PointsTransaction.created_at.desc())
        .limit(30)
    )
    txns = txn_result.scalars().all()
    return {
        "transactions": [
            {
                "id": t.id,
                "type": t.transaction_type,
                "points": t.amount,
                "description": t.reason,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in txns
        ],
        "points": points,
    }


@bonuses_router.post("/claim/{bonus_id}")
async def claim_bonus(
    bonus_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Обменять баллы на бонус."""
    from models.bonuses import Bonus, StudentBonus, StudentPoints, PointsTransaction, BonusStatus

    profile_result = await db.execute(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    )
    profile = profile_result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=400, detail="Профиль студента не найден")

    bonus = await db.get(Bonus, bonus_id)
    if not bonus or not bonus.is_active:
        raise HTTPException(status_code=404, detail="Бонус не найден или неактивен")

    if bonus.max_claims and bonus.current_claims >= bonus.max_claims:
        raise HTTPException(status_code=400, detail="Лимит бонуса исчерпан")

    # Check if already claimed
    existing = await db.execute(
        select(StudentBonus).where(
            StudentBonus.student_id == profile.id,
            StudentBonus.bonus_id == bonus_id,
            StudentBonus.status.in_([BonusStatus.CLAIMED, BonusStatus.AVAILABLE]),
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Вы уже получили этот бонус")

    # Check points
    pts_result = await db.execute(
        select(StudentPoints).where(StudentPoints.student_id == profile.id)
    )
    pts = pts_result.scalar_one_or_none()
    if not pts or pts.available_points < bonus.points:
        raise HTTPException(status_code=400, detail="Недостаточно баллов")

    # Deduct points
    pts.available_points -= bonus.points
    pts.spent_points += bonus.points

    # Create student bonus
    sb = StudentBonus(
        student_id=profile.id,
        bonus_id=bonus_id,
        status=BonusStatus.CLAIMED,
    )
    db.add(sb)

    # Record transaction
    txn = PointsTransaction(
        student_id=profile.id,
        amount=-bonus.points,
        reason=f"Обмен на бонус: {bonus.name}",
        transaction_type="spend",
        related_object_type="bonus",
        related_object_id=bonus.id,
    )
    db.add(txn)

    # Update bonus counter
    bonus.current_claims += 1

    await db.commit()
    return {"success": True, "message": f"Бонус «{bonus.name}» получен!", "remaining_points": pts.available_points}


@bonuses_router.get("/achievements")
async def get_my_achievements(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Все достижения + какие получил текущий пользователь."""
    from models.bonuses import Achievement, StudentAchievement, StudentPoints

    profile_result = await db.execute(
        select(StudentProfile).where(StudentProfile.user_id == current_user.id)
    )
    profile = profile_result.scalar_one_or_none()

    all_ach = (await db.execute(
        select(Achievement).where(Achievement.is_active == True).order_by(Achievement.id)
    )).scalars().all()

    earned_ids: set[int] = set()
    if profile:
        earned_rows = (await db.execute(
            select(StudentAchievement.achievement_id).where(StudentAchievement.student_id == profile.id)
        )).scalars().all()
        earned_ids = set(earned_rows)

    # Points / level
    points_data = None
    if profile:
        pts = (await db.execute(
            select(StudentPoints).where(StudentPoints.student_id == profile.id)
        )).scalar_one_or_none()
        if pts:
            points_data = {
                "total_points": pts.total_points,
                "available_points": pts.available_points,
                "level": pts.level,
                "daily_streak": pts.daily_streak,
                "best_streak": pts.best_streak,
            }

    items = []
    for a in all_ach:
        items.append({
            "id": a.id,
            "name": a.name,
            "description": a.description,
            "category": a.category.value if a.category else None,
            "icon_url": a.icon_url,
            "badge_color": a.badge_color,
            "points": a.points,
            "rarity": a.rarity,
            "unlocked": a.id in earned_ids,
        })

    return {"achievements": items, "points": points_data}


# ===========================================================================
# ATTENDANCE — просмотр и отметка посещаемости
# ===========================================================================

attendance_router = APIRouter()


class AttendanceMark(BaseModel):
    student_id: int
    schedule_id: int
    date: str  # ISO date string
    status: str  # present / absent / late / excused
    comment: Optional[str] = None


class AttendanceBulkMark(BaseModel):
    schedule_id: int
    date: str
    records: List[AttendanceMark]


@attendance_router.get("")
@attendance_router.get("/")
async def get_attendance(
    subject_id: Optional[int] = None,
    group_id: Optional[int] = None,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Посещаемость: студент видит свою, учитель — своих студентов."""
    from models.education import Attendance, AttendanceStatus, Schedule

    # Determine target students
    if current_user.role == UserRole.STUDENT:
        sp_r = await db.execute(select(StudentProfile).where(StudentProfile.user_id == current_user.id))
        sp = sp_r.scalar_one_or_none()
        if not sp:
            return []
        target_ids = [sp.id]
    elif current_user.role in (UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN, UserRole.DEPARTMENT_HEAD):
        # For teachers: show attendance of students in their curated groups or where they teach
        q_groups = select(Group).where(Group.curator_id == current_user.id, Group.is_active == True)
        groups_r = await db.execute(q_groups)
        groups = groups_r.scalars().all()
        g_ids = [g.id for g in groups]

        if group_id:
            g_ids = [group_id]

        if g_ids:
            sp_q = select(StudentProfile).where(StudentProfile.group_id.in_(g_ids))
        else:
            sp_q = select(StudentProfile)
        sp_r = await db.execute(sp_q)
        target_ids = [s.id for s in sp_r.scalars().all()]
    else:
        # Admin — can view all, optionally filtered
        if group_id:
            sp_r = await db.execute(select(StudentProfile).where(StudentProfile.group_id == group_id))
            target_ids = [s.id for s in sp_r.scalars().all()]
        else:
            sp_r = await db.execute(select(StudentProfile))
            target_ids = [s.id for s in sp_r.scalars().all()]

    if not target_ids:
        return []

    q = select(Attendance).where(Attendance.student_id.in_(target_ids))
    if subject_id:
        # Filter through schedule
        sched_r = await db.execute(select(Schedule).where(Schedule.subject_id == subject_id, Schedule.is_active == True))
        sched_ids = [s.id for s in sched_r.scalars().all()]
        if sched_ids:
            q = q.where(Attendance.schedule_id.in_(sched_ids))
    if from_date:
        from datetime import date as date_type
        try:
            fd = date_type.fromisoformat(from_date)
            q = q.where(Attendance.date >= fd)
        except ValueError:
            pass
    if to_date:
        from datetime import date as date_type
        try:
            td = date_type.fromisoformat(to_date)
            q = q.where(Attendance.date <= td)
        except ValueError:
            pass

    q = q.order_by(Attendance.date.desc())
    result = await db.execute(q)
    attendances = result.scalars().all()

    # Enrich with schedule/subject/student info
    sched_ids_used = list({a.schedule_id for a in attendances})
    student_ids_used = list({a.student_id for a in attendances})

    scheds_map = {}
    if sched_ids_used:
        sr = await db.execute(select(Schedule).where(Schedule.id.in_(sched_ids_used)))
        for s in sr.scalars().all():
            scheds_map[s.id] = s

    subjects_map = {}
    subj_ids = list({s.subject_id for s in scheds_map.values()})
    if subj_ids:
        subj_r = await db.execute(select(Subject).where(Subject.id.in_(subj_ids)))
        for s in subj_r.scalars().all():
            subjects_map[s.id] = s

    students_map = {}
    users_map = {}
    if student_ids_used:
        sp_r2 = await db.execute(select(StudentProfile).where(StudentProfile.id.in_(student_ids_used)))
        for s in sp_r2.scalars().all():
            students_map[s.id] = s
        u_ids = list({s.user_id for s in students_map.values()})
        u_r = await db.execute(select(User).where(User.id.in_(u_ids)))
        for u in u_r.scalars().all():
            users_map[u.id] = u

    items = []
    for a in attendances:
        sched = scheds_map.get(a.schedule_id)
        subj = subjects_map.get(sched.subject_id) if sched else None
        sp = students_map.get(a.student_id)
        u = users_map.get(sp.user_id) if sp else None

        items.append({
            "id": a.id,
            "student_id": a.student_id,
            "student_name": f"{u.last_name} {u.first_name}" if u else "—",
            "schedule_id": a.schedule_id,
            "subject": subj.name if subj else "—",
            "subject_id": subj.id if subj else None,
            "date": a.date.isoformat() if a.date else None,
            "day": a.date.strftime("%a") if a.date else None,
            "status": a.status.value if a.status else "absent",
            "comment": a.comment,
            "start_time": sched.start_time.isoformat() if sched and sched.start_time else None,
        })
    return items


@attendance_router.get("/lesson/{schedule_id}/{date}")
async def get_lesson_attendance(
    schedule_id: int,
    date: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Посещаемость конкретного занятия — для отметки преподавателем."""
    from models.education import Attendance, Schedule
    from datetime import date as date_type

    if current_user.role not in (UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN,
                                  UserRole.DEPARTMENT_HEAD, UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Только преподаватели могут просматривать журнал")

    try:
        lesson_date = date_type.fromisoformat(date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Неверный формат даты")

    sched_r = await db.execute(select(Schedule).where(Schedule.id == schedule_id))
    sched = sched_r.scalar_one_or_none()
    if not sched:
        raise HTTPException(status_code=404, detail="Занятие не найдено")

    # Get all students in this group
    sp_r = await db.execute(select(StudentProfile).where(StudentProfile.group_id == sched.group_id, StudentProfile.is_active == True))
    students = sp_r.scalars().all()
    u_ids = [s.user_id for s in students]
    u_r = await db.execute(select(User).where(User.id.in_(u_ids)))
    users_by_id = {u.id: u for u in u_r.scalars().all()}

    # Get existing attendance records
    att_r = await db.execute(
        select(Attendance).where(Attendance.schedule_id == schedule_id, Attendance.date == lesson_date)
    )
    att_map = {a.student_id: a for a in att_r.scalars().all()}

    records = []
    for sp in students:
        u = users_by_id.get(sp.user_id)
        existing = att_map.get(sp.id)
        records.append({
            "student_id": sp.id,
            "student_name": f"{u.last_name} {u.first_name}" if u else "—",
            "student_code": sp.student_id,
            "avatar_url": u.avatar_url if u else None,
            "status": existing.status.value if existing else None,  # None = not yet marked
            "comment": existing.comment if existing else None,
            "attendance_id": existing.id if existing else None,
        })

    subj_r = await db.execute(select(Subject).where(Subject.id == sched.subject_id))
    subj = subj_r.scalar_one_or_none()

    return {
        "schedule_id": schedule_id,
        "date": date,
        "subject": subj.name if subj else "—",
        "room": sched.room,
        "lesson_type": sched.lesson_type,
        "start_time": sched.start_time.isoformat() if sched.start_time else None,
        "end_time": sched.end_time.isoformat() if sched.end_time else None,
        "records": records,
    }


@attendance_router.post("/mark")
async def mark_attendance(
    body: AttendanceBulkMark,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Отметить посещаемость для всего занятия (batch)."""
    from models.education import Attendance, AttendanceStatus, Schedule
    from datetime import date as date_type

    if current_user.role not in (UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN,
                                  UserRole.DEPARTMENT_HEAD, UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Только преподаватели могут отмечать посещаемость")

    try:
        lesson_date = date_type.fromisoformat(body.date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Неверный формат даты")

    sched_r = await db.execute(select(Schedule).where(Schedule.id == body.schedule_id))
    sched = sched_r.scalar_one_or_none()
    if not sched:
        raise HTTPException(status_code=404, detail="Занятие не найдено")

    created = 0
    updated = 0
    for rec in body.records:
        try:
            att_status = AttendanceStatus(rec.status)
        except ValueError:
            continue

        # Upsert
        att_r = await db.execute(
            select(Attendance).where(
                Attendance.student_id == rec.student_id,
                Attendance.schedule_id == body.schedule_id,
                Attendance.date == lesson_date,
            )
        )
        existing = att_r.scalar_one_or_none()
        if existing:
            existing.status = att_status
            existing.comment = rec.comment
            updated += 1
        else:
            db.add(Attendance(
                student_id=rec.student_id,
                schedule_id=body.schedule_id,
                date=lesson_date,
                status=att_status,
                comment=rec.comment,
                marked_by=current_user.id,
            ))
            created += 1

    await db.commit()
    return {"ok": True, "created": created, "updated": updated}


@attendance_router.get("/stats")
async def get_attendance_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Статистика посещаемости (для текущего студента или группы куратора)."""
    from models.education import Attendance, AttendanceStatus

    if current_user.role == UserRole.STUDENT:
        sp_r = await db.execute(select(StudentProfile).where(StudentProfile.user_id == current_user.id))
        sp = sp_r.scalar_one_or_none()
        if not sp:
            return {"rate": 0, "total": 0, "present": 0, "absent": 0, "late": 0, "excused": 0}
        att_r = await db.execute(select(Attendance).where(Attendance.student_id == sp.id))
    else:
        q_groups = select(Group).where(Group.curator_id == current_user.id, Group.is_active == True)
        groups_r = await db.execute(q_groups)
        g_ids = [g.id for g in groups_r.scalars().all()]
        sp_ids = []
        if g_ids:
            sp_r2 = await db.execute(select(StudentProfile).where(StudentProfile.group_id.in_(g_ids)))
            sp_ids = [s.id for s in sp_r2.scalars().all()]
        if not sp_ids:
            return {"rate": 0, "total": 0, "present": 0, "absent": 0, "late": 0, "excused": 0}
        att_r = await db.execute(select(Attendance).where(Attendance.student_id.in_(sp_ids)))

    atts = att_r.scalars().all()
    total = len(atts)
    present = sum(1 for a in atts if a.status == AttendanceStatus.PRESENT)
    absent = sum(1 for a in atts if a.status == AttendanceStatus.ABSENT)
    late = sum(1 for a in atts if a.status == AttendanceStatus.LATE)
    excused = sum(1 for a in atts if a.status == AttendanceStatus.EXCUSED)
    rate = round((present + late * 0.5) / total * 100) if total > 0 else 0
    return {"rate": rate, "total": total, "present": present, "absent": absent, "late": late, "excused": excused}


# ===========================================================================
# TEACHER — специфические эндпоинты для преподавателей
# ===========================================================================

teacher_router = APIRouter()


@teacher_router.get("/my-groups")
async def get_my_groups(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Группы: кураторство + группы в которых преподаватель ведёт предметы."""
    if current_user.role not in (
        UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN, UserRole.DEPARTMENT_HEAD,
        UserRole.ADMIN, UserRole.SUPER_ADMIN,
    ):
        raise HTTPException(status_code=403, detail="Только преподаватели")

    # 1. Groups where curator
    if _is_admin_like(current_user):
        groups_r = await db.execute(select(Group).where(Group.is_active == True))
    else:
        groups_r = await db.execute(
            select(Group).where(Group.curator_id == current_user.id, Group.is_active == True)
        )
    curator_groups = groups_r.scalars().all()
    group_ids = {g.id for g in curator_groups}
    group_map = {g.id: g for g in curator_groups}
    curator_group_ids = set(group_ids)

    # 2. Groups where teacher teaches via schedule
    tp = None
    if not _is_admin_like(current_user):
        tp_r = await db.execute(select(TeacherProfile).where(TeacherProfile.user_id == current_user.id))
        tp = tp_r.scalar_one_or_none()
    if tp:
        from models.education import Schedule as Sched
        sched_r = await db.execute(
            select(Sched.group_id).where(Sched.teacher_id == tp.id, Sched.is_active == True).distinct()
        )
        taught_gids = {r[0] for r in sched_r.all()}
        new_gids = taught_gids - group_ids
        if new_gids:
            extra_r = await db.execute(select(Group).where(Group.id.in_(new_gids), Group.is_active == True))
            for g in extra_r.scalars().all():
                group_map[g.id] = g
                group_ids.add(g.id)

    result = []
    for gid in sorted(group_ids):
        g = group_map[gid]
        if _is_admin_like(current_user):
            subject_rows = await db.execute(
                select(Schedule.subject_id)
                .where(Schedule.group_id == g.id, Schedule.is_active == True)
                .distinct()
            )
            group_subject_ids = sorted({row[0] for row in subject_rows.all()})
        elif tp:
            group_subject_ids = sorted(await _teacher_allowed_subject_ids_for_group(db, tp, current_user, g.id))
        else:
            group_subject_ids = []

        sp_r = await db.execute(
            select(StudentProfile).where(StudentProfile.group_id == g.id, StudentProfile.is_active == True)
        )
        students = sp_r.scalars().all()
        u_ids = [s.user_id for s in students]
        u_r = await db.execute(select(User).where(User.id.in_(u_ids))) if u_ids else None
        users_by_id = {u.id: u for u in (u_r.scalars().all() if u_r else [])}

        student_list = []
        for sp in students:
            await _recalculate_student_gpa(db, sp.id)
            u = users_by_id.get(sp.user_id)
            if u:
                student_list.append({
                    "id": sp.id,
                    "user_id": sp.user_id,
                    "student_id": sp.student_id,
                    "name": f"{u.last_name} {u.first_name} {u.middle_name or ''}".strip(),
                    "first_name": u.first_name,
                    "last_name": u.last_name,
                    "email": u.email,
                    "avatar_url": _user_avatar_url(u),
                    "banner_url": _user_banner_url(u),
                    "gpa": sp.gpa,
                    "payment_type": sp.payment_type,
                    "scholarship_status": sp.scholarship_status,
                    "current_course": sp.current_course.value if sp.current_course else None,
                })

        result.append({
            "id": g.id,
            "name": g.name,
            "course_year": g.course_year.value if g.course_year else None,
            "enrollment_year": g.enrollment_year,
            "student_count": len(students),
            "max_students": g.max_students,
            "is_curator": gid in curator_group_ids,
            "subject_ids": group_subject_ids,
            "students": student_list,
        })

    return result


@teacher_router.get("/my-subjects")
async def get_my_subjects(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Предметы, которые ведёт текущий преподаватель."""
    if current_user.role not in (
        UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN, UserRole.DEPARTMENT_HEAD,
        UserRole.ADMIN, UserRole.SUPER_ADMIN,
    ):
        raise HTTPException(status_code=403, detail="Только преподаватели")

    if _is_admin_like(current_user):
        rows = await db.execute(
            select(Subject).where(Subject.is_active == True).order_by(Subject.name)
        )
        return [
            {
                "id": s.id,
                "name": s.name,
                "code": s.code,
                "credits": s.credits,
                "semester": s.semester.value if s.semester else None,
            }
            for s in rows.scalars().all()
        ]

    tp_r = await db.execute(select(TeacherProfile).where(TeacherProfile.user_id == current_user.id))
    tp = tp_r.scalar_one_or_none()
    if not tp:
        return []

    from sqlalchemy import text
    rows = await db.execute(
        text("SELECT s.id, s.name, s.code, s.credits, s.semester FROM subjects s JOIN teacher_subjects ts ON ts.subject_id = s.id WHERE ts.teacher_id = :tid AND s.is_active = TRUE"),
        {"tid": tp.id}
    )
    subjects = []
    for row in rows:
        subjects.append({"id": row[0], "name": row[1], "code": row[2], "credits": row[3], "semester": row[4]})
    return subjects


@teacher_router.get("/my-students")
async def get_my_students(
    group_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Все студенты из групп куратора И из групп, в которых препод ведёт предметы."""
    if current_user.role not in (
        UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN, UserRole.DEPARTMENT_HEAD,
        UserRole.ADMIN, UserRole.SUPER_ADMIN,
    ):
        raise HTTPException(status_code=403, detail="Только преподаватели")

    if _is_admin_like(current_user):
        if group_id:
            g_ids = {group_id}
        else:
            groups_r = await db.execute(select(Group.id).where(Group.is_active == True))
            g_ids = {row[0] for row in groups_r.all()}
    else:
        # Curator groups
        groups_r = await db.execute(
            select(Group).where(Group.curator_id == current_user.id, Group.is_active == True)
        )
        g_ids = {g.id for g in groups_r.scalars().all()}

        # Taught groups via schedule
        tp_r = await db.execute(select(TeacherProfile).where(TeacherProfile.user_id == current_user.id))
        tp = tp_r.scalar_one_or_none()
        if tp:
            from models.education import Schedule as Sched
            sched_r = await db.execute(
                select(Sched.group_id).where(Sched.teacher_id == tp.id, Sched.is_active == True).distinct()
            )
            g_ids |= {r[0] for r in sched_r.all()}

        if group_id and group_id in g_ids:
            g_ids = {group_id}
        elif not g_ids:
            return []

    # Load group names
    grp_r = await db.execute(select(Group).where(Group.id.in_(g_ids)))
    groups_by_id = {g.id: g for g in grp_r.scalars().all()}

    sp_r = await db.execute(
        select(StudentProfile).where(StudentProfile.group_id.in_(g_ids), StudentProfile.is_active == True)
    )
    students = sp_r.scalars().all()
    u_ids = [s.user_id for s in students]
    u_r = await db.execute(select(User).where(User.id.in_(u_ids)))
    users_by_id = {u.id: u for u in u_r.scalars().all()}

    # Load grades for each student
    sp_ids = [s.id for s in students]
    from models.education import Grade
    grades_r = await db.execute(select(Grade).where(Grade.student_id.in_(sp_ids)))
    grades_by_student: dict = {}
    for g in grades_r.scalars().all():
        grades_by_student.setdefault(g.student_id, []).append(_grade_percent(g.score, g.max_score))

    result = []
    for sp in students:
        await _recalculate_student_gpa(db, sp.id)
        u = users_by_id.get(sp.user_id)
        if not u:
            continue
        scores = grades_by_student.get(sp.id, [])
        avg = round(sum(scores) / len(scores), 1) if scores else 0.0
        full_name = f"{u.last_name} {u.first_name} {u.middle_name or ''}".strip()
        grp = groups_by_id.get(sp.group_id)
        result.append({
            "id": sp.id,
            "user_id": sp.user_id,
            "student_id": sp.student_id,
            "name": f"{u.last_name} {u.first_name}",
            "full_name": full_name,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "email": u.email,
            "avatar_url": _user_avatar_url(u),
            "banner_url": _user_banner_url(u),
            "group_id": sp.group_id,
            "group_name": grp.name if grp else "—",
            "gpa": sp.gpa,
            "avg_score": avg,
            "payment_type": sp.payment_type,
            "scholarship_status": sp.scholarship_status,
            "scholarship": sp.scholarship_status not in (None, "none", ""),
        })

    return result


@teacher_router.get("/schedule")
async def get_teacher_schedule(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Расписание занятий преподавателя."""
    from models.education import Schedule

    if current_user.role not in (UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN, UserRole.DEPARTMENT_HEAD):
        raise HTTPException(status_code=403, detail="Только преподаватели")

    tp_r = await db.execute(select(TeacherProfile).where(TeacherProfile.user_id == current_user.id))
    tp = tp_r.scalar_one_or_none()
    if not tp:
        return []

    sched_r = await db.execute(
        select(Schedule).where(Schedule.teacher_id == tp.id, Schedule.is_active == True)
        .order_by(Schedule.day_of_week, Schedule.start_time)
    )
    scheds = _dedupe_schedules(sched_r.scalars().all())

    subj_ids = list({s.subject_id for s in scheds})
    grp_ids = list({s.group_id for s in scheds})

    subjects_map = {}
    if subj_ids:
        r = await db.execute(select(Subject).where(Subject.id.in_(subj_ids)))
        subjects_map = {s.id: s for s in r.scalars().all()}

    groups_map = {}
    if grp_ids:
        r = await db.execute(select(Group).where(Group.id.in_(grp_ids)))
        groups_map = {g.id: g for g in r.scalars().all()}

    result = []
    for s in scheds:
        subj = subjects_map.get(s.subject_id)
        grp = groups_map.get(s.group_id)
        result.append({
            "id": s.id,
            "group_id": s.group_id,
            "group_name": grp.name if grp else "—",
            "subject": {"id": subj.id, "name": subj.name, "code": subj.code} if subj else None,
            "day_of_week": s.day_of_week.name.lower() if s.day_of_week else None,
            "start_time": s.start_time.isoformat() if s.start_time else None,
            "end_time": s.end_time.isoformat() if s.end_time else None,
            "room": s.room,
            "lesson_type": s.lesson_type,
        })
    return result


@teacher_router.post("/grades")
async def teacher_add_grade(
    body: dict,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Добавить оценку студенту. Тело: {student_id, subject_id, grade_type, score, comment}."""
    from models.education import Grade, GradeType, SemesterType

    if current_user.role not in (
        UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN, UserRole.DEPARTMENT_HEAD,
        UserRole.ADMIN, UserRole.SUPER_ADMIN,
    ):
        raise HTTPException(status_code=403, detail="Только преподаватели могут выставлять оценки")

    try:
        gt = GradeType(body.get("grade_type", "classwork"))
    except ValueError:
        gt = GradeType.CLASSWORK

    academic_year = body.get("academic_year", "2025-2026")
    try:
        sem = SemesterType(body.get("semester", "fall"))
    except ValueError:
        sem = SemesterType.FALL
    graded_at = _parse_grade_datetime(body.get("graded_at"))

    score = float(body.get("score", 0))
    max_score = float(body.get("max_score", 100))
    if max_score <= 0:
        raise HTTPException(status_code=400, detail="max_score must be greater than 0")
    if score < 0 or score > max_score:
        raise HTTPException(status_code=400, detail="Оценка должна быть от 0 до 100")

    subject_id = int(body["subject_id"])
    tp = await _resolve_teacher_for_grade(db, current_user, subject_id)
    topic_id = body.get("topic_id")
    if topic_id in ("", None):
        topic_id = None
    else:
        topic_id = int(topic_id)
        topic = await db.get(Topic, topic_id)
        if not topic or topic.subject_id != subject_id or not topic.is_active:
            raise HTTPException(status_code=400, detail="Topic does not belong to selected subject")

    week_number = body.get("week_number")
    if week_number in ("", None):
        week_number = None
    else:
        week_number = int(week_number)
    if gt == GradeType.WEEKLY and not week_number:
        week_number = _infer_week_from_date(graded_at, sem, academic_year)

    topic_id = await _infer_topic_id_for_grade(db, subject_id, week_number, topic_id)

    await _ensure_teacher_can_grade(
        db, current_user, tp, int(body["student_id"]), subject_id, topic_id
    )

    grade = Grade(
        student_id=int(body["student_id"]),
        subject_id=subject_id,
        teacher_id=tp.id,
        topic_id=topic_id,
        grade_type=gt,
        score=score,
        max_score=max_score,
        weight=float(body.get("weight", 1.0)),
        comment=body.get("comment"),
        academic_year=academic_year,
        semester=sem,
        week_number=week_number,
        graded_at=graded_at,
    )
    db.add(grade)
    await db.flush()
    new_gpa = await _recalculate_student_gpa(db, int(body["student_id"]))
    await _add_grade_notifications(db, grade)
    await db.commit()
    await db.refresh(grade)

    # Anomaly detection
    from services.anomaly_service import detect_grade_anomaly
    await detect_grade_anomaly(db, tp.id, int(body["student_id"]), subject_id, score)

    return {"id": grade.id, "score": grade.score, "grade_type": grade.grade_type.value, "student_gpa": new_gpa}


@grades_router.post("/weekly-bulk")
@teacher_router.post("/grades/weekly-bulk")
async def teacher_bulk_weekly_grades(
    body: WeeklyBulkGradeBody,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Сохранить оценки из журнальной таблицы: предмет + неделя + баллы студентов."""
    from models.education import Grade, GradeType, SemesterType

    logger.info(
        "Bulk weekly grades requested user={} role={} group={} subject={} week={} items={}",
        current_user.id,
        current_user.role.value if current_user.role else None,
        body.group_id,
        body.subject_id,
        body.week_number,
        len(body.grades),
    )

    if current_user.role not in (
        UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN, UserRole.DEPARTMENT_HEAD,
        UserRole.ADMIN, UserRole.SUPER_ADMIN,
    ):
        raise HTTPException(status_code=403, detail="Только преподаватели могут выставлять оценки")

    try:
        sem = SemesterType(body.semester)
    except ValueError:
        sem = SemesterType.FALL

    teacher_profile = await _resolve_teacher_for_grade(db, current_user, body.subject_id)
    topic_id = await _infer_topic_id_for_grade(db, body.subject_id, body.week_number, None)
    graded_at = _grade_datetime_for_week(body.academic_year, sem, body.week_number)

    saved: list[Grade] = []
    changed: list[Grade] = []
    affected_student_ids: set[int] = set()

    for item in body.grades:
        if item.score is None:
            continue

        score = float(item.score)
        if score < 0 or score > 100:
            raise HTTPException(status_code=400, detail="Оценка должна быть от 0 до 100")

        student = await _ensure_teacher_can_grade(
            db, current_user, teacher_profile, item.student_id, body.subject_id, topic_id
        )
        if student.group_id != body.group_id:
            raise HTTPException(status_code=400, detail="Студент не входит в выбранную группу")

        existing_result = await db.execute(
            select(Grade)
            .where(
                Grade.student_id == item.student_id,
                Grade.subject_id == body.subject_id,
                Grade.week_number == body.week_number,
                Grade.grade_type == GradeType.WEEKLY,
            )
            .order_by(Grade.id.desc())
            .limit(1)
        )
        grade = existing_result.scalar_one_or_none()

        is_changed = True
        if grade:
            is_changed = (
                abs(float(grade.score) - score) > 0.0001
                or grade.topic_id != topic_id
                or (grade.comment or None) != (item.comment or None)
            )
            grade.teacher_id = teacher_profile.id
            grade.topic_id = topic_id
            grade.score = score
            grade.max_score = 100
            grade.weight = 1.0
            grade.comment = item.comment
            grade.academic_year = body.academic_year
            grade.semester = sem
            grade.graded_at = graded_at
        else:
            grade = Grade(
                student_id=item.student_id,
                subject_id=body.subject_id,
                teacher_id=teacher_profile.id,
                topic_id=topic_id,
                grade_type=GradeType.WEEKLY,
                score=score,
                max_score=100,
                weight=1.0,
                comment=item.comment,
                academic_year=body.academic_year,
                semester=sem,
                week_number=body.week_number,
                graded_at=graded_at,
            )
            db.add(grade)

        saved.append(grade)
        affected_student_ids.add(item.student_id)
        if is_changed:
            changed.append(grade)

    await db.flush()

    gpa_by_student: dict[int, float] = {}
    for student_id in affected_student_ids:
        gpa_by_student[student_id] = await _recalculate_student_gpa(db, student_id)

    for grade in changed:
        await _add_grade_notifications(db, grade)

    await db.commit()

    logger.info(
        "Bulk weekly grades saved user={} group={} subject={} week={} saved={} changed={}",
        current_user.id,
        body.group_id,
        body.subject_id,
        body.week_number,
        len(saved),
        len(changed),
    )

    return {
        "saved": len(saved),
        "changed": len(changed),
        "week_number": body.week_number,
        "topic_id": topic_id,
        "student_gpa": gpa_by_student,
    }


@teacher_router.get("/groups/{group_id}/grades")
async def get_group_grades(
    group_id: int,
    subject_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Оценки всех студентов группы по предмету."""
    from models.education import Grade

    if current_user.role not in (UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN,
                                  UserRole.DEPARTMENT_HEAD, UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")

    sp_r = await db.execute(
        select(StudentProfile).where(StudentProfile.group_id == group_id, StudentProfile.is_active == True)
    )
    students = sp_r.scalars().all()
    sp_ids = [s.id for s in students]
    u_ids = [s.user_id for s in students]

    u_r = await db.execute(select(User).where(User.id.in_(u_ids)))
    users_by_id = {u.id: u for u in u_r.scalars().all()}

    # Load grades
    g_q = select(Grade).where(Grade.student_id.in_(sp_ids))
    if subject_id:
        g_q = g_q.where(Grade.subject_id == subject_id)
    grades_r = await db.execute(g_q)
    grades = grades_r.scalars().all()

    # Group by student
    grades_by_student: dict = {}
    for g in grades:
        grades_by_student.setdefault(g.student_id, []).append(g)

    # Load subjects
    subj_ids_used = list({g.subject_id for g in grades})
    subj_map = {}
    if subj_ids_used:
        sr = await db.execute(select(Subject).where(Subject.id.in_(subj_ids_used)))
        subj_map = {s.id: s for s in sr.scalars().all()}
    topic_ids_used = list({g.topic_id for g in grades if g.topic_id})
    topic_map = {}
    if topic_ids_used:
        tr = await db.execute(select(Topic).where(Topic.id.in_(topic_ids_used)))
        topic_map = {t.id: t for t in tr.scalars().all()}

    result = []
    for sp in students:
        u = users_by_id.get(sp.user_id)
        student_name = f"{u.last_name} {u.first_name}" if u else "—"
        for g in grades_by_student.get(sp.id, []):
            result.append({
                "id": g.id,
                "student_id": sp.id,
                "student_name": student_name,
                "subject_id": g.subject_id,
                "subject_name": subj_map[g.subject_id].name if g.subject_id in subj_map else "—",
                "topic_id": g.topic_id,
                "topic_name": topic_map[g.topic_id].display_name if g.topic_id in topic_map else None,
                "grade_type": g.grade_type.value if g.grade_type else None,
                "score": g.score,
                "max_score": g.max_score,
                "week_number": g.week_number,
                "comment": g.comment,
                "created_at": g.graded_at.isoformat() if g.graded_at else None,
            })
    return result


@teacher_router.get("/students/{student_id}")
async def get_student_profile(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Полный профиль студента для преподавателя."""
    if current_user.role not in (UserRole.TEACHER, UserRole.CURATOR, UserRole.DEAN, UserRole.DEPARTMENT_HEAD):
        raise HTTPException(status_code=403, detail="Только преподаватели")

    sp = await db.get(StudentProfile, student_id)
    if not sp:
        raise HTTPException(status_code=404, detail="Студент не найден")

    await _recalculate_student_gpa(db, sp.id)
    u = await db.get(User, sp.user_id)
    if not u:
        raise HTTPException(status_code=404, detail="Пользователь не найден")

    # Group
    grp = await db.get(Group, sp.group_id) if sp.group_id else None

    # Grades
    from models.education import Grade
    grades_r = await db.execute(select(Grade).where(Grade.student_id == sp.id).order_by(Grade.graded_at.desc()))
    grades = grades_r.scalars().all()

    subj_ids = list({g.subject_id for g in grades})
    subj_map = {}
    if subj_ids:
        sr = await db.execute(select(Subject).where(Subject.id.in_(subj_ids)))
        subj_map = {s.id: s for s in sr.scalars().all()}
    topic_ids = list({g.topic_id for g in grades if g.topic_id})
    topic_map = {}
    if topic_ids:
        tr = await db.execute(select(Topic).where(Topic.id.in_(topic_ids)))
        topic_map = {t.id: t for t in tr.scalars().all()}

    grades_list = [{
        "id": g.id,
        "student_id": g.student_id,
        "subject_id": g.subject_id,
        "subject_credits": subj_map[g.subject_id].credits if g.subject_id in subj_map else None,
        "topic_id": g.topic_id,
        "topic_name": topic_map[g.topic_id].display_name if g.topic_id in topic_map else None,
        "subject_name": subj_map[g.subject_id].name if g.subject_id in subj_map else "—",
        "grade_type": g.grade_type.value if g.grade_type else None,
        "score": g.score,
        "max_score": g.max_score,
        "weight": g.weight,
        "week_number": g.week_number,
        "academic_year": g.academic_year,
        "semester": g.semester.value if g.semester else None,
        "comment": g.comment,
        "graded_at": g.graded_at.isoformat() if g.graded_at else None,
        "date": g.graded_at.isoformat() if g.graded_at else None,
    } for g in grades]

    # Attendance
    from models.education import Attendance
    att_r = await db.execute(select(Attendance).where(Attendance.student_id == sp.id).order_by(Attendance.date.desc()).limit(30))
    attendances = att_r.scalars().all()
    total_att = len(attendances)
    present_att = sum(1 for a in attendances if a.status == "present")

    return {
        "id": sp.id,
        "user_id": sp.user_id,
        "student_id": sp.student_id,
        "full_name": f"{u.last_name} {u.first_name} {u.middle_name or ''}".strip(),
        "first_name": u.first_name,
        "last_name": u.last_name,
        "email": u.email,
        "phone": u.phone,
        "avatar_url": _user_avatar_url(u),
        "banner_url": _user_banner_url(u),
        "group_id": sp.group_id,
        "group_name": grp.name if grp else "—",
        "gpa": sp.gpa,
        "payment_type": sp.payment_type,
        "scholarship_status": sp.scholarship_status,
        "current_course": sp.current_course.value if sp.current_course else None,
        "grades": grades_list,
        "attendance_rate": round(present_att / total_att, 2) if total_att > 0 else None,
        "attendance_total": total_att,
        "attendance_present": present_att,
    }


# ===========================================================================
# ADMIN — full dashboard + management
# ===========================================================================

admin_router = APIRouter()


@admin_router.get("/dashboard")
async def admin_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Полные данные для панели администратора."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    total_users = (await db.execute(select(func.count(User.id)))).scalar_one()
    active_users = (await db.execute(select(func.count(User.id)).where(User.is_active == True))).scalar_one()
    total_students = (await db.execute(select(func.count(StudentProfile.id)))).scalar_one()
    total_teachers = (await db.execute(select(func.count(TeacherProfile.id)))).scalar_one()
    total_subjects = (await db.execute(select(func.count(Subject.id)).where(Subject.is_active == True))).scalar_one()
    total_groups = (await db.execute(select(func.count(Group.id)).where(Group.is_active == True))).scalar_one()
    total_posts = (await db.execute(select(func.count(Post.id)).where(Post.is_published == True))).scalar_one()
    total_chats = (await db.execute(select(func.count(Chat.id)).where(Chat.is_active == True))).scalar_one()
    total_messages = (await db.execute(select(func.count(Message.id)).where(Message.is_deleted == False))).scalar_one()
    total_grades = (await db.execute(select(func.count(Grade.id)))).scalar_one()

    # Role distribution
    role_counts = {}
    for role in UserRole:
        cnt = (await db.execute(select(func.count(User.id)).where(User.role == role))).scalar_one()
        if cnt > 0:
            role_counts[role.value] = cnt

    # AI health
    from services.ai_service import ai_service as _ai
    ai_health = _ai.get_health_info()

    # Recent users
    recent_result = await db.execute(
        select(User).order_by(User.created_at.desc()).limit(5)
    )
    recent_users = [
        {"id": u.id, "name": f"{u.first_name} {u.last_name}", "role": u.role.value, "created_at": u.created_at.isoformat()}
        for u in recent_result.scalars().all()
    ]

    return {
        "users": {"total": total_users, "active": active_users, "by_role": role_counts},
        "students": {"total": total_students},
        "teachers": {"total": total_teachers},
        "subjects": {"total": total_subjects},
        "groups": {"total": total_groups},
        "posts": {"total": total_posts},
        "chats": {"total": total_chats},
        "messages": {"total": total_messages},
        "grades": {"total": total_grades},
        "ai": ai_health,
        "ai_provider": settings.ACTIVE_AI_PROVIDER,
        "ai_models": {
            "groq_primary": "meta-llama/llama-4-maverick-17b-128e-instruct",
            "groq_secondary": settings.GROQ_MODEL,
            "openrouter": settings.OPENROUTER_MODEL,
        },
        "recent_users": recent_users,
    }


@admin_router.get("/users")
async def admin_get_users(
    skip: int = 0,
    limit: int = 50,
    role: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Полный список пользователей для админа."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    q = select(User)
    if role:
        try:
            q = q.where(User.role == UserRole(role))
        except ValueError:
            pass
    if search:
        pattern = f"%{search}%"
        q = q.where(or_(
            User.first_name.ilike(pattern),
            User.last_name.ilike(pattern),
            User.email.ilike(pattern),
            User.iin.ilike(pattern),
        ))
    total_q = select(func.count()).select_from(q.subquery())
    total = (await db.execute(total_q)).scalar_one()
    q = q.order_by(User.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(q)
    users = result.scalars().all()
    return {"items": [_user_full(u) for u in users], "total": total}


@admin_router.put("/users/{user_id}")
async def admin_update_user(
    user_id: int,
    body: UserUpdateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    for fld in ("first_name", "last_name", "middle_name", "email", "phone"):
        val = getattr(body, fld, None)
        if val is not None:
            setattr(user, fld, val)
    if body.role is not None:
        try:
            user.role = UserRole(body.role)
        except ValueError:
            raise HTTPException(status_code=400, detail="Неверная роль")
    if body.is_active is not None:
        user.is_active = body.is_active
    await db.commit()
    await db.refresh(user)
    return _user_full(user)


@admin_router.delete("/users/{user_id}")
async def admin_delete_user(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    user.is_active = False
    await db.commit()
    return {"ok": True}


@admin_router.get("/users/{user_id}/profile")
async def admin_user_profile(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Детальный профиль пользователя для администратора."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    from models.education import Faculty, Department, Specialization
    from models.education import teacher_subjects
    from models.bonuses import Bonus, StudentBonus, PointsTransaction, StudentPoints

    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")

    result: dict = {
        "user": {
            "id": user.id,
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "role": user.role.value if user.role else "student",
            "is_active": user.is_active,
            "created_at": user.created_at.isoformat() if user.created_at else None,
            "last_login": user.last_seen.isoformat() if user.last_seen else None,
        }
    }

    # Student-specific data
    sp_res = await db.execute(select(StudentProfile).where(StudentProfile.user_id == user_id))
    sp = sp_res.scalar_one_or_none()
    if sp:
        group = await db.get(Group, sp.group_id) if sp.group_id else None
        spec = await db.get(Specialization, group.specialization_id) if group and group.specialization_id else None
        fac = await db.get(Faculty, spec.faculty_id) if spec and spec.faculty_id else None
        grades_res = await db.execute(
            select(Grade).where(Grade.student_id == sp.id).order_by(Grade.graded_at.desc().nullslast()).limit(20)
        )
        grades = grades_res.scalars().all()
        grade_items = []
        for g in grades:
            subj = await db.get(Subject, g.subject_id)
            grade_items.append({
                "id": g.id, "subject": subj.name if subj else "—",
                "score": g.score, "max_score": g.max_score,
                "grade_type": g.grade_type.value if g.grade_type else None,
                "graded_at": g.graded_at.isoformat() if g.graded_at else None,
            })

        # Points transactions
        txn_res = await db.execute(
            select(PointsTransaction).where(PointsTransaction.student_id == sp.id)
            .order_by(PointsTransaction.created_at.desc()).limit(20)
        )
        txns = txn_res.scalars().all()
        txn_items = [{"id": t.id, "amount": t.amount, "reason": t.reason, "created_at": t.created_at.isoformat()} for t in txns]

        # Claimed bonuses
        bonus_res = await db.execute(
            select(StudentBonus).where(StudentBonus.student_id == sp.id)
        )
        claimed = bonus_res.scalars().all()
        claimed_items = []
        for cb in claimed:
            bonus = await db.get(Bonus, cb.bonus_id)
            claimed_items.append({
                "id": cb.id, "bonus_name": bonus.name if bonus else "—",
                "points_cost": bonus.points if bonus else 0,
                "claimed_at": cb.claimed_at.isoformat() if cb.claimed_at else None,
            })

        # Total points from StudentPoints
        pts_res = await db.execute(select(StudentPoints).where(StudentPoints.student_id == sp.id))
        pts = pts_res.scalar_one_or_none()
        total_points = pts.total_points if pts else 0

        avg_score = sum(g.score for g in grades if g.score) / max(len([g for g in grades if g.score]), 1)

        result["student"] = {
            "student_id": sp.student_id,
            "enrollment_date": sp.enrollment_date.isoformat() if sp.enrollment_date else None,
            "course": int(sp.current_course.value) if sp.current_course else None,
            "group": {"id": group.id, "name": group.name} if group else None,
            "faculty": {"id": fac.id, "name": fac.name} if fac else None,
            "specialization": {"id": spec.id, "name": spec.name} if spec else None,
            "grades": grade_items,
            "grades_avg": round(avg_score, 1),
            "transactions": txn_items,
            "total_points": total_points,
            "claimed_bonuses": claimed_items,
        }

    # Teacher-specific data
    tp_res = await db.execute(select(TeacherProfile).where(TeacherProfile.user_id == user_id))
    tp = tp_res.scalar_one_or_none()
    if tp:
        dept = await db.get(Department, tp.department_id) if tp.department_id else None
        subjects_res = await db.execute(
            select(Subject).join(teacher_subjects, Subject.id == teacher_subjects.c.subject_id)
            .where(teacher_subjects.c.teacher_id == tp.id)
        )
        subjs = subjects_res.scalars().all()
        result["teacher"] = {
            "position": tp.position,
            "degree": tp.academic_degree,
            "department": {"id": dept.id, "name": dept.name} if dept else None,
            "subjects": [{"id": s.id, "name": s.name} for s in subjs],
        }

    # Token usage
    from models.admin_models import TokenUsageLog
    token_res = await db.execute(
        select(func.sum(TokenUsageLog.tokens_used), func.count(TokenUsageLog.id))
        .where(TokenUsageLog.user_id == user_id)
    )
    tok = token_res.one()
    result["ai_usage"] = {"total_tokens": tok[0] or 0, "total_requests": tok[1] or 0}

    # Audit actions
    from models.admin_models import AuditLog
    audit_res = await db.execute(
        select(AuditLog).where(AuditLog.user_id == user_id).order_by(AuditLog.created_at.desc()).limit(10)
    )
    audits = audit_res.scalars().all()
    result["audit_log"] = [
        {"id": a.id, "action": a.action, "target_type": getattr(a, 'target_type', None), "details": a.details, "created_at": a.created_at.isoformat()}
        for a in audits
    ]

    return result


@admin_router.get("/ai/health")
async def admin_ai_health(
    current_user: User = Depends(get_current_user),
):
    """Статус AI провайдеров."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    from services.ai_service import ai_service as _ai, AIProvider as _AP
    return _ai.get_health_info()


@admin_router.post("/ai/test/{provider}")
async def admin_test_ai(
    provider: str,
    current_user: User = Depends(get_current_user),
):
    """Тест AI провайдера."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    from services.ai_service import ai_service as _ai, AIProvider as _AP
    try:
        prov = _AP(provider)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Неизвестный провайдер: {provider}")
    return await _ai.test_provider(prov)


class SystemSettingsBody(BaseModel):
    ai_provider: Optional[str] = None
    debug: Optional[bool] = None
    cors_origins: Optional[List[str]] = None


@admin_router.get("/settings")
async def admin_get_settings(
    current_user: User = Depends(get_current_user),
):
    """Текущие системные настройки."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    return {
        "app_name": settings.APP_NAME,
        "app_version": settings.APP_VERSION,
        "debug": settings.DEBUG,
        "active_ai_provider": settings.ACTIVE_AI_PROVIDER,
        "groq_model": settings.GROQ_MODEL,
        "openrouter_model": settings.OPENROUTER_MODEL,
        "cors_origins": settings.CORS_ORIGINS,
        "database_url": settings.DATABASE_URL.split("@")[-1] if "@" in settings.DATABASE_URL else "sqlite",
        "jwt_algorithm": settings.JWT_ALGORITHM,
        "access_token_expire": settings.ACCESS_TOKEN_EXPIRE_MINUTES,
    }


@admin_router.patch("/settings")
async def admin_update_settings(
    body: SystemSettingsBody,
    current_user: User = Depends(get_current_user),
):
    """Обновить системные настройки (runtime)."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Только admin/super_admin")
    changed = {}
    if body.ai_provider is not None:
        settings.ACTIVE_AI_PROVIDER = body.ai_provider
        changed["active_ai_provider"] = body.ai_provider
    if body.debug is not None:
        settings.DEBUG = body.debug
        changed["debug"] = body.debug
    if body.cors_origins is not None:
        settings.CORS_ORIGINS = body.cors_origins
        changed["cors_origins"] = body.cors_origins
    return {"updated": changed}


@admin_router.get("/stats/overview")
async def admin_stats_overview(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Расширенная статистика для админ-панели."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    from models.education import Faculty, Department
    faculties = (await db.execute(select(func.count(Faculty.id)))).scalar_one()
    departments = (await db.execute(select(func.count(Department.id)))).scalar_one()

    from models.ai_learning import IndividualPlan, AIAnalysis
    plans = (await db.execute(select(func.count(IndividualPlan.id)))).scalar_one()
    analyses = (await db.execute(select(func.count(AIAnalysis.id)))).scalar_one()

    from models.communication import AIChat
    ai_chats = (await db.execute(select(func.count(AIChat.id)))).scalar_one()

    return {
        "faculties": faculties,
        "departments": departments,
        "individual_plans": plans,
        "ai_analyses": analyses,
        "ai_chats": ai_chats,
    }


# ===========================================================================
# REPORTS — User bug/feedback/complaint system
# ===========================================================================

from models.admin_models import (
    UserReport, ReportCategory, ReportStatus, ReportPriority,
    SecurityEvent, SecurityEventType, SecuritySeverity,
    AIAnomaly, AIAnomalyType,
)


class ReportCreateBody(BaseModel):
    category: str = "bug"
    priority: str = "medium"
    title: str = Field(..., min_length=1, max_length=300)
    description: str = Field(..., min_length=1)
    page_url: Optional[str] = None


class ReportUpdateBody(BaseModel):
    status: Optional[str] = None
    admin_response: Optional[str] = None
    priority: Optional[str] = None


@admin_router.get("/reports")
async def admin_list_reports(
    status_filter: Optional[str] = None,
    category: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Список всех репортов (админ)."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    q = select(UserReport)
    if status_filter:
        try:
            q = q.where(UserReport.status == ReportStatus(status_filter))
        except ValueError:
            pass
    if category:
        try:
            q = q.where(UserReport.category == ReportCategory(category))
        except ValueError:
            pass
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(UserReport.created_at.desc()).offset(skip).limit(limit)
    rows = (await db.execute(q)).scalars().all()
    items = []
    for r in rows:
        u = await db.get(User, r.user_id)
        items.append({
            "id": r.id,
            "user": _user_display(u) if u else None,
            "category": r.category.value,
            "priority": r.priority.value,
            "status": r.status.value,
            "title": r.title,
            "description": r.description,
            "page_url": r.page_url,
            "admin_response": r.admin_response,
            "created_at": r.created_at.isoformat(),
            "resolved_at": r.resolved_at.isoformat() if r.resolved_at else None,
        })
    return {"items": items, "total": total}


@admin_router.get("/reports/summary")
async def admin_reports_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Сводка по репортам для дашборда."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    total = (await db.execute(select(func.count(UserReport.id)))).scalar_one()
    open_cnt = (await db.execute(select(func.count(UserReport.id)).where(UserReport.status == ReportStatus.OPEN))).scalar_one()
    in_progress = (await db.execute(select(func.count(UserReport.id)).where(UserReport.status == ReportStatus.IN_PROGRESS))).scalar_one()
    # Latest 5 open reports
    latest = (await db.execute(
        select(UserReport).where(UserReport.status.in_([ReportStatus.OPEN, ReportStatus.IN_PROGRESS]))
        .order_by(UserReport.created_at.desc()).limit(5)
    )).scalars().all()
    latest_items = []
    for r in latest:
        u = await db.get(User, r.user_id)
        latest_items.append({
            "id": r.id,
            "user_name": f"{u.first_name} {u.last_name}" if u else "—",
            "title": r.title,
            "category": r.category.value,
            "priority": r.priority.value,
            "status": r.status.value,
            "created_at": r.created_at.isoformat(),
        })
    return {"total": total, "open": open_cnt, "in_progress": in_progress, "latest": latest_items}


@admin_router.patch("/reports/{report_id}")
async def admin_update_report(
    report_id: int,
    body: ReportUpdateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    report = await db.get(UserReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Репорт не найден")
    if body.status:
        try:
            report.status = ReportStatus(body.status)
            if body.status in ("resolved", "closed"):
                report.resolved_by_id = current_user.id
                report.resolved_at = datetime.utcnow()
        except ValueError:
            pass
    if body.admin_response is not None:
        report.admin_response = body.admin_response
    if body.priority:
        try:
            report.priority = ReportPriority(body.priority)
        except ValueError:
            pass
    await db.commit()
    return {"ok": True}


# Any user can create a report
class ReportRouter:
    pass


report_router = APIRouter()


@report_router.post("/")
async def create_report(
    body: ReportCreateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Любой пользователь может создать репорт."""
    try:
        cat = ReportCategory(body.category)
    except ValueError:
        cat = ReportCategory.OTHER
    try:
        pri = ReportPriority(body.priority)
    except ValueError:
        pri = ReportPriority.MEDIUM
    report = UserReport(
        user_id=current_user.id,
        category=cat,
        priority=pri,
        title=body.title,
        description=body.description,
        page_url=body.page_url,
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    return {"id": report.id, "status": "open"}


@report_router.get("/my")
async def my_reports(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Мои репорты."""
    rows = (await db.execute(
        select(UserReport).where(UserReport.user_id == current_user.id)
        .order_by(UserReport.created_at.desc()).limit(50)
    )).scalars().all()
    return [{
        "id": r.id, "title": r.title, "category": r.category.value,
        "status": r.status.value, "priority": r.priority.value,
        "admin_response": r.admin_response,
        "created_at": r.created_at.isoformat(),
    } for r in rows]


# ===========================================================================
# SECURITY — Suspicious activity tracking
# ===========================================================================

@admin_router.get("/security/events")
async def admin_security_events(
    severity: Optional[str] = None,
    event_type: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    q = select(SecurityEvent)
    if severity:
        try:
            q = q.where(SecurityEvent.severity == SecuritySeverity(severity))
        except ValueError:
            pass
    if event_type:
        try:
            q = q.where(SecurityEvent.event_type == SecurityEventType(event_type))
        except ValueError:
            pass
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(SecurityEvent.created_at.desc()).offset(skip).limit(limit)
    rows = (await db.execute(q)).scalars().all()
    items = []
    for e in rows:
        u = await db.get(User, e.user_id) if e.user_id else None
        items.append({
            "id": e.id,
            "user": _user_display(u) if u else None,
            "event_type": e.event_type.value,
            "severity": e.severity.value,
            "ip_address": e.ip_address,
            "details": e.details,
            "is_resolved": e.is_resolved,
            "created_at": e.created_at.isoformat(),
        })
    return {"items": items, "total": total}


@admin_router.get("/security/summary")
async def admin_security_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    total = (await db.execute(select(func.count(SecurityEvent.id)))).scalar_one()
    critical = (await db.execute(
        select(func.count(SecurityEvent.id)).where(SecurityEvent.severity == SecuritySeverity.CRITICAL)
    )).scalar_one()
    high = (await db.execute(
        select(func.count(SecurityEvent.id)).where(SecurityEvent.severity == SecuritySeverity.HIGH)
    )).scalar_one()
    unresolved = (await db.execute(
        select(func.count(SecurityEvent.id)).where(SecurityEvent.is_resolved == False)
    )).scalar_one()
    latest = (await db.execute(
        select(SecurityEvent).order_by(SecurityEvent.created_at.desc()).limit(5)
    )).scalars().all()
    latest_items = []
    for e in latest:
        u = await db.get(User, e.user_id) if e.user_id else None
        latest_items.append({
            "id": e.id,
            "user_name": f"{u.first_name} {u.last_name}" if u else "Неизвестно",
            "event_type": e.event_type.value,
            "severity": e.severity.value,
            "details": e.details,
            "ip_address": e.ip_address,
            "created_at": e.created_at.isoformat(),
        })
    return {"total": total, "critical": critical, "high": high, "unresolved": unresolved, "latest": latest_items}


@admin_router.patch("/security/events/{event_id}/resolve")
async def admin_resolve_security_event(
    event_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    event = await db.get(SecurityEvent, event_id)
    if not event:
        raise HTTPException(status_code=404)
    event.is_resolved = True
    event.resolved_by_id = current_user.id
    await db.commit()
    return {"ok": True}


# ===========================================================================
# AI ANOMALIES — dashboard widget
# ===========================================================================

@admin_router.get("/anomalies")
async def admin_anomalies(
    skip: int = 0,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    total = (await db.execute(select(func.count(AIAnomaly.id)))).scalar_one()
    rows = (await db.execute(
        select(AIAnomaly).order_by(AIAnomaly.created_at.desc()).offset(skip).limit(limit)
    )).scalars().all()
    items = []
    for a in rows:
        u = await db.get(User, a.related_user_id) if a.related_user_id else None
        items.append({
            "id": a.id,
            "anomaly_type": a.anomaly_type.value,
            "severity": a.severity.value,
            "title": a.title,
            "description": a.description,
            "user": _user_display(u) if u else None,
            "confidence": a.confidence,
            "is_reviewed": a.is_reviewed,
            "created_at": a.created_at.isoformat(),
        })
    return {"items": items, "total": total}


@admin_router.patch("/anomalies/{anomaly_id}/review")
async def admin_review_anomaly(
    anomaly_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403)
    a = await db.get(AIAnomaly, anomaly_id)
    if not a:
        raise HTTPException(status_code=404)
    a.is_reviewed = True
    a.reviewed_by_id = current_user.id
    await db.commit()
    return {"ok": True}


# ===========================================================================
# GRADING OVERSIGHT — Admin sees all grades by teacher/curator
# ===========================================================================

@admin_router.get("/grades/oversight")
async def admin_grades_oversight(
    teacher_id: Optional[int] = None,
    group_id: Optional[int] = None,
    subject_id: Optional[int] = None,
    faculty_id: Optional[int] = None,
    min_score: Optional[float] = None,
    max_score: Optional[float] = None,
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Вся история оценок с фильтрацией — кто ставил, кому, когда."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    from models.education import Specialization as Spec
    q = select(Grade)
    need_sp_join = False
    if teacher_id:
        q = q.where(Grade.teacher_id == teacher_id)
    if subject_id:
        q = q.where(Grade.subject_id == subject_id)
    if min_score is not None:
        q = q.where(Grade.score >= min_score)
    if max_score is not None:
        q = q.where(Grade.score <= max_score)
    if group_id:
        if not need_sp_join:
            q = q.join(StudentProfile, Grade.student_id == StudentProfile.id)
            need_sp_join = True
        q = q.where(StudentProfile.group_id == group_id)
    if faculty_id:
        if not need_sp_join:
            q = q.join(StudentProfile, Grade.student_id == StudentProfile.id)
            need_sp_join = True
        q = q.join(Group, StudentProfile.group_id == Group.id).join(Spec, Group.specialization_id == Spec.id).where(Spec.faculty_id == faculty_id)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(Grade.graded_at.desc().nullslast()).offset(skip).limit(limit)
    rows = (await db.execute(q)).scalars().all()

    # Preload lookups
    from models.education import Subject as SubjectModel
    all_subjects = {s.id: s.name for s in (await db.execute(select(SubjectModel))).scalars().all()}
    all_teachers = {}
    teacher_ids = list({g.teacher_id for g in rows if g.teacher_id})
    if teacher_ids:
        tps = (await db.execute(select(TeacherProfile).where(TeacherProfile.id.in_(teacher_ids)))).scalars().all()
        for tp in tps:
            u = await db.get(User, tp.user_id)
            all_teachers[tp.id] = f"{u.last_name} {u.first_name}" if u else "—"

    student_ids = list({g.student_id for g in rows})
    all_students = {}
    if student_ids:
        sps = (await db.execute(select(StudentProfile).where(StudentProfile.id.in_(student_ids)))).scalars().all()
        for sp in sps:
            u = await db.get(User, sp.user_id)
            all_students[sp.id] = f"{u.last_name} {u.first_name}" if u else "—"

    items = []
    for g in rows:
        items.append({
            "id": g.id,
            "student_name": all_students.get(g.student_id, "—"),
            "subject_name": all_subjects.get(g.subject_id, "—"),
            "teacher_name": all_teachers.get(g.teacher_id, "—") if g.teacher_id else "—",
            "grade_type": g.grade_type.value if g.grade_type else None,
            "score": g.score,
            "max_score": g.max_score,
            "comment": g.comment,
            "graded_at": g.graded_at.isoformat() if g.graded_at else None,
        })
    return {"items": items, "total": total}


@admin_router.get("/grades/stats")
async def admin_grades_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Статистика оценок по факультетам и группам."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    from models.education import Faculty, Specialization as Spec

    # Per-faculty stats
    fac_rows = (await db.execute(select(Faculty).where(Faculty.is_active == True))).scalars().all()
    faculty_stats = []
    for f in fac_rows:
        # Get all groups in this faculty
        grp_ids_q = (
            select(Group.id)
            .join(Spec, Group.specialization_id == Spec.id)
            .where(Spec.faculty_id == f.id)
        )
        grp_ids = [r[0] for r in (await db.execute(grp_ids_q)).all()]
        if not grp_ids:
            faculty_stats.append({"id": f.id, "name": f.name, "students": 0, "avg": 0, "below_50": 0, "above_80": 0})
            continue
        sp_ids = [r[0] for r in (await db.execute(
            select(StudentProfile.id).where(StudentProfile.group_id.in_(grp_ids))
        )).all()]
        if not sp_ids:
            faculty_stats.append({"id": f.id, "name": f.name, "students": 0, "avg": 0, "below_50": 0, "above_80": 0})
            continue
        avg = (await db.execute(select(func.avg(Grade.score)).where(Grade.student_id.in_(sp_ids)))).scalar_one() or 0
        below = (await db.execute(select(func.count(Grade.id)).where(Grade.student_id.in_(sp_ids), Grade.score < 50))).scalar_one()
        above = (await db.execute(select(func.count(Grade.id)).where(Grade.student_id.in_(sp_ids), Grade.score >= 80))).scalar_one()
        faculty_stats.append({
            "id": f.id, "name": f.name, "students": len(sp_ids),
            "avg": round(float(avg), 1), "below_50": below, "above_80": above,
        })

    # Per-group stats (top 20 groups by number of grades)
    grp_res = await db.execute(
        select(
            StudentProfile.group_id,
            func.count(Grade.id).label("cnt"),
            func.avg(Grade.score).label("avg_score"),
        )
        .join(Grade, Grade.student_id == StudentProfile.id)
        .where(StudentProfile.group_id.isnot(None))
        .group_by(StudentProfile.group_id)
        .order_by(func.count(Grade.id).desc())
        .limit(20)
    )
    group_stats = []
    for row in grp_res.all():
        g = await db.get(Group, row[0])
        if g:
            stud_count = (await db.execute(
                select(func.count(StudentProfile.id)).where(StudentProfile.group_id == g.id)
            )).scalar_one()
            below = (await db.execute(
                select(func.count(Grade.id))
                .join(StudentProfile, Grade.student_id == StudentProfile.id)
                .where(StudentProfile.group_id == g.id, Grade.score < 50)
            )).scalar_one()
            group_stats.append({
                "id": g.id, "name": g.name, "student_count": stud_count,
                "grade_count": row[1], "avg": round(float(row[2] or 0), 1),
                "below_50": below,
            })

    # Overall
    total_grades = (await db.execute(select(func.count(Grade.id)))).scalar_one()
    overall_avg = (await db.execute(select(func.avg(Grade.score)))).scalar_one() or 0

    return {
        "total_grades": total_grades,
        "overall_avg": round(float(overall_avg), 1),
        "by_faculty": faculty_stats,
        "by_group": group_stats,
    }


# ===========================================================================
# ADMIN DASHBOARD — enhanced with all new widgets
# ===========================================================================

@admin_router.get("/dashboard/full")
async def admin_full_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Full dashboard with reports, security, messages, AI anomalies."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    from models.education import Faculty, Department, Attendance

    # Core stats
    total_users = (await db.execute(select(func.count(User.id)))).scalar_one()
    active_users = (await db.execute(select(func.count(User.id)).where(User.is_active == True))).scalar_one()
    total_students = (await db.execute(select(func.count(StudentProfile.id)))).scalar_one()
    total_teachers = (await db.execute(select(func.count(TeacherProfile.id)))).scalar_one()
    total_groups = (await db.execute(select(func.count(Group.id)).where(Group.is_active == True))).scalar_one()
    total_faculties = (await db.execute(select(func.count(Faculty.id)))).scalar_one()
    total_grades = (await db.execute(select(func.count(Grade.id)))).scalar_one()
    total_messages = (await db.execute(select(func.count(Message.id)).where(Message.is_deleted == False))).scalar_one()

    # Role distribution
    role_counts = {}
    for role in UserRole:
        cnt = (await db.execute(select(func.count(User.id)).where(User.role == role))).scalar_one()
        if cnt > 0:
            role_counts[role.value] = cnt

    # Reports summary
    reports_open = (await db.execute(select(func.count(UserReport.id)).where(UserReport.status == ReportStatus.OPEN))).scalar_one()
    reports_total = (await db.execute(select(func.count(UserReport.id)))).scalar_one()
    latest_reports = (await db.execute(
        select(UserReport).where(UserReport.status.in_([ReportStatus.OPEN, ReportStatus.IN_PROGRESS]))
        .order_by(UserReport.created_at.desc()).limit(5)
    )).scalars().all()
    report_items = []
    for r in latest_reports:
        u = await db.get(User, r.user_id)
        report_items.append({
            "id": r.id, "title": r.title, "category": r.category.value,
            "priority": r.priority.value, "status": r.status.value,
            "user_name": f"{u.first_name} {u.last_name}" if u else "—",
            "created_at": r.created_at.isoformat(),
        })

    # Security summary
    security_total = (await db.execute(select(func.count(SecurityEvent.id)))).scalar_one()
    security_unresolved = (await db.execute(select(func.count(SecurityEvent.id)).where(SecurityEvent.is_resolved == False))).scalar_one()
    latest_security = (await db.execute(
        select(SecurityEvent).order_by(SecurityEvent.created_at.desc()).limit(5)
    )).scalars().all()
    security_items = []
    for e in latest_security:
        u = await db.get(User, e.user_id) if e.user_id else None
        security_items.append({
            "id": e.id, "event_type": e.event_type.value, "severity": e.severity.value,
            "details": e.details, "ip_address": e.ip_address,
            "user_name": f"{u.first_name} {u.last_name}" if u else "—",
            "is_resolved": e.is_resolved,
            "created_at": e.created_at.isoformat(),
        })

    # Latest messages
    latest_msgs = (await db.execute(
        select(Message).where(Message.is_deleted == False)
        .order_by(Message.created_at.desc()).limit(8)
    )).scalars().all()
    msg_items = []
    for m in latest_msgs:
        sender = await db.get(User, m.sender_id)
        chat = await db.get(Chat, m.chat_id)
        msg_items.append({
            "id": m.id,
            "content": m.content[:100],
            "sender_name": f"{sender.first_name} {sender.last_name}" if sender else "—",
            "chat_name": chat.name or "Личный чат" if chat else "—",
            "created_at": m.created_at.isoformat(),
        })

    # AI anomalies
    anomalies_total = (await db.execute(select(func.count(AIAnomaly.id)))).scalar_one()
    anomalies_unreviewed = (await db.execute(select(func.count(AIAnomaly.id)).where(AIAnomaly.is_reviewed == False))).scalar_one()
    latest_anomalies = (await db.execute(
        select(AIAnomaly).order_by(AIAnomaly.created_at.desc()).limit(5)
    )).scalars().all()
    anomaly_items = []
    for a in latest_anomalies:
        anomaly_items.append({
            "id": a.id, "title": a.title, "anomaly_type": a.anomaly_type.value,
            "severity": a.severity.value, "confidence": a.confidence,
            "created_at": a.created_at.isoformat(),
        })

    # AI Token usage stats
    from models.admin_models import TokenUsageLog
    from datetime import timedelta
    token_cutoff = datetime.utcnow() - timedelta(days=30)
    total_tokens_30d = (await db.execute(
        select(func.sum(TokenUsageLog.tokens_used)).where(TokenUsageLog.created_at >= token_cutoff)
    )).scalar_one() or 0
    total_ai_requests = (await db.execute(
        select(func.count(TokenUsageLog.id)).where(TokenUsageLog.created_at >= token_cutoff)
    )).scalar_one()

    # AI health
    from services.ai_service import ai_service as _ai_svc
    ai_health = _ai_svc.get_health_info()

    # Bonuses summary
    from models.bonuses import Bonus as BonusModel, Achievement as AchievementModel
    total_bonuses = (await db.execute(select(func.count(BonusModel.id)))).scalar_one()
    total_achievements = (await db.execute(select(func.count(AchievementModel.id)))).scalar_one()

    return {
        "stats": {
            "users": total_users, "active_users": active_users,
            "students": total_students, "teachers": total_teachers,
            "groups": total_groups, "faculties": total_faculties,
            "grades": total_grades, "messages": total_messages,
        },
        "roles": role_counts,
        "reports": {"total": reports_total, "open": reports_open, "latest": report_items},
        "security": {"total": security_total, "unresolved": security_unresolved, "latest": security_items},
        "messages_latest": msg_items,
        "anomalies": {"total": anomalies_total, "unreviewed": anomalies_unreviewed, "latest": anomaly_items},
        "ai": ai_health,
        "tokens": {"total_30d": total_tokens_30d, "requests_30d": total_ai_requests},
        "gamification": {"bonuses": total_bonuses, "achievements": total_achievements},
    }


# ===========================================================================
# ADMIN — Token Usage Monitoring
# ===========================================================================

from models.admin_models import TokenUsageLog, PlatformSetting, AuditLog


@admin_router.get("/tokens/usage")
async def admin_token_usage(
    user_id: Optional[int] = None,
    days: int = 30,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Мониторинг использования AI токенов пользователями."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    from datetime import timedelta
    cutoff = datetime.utcnow() - timedelta(days=days)
    q = select(TokenUsageLog).where(TokenUsageLog.created_at >= cutoff)
    if user_id:
        q = q.where(TokenUsageLog.user_id == user_id)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(TokenUsageLog.created_at.desc()).offset(skip).limit(limit)
    rows = (await db.execute(q)).scalars().all()

    # preload users
    uids = list({r.user_id for r in rows})
    users_map = {}
    if uids:
        ures = await db.execute(select(User).where(User.id.in_(uids)))
        users_map = {u.id: u for u in ures.scalars().all()}

    items = []
    for r in rows:
        u = users_map.get(r.user_id)
        items.append({
            "id": r.id,
            "user": _user_display(u) if u else None,
            "tokens_used": r.tokens_used,
            "model": r.model,
            "provider": r.provider,
            "endpoint": r.endpoint,
            "latency_ms": r.latency_ms,
            "created_at": r.created_at.isoformat(),
        })
    return {"items": items, "total": total}


@admin_router.get("/tokens/summary")
async def admin_token_summary(
    days: int = 30,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Сводка по токенам: топ пользователей, общий расход, по провайдерам."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    from datetime import timedelta
    cutoff = datetime.utcnow() - timedelta(days=days)

    # Total tokens
    total_tokens = (await db.execute(
        select(func.sum(TokenUsageLog.tokens_used)).where(TokenUsageLog.created_at >= cutoff)
    )).scalar_one() or 0

    total_requests = (await db.execute(
        select(func.count(TokenUsageLog.id)).where(TokenUsageLog.created_at >= cutoff)
    )).scalar_one()

    # Top users by token consumption
    from sqlalchemy import desc
    top_users_q = (
        select(
            TokenUsageLog.user_id,
            func.sum(TokenUsageLog.tokens_used).label("total"),
            func.count(TokenUsageLog.id).label("request_count"),
        )
        .where(TokenUsageLog.created_at >= cutoff)
        .group_by(TokenUsageLog.user_id)
        .order_by(desc("total"))
        .limit(10)
    )
    top_rows = (await db.execute(top_users_q)).all()
    top_user_ids = [r[0] for r in top_rows]
    users_map = {}
    if top_user_ids:
        ures = await db.execute(select(User).where(User.id.in_(top_user_ids)))
        users_map = {u.id: u for u in ures.scalars().all()}

    top_users = []
    for uid, total, cnt in top_rows:
        u = users_map.get(uid)
        top_users.append({
            "user": _user_display(u) if u else {"id": uid},
            "total_tokens": total,
            "request_count": cnt,
        })

    # By provider
    provider_q = (
        select(
            TokenUsageLog.provider,
            func.sum(TokenUsageLog.tokens_used).label("total"),
            func.count(TokenUsageLog.id).label("count"),
        )
        .where(TokenUsageLog.created_at >= cutoff)
        .group_by(TokenUsageLog.provider)
    )
    provider_rows = (await db.execute(provider_q)).all()
    by_provider = {r[0]: {"total_tokens": r[1], "requests": r[2]} for r in provider_rows}

    return {
        "total_tokens": total_tokens,
        "total_requests": total_requests,
        "top_users": top_users,
        "by_provider": by_provider,
        "period_days": days,
    }


# ===========================================================================
# ADMIN — Bonus Management (CRUD)
# ===========================================================================

from models.bonuses import (
    Bonus, StudentBonus, Achievement, StudentAchievement,
    StudentPoints, PointsTransaction, BonusType, BonusStatus,
    AchievementCategory,
)


class BonusCreateBody(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str = Field(..., min_length=1)
    bonus_type: str = "points"
    points: int = 0
    reward_value: Optional[str] = None
    max_claims: Optional[int] = None
    validity_days: Optional[int] = None


class BonusUpdateBody(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    points: Optional[int] = None
    is_active: Optional[bool] = None
    max_claims: Optional[int] = None


@admin_router.get("/bonuses")
async def admin_list_bonuses(
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Список всех бонусов."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    total = (await db.execute(select(func.count(Bonus.id)))).scalar_one()
    rows = (await db.execute(
        select(Bonus).order_by(Bonus.created_at.desc()).offset(skip).limit(limit)
    )).scalars().all()
    items = []
    for b in rows:
        items.append({
            "id": b.id, "name": b.name, "description": b.description,
            "bonus_type": b.bonus_type.value, "points": b.points,
            "reward_value": b.reward_value, "max_claims": b.max_claims,
            "current_claims": b.current_claims, "is_active": b.is_active,
            "created_at": b.created_at.isoformat(),
        })
    return {"items": items, "total": total}


@admin_router.post("/bonuses")
async def admin_create_bonus(
    body: BonusCreateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Создать новый бонус."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    try:
        bt = BonusType(body.bonus_type)
    except ValueError:
        bt = BonusType.POINTS
    bonus = Bonus(
        name=body.name, description=body.description,
        bonus_type=bt, points=body.points,
        reward_value=body.reward_value, max_claims=body.max_claims,
        validity_days=body.validity_days,
    )
    db.add(bonus)
    await db.commit()
    await db.refresh(bonus)
    return {"id": bonus.id, "name": bonus.name}


@admin_router.patch("/bonuses/{bonus_id}")
async def admin_update_bonus(
    bonus_id: int,
    body: BonusUpdateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Обновить бонус."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    bonus = await db.get(Bonus, bonus_id)
    if not bonus:
        raise HTTPException(status_code=404, detail="Бонус не найден")
    for fld in ("name", "description", "points", "is_active", "max_claims"):
        val = getattr(body, fld, None)
        if val is not None:
            setattr(bonus, fld, val)
    await db.commit()
    return {"ok": True}


@admin_router.delete("/bonuses/{bonus_id}")
async def admin_delete_bonus(
    bonus_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    bonus = await db.get(Bonus, bonus_id)
    if not bonus:
        raise HTTPException(status_code=404, detail="Бонус не найден")
    bonus.is_active = False
    await db.commit()
    return {"ok": True}


# ===========================================================================
# ADMIN — Achievement Management
# ===========================================================================

class AchievementCreateBody(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str = Field(..., min_length=1)
    category: str = "academic"
    points: int = 50
    rarity: str = "common"
    badge_color: str = "#4F46E5"


@admin_router.get("/achievements")
async def admin_list_achievements(
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    total = (await db.execute(select(func.count(Achievement.id)))).scalar_one()
    rows = (await db.execute(
        select(Achievement).order_by(Achievement.created_at.desc()).offset(skip).limit(limit)
    )).scalars().all()
    items = []
    for a in rows:
        earned_count = (await db.execute(
            select(func.count(StudentAchievement.id)).where(StudentAchievement.achievement_id == a.id)
        )).scalar_one()
        items.append({
            "id": a.id, "name": a.name, "description": a.description,
            "category": a.category.value, "points": a.points,
            "rarity": a.rarity, "badge_color": a.badge_color,
            "is_active": a.is_active, "earned_by_count": earned_count,
        })
    return {"items": items, "total": total}


@admin_router.post("/achievements")
async def admin_create_achievement(
    body: AchievementCreateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    try:
        cat = AchievementCategory(body.category)
    except ValueError:
        cat = AchievementCategory.ACADEMIC
    ach = Achievement(
        name=body.name, description=body.description,
        category=cat, points=body.points,
        rarity=body.rarity, badge_color=body.badge_color,
    )
    db.add(ach)
    await db.commit()
    await db.refresh(ach)
    return {"id": ach.id, "name": ach.name}


# ===========================================================================
# ADMIN — Points / Award points to student
# ===========================================================================

class AwardPointsBody(BaseModel):
    student_profile_id: int
    amount: int = Field(..., ge=1)
    reason: str = Field(..., min_length=1)


@admin_router.post("/points/award")
async def admin_award_points(
    body: AwardPointsBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Начислить баллы студенту."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")

    pts = (await db.execute(
        select(StudentPoints).where(StudentPoints.student_id == body.student_profile_id)
    )).scalar_one_or_none()

    if not pts:
        pts = StudentPoints(student_id=body.student_profile_id, total_points=0, available_points=0)
        db.add(pts)
        await db.flush()

    pts.total_points += body.amount
    pts.available_points += body.amount

    tx = PointsTransaction(
        student_id=body.student_profile_id,
        amount=body.amount,
        reason=body.reason,
        transaction_type="admin_award",
    )
    db.add(tx)
    await db.commit()
    return {"ok": True, "new_total": pts.total_points, "new_available": pts.available_points}


@admin_router.get("/points/leaderboard")
async def admin_points_leaderboard(
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Таблица лидеров по баллам."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")

    rows = (await db.execute(
        select(StudentPoints).order_by(StudentPoints.total_points.desc()).limit(limit)
    )).scalars().all()

    items = []
    for p in rows:
        sp = await db.get(StudentProfile, p.student_id)
        u = await db.get(User, sp.user_id) if sp else None
        items.append({
            "student_profile_id": p.student_id,
            "user": _user_display(u) if u else None,
            "total_points": p.total_points,
            "available_points": p.available_points,
            "level": p.level,
            "streak": p.daily_streak,
        })
    return items


# ===========================================================================
# ADMIN — Faculty / Group / Subject CRUD (unified)
# ===========================================================================

from models.education import Faculty, Department, Specialization, SubSpecialization, Subject, Attendance


class FacultyAdminBody(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    code: str = Field(..., min_length=1, max_length=20)
    name_kz: Optional[str] = None
    name_en: Optional[str] = None
    description: Optional[str] = None


class GroupAdminBody(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    specialization_id: int
    course_year: int = 1
    enrollment_year: int = 2024
    max_students: int = 30


class SubjectAdminBody(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    code: str = Field(..., min_length=1, max_length=50)
    credits: int = 3
    description: Optional[str] = None


@admin_router.get("/faculties")
async def admin_list_faculties(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Полный список факультетов с кафедрами и специальностями."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.IT_SPECIALIST):
        raise HTTPException(status_code=403, detail="Нет прав")
    faculties = (await db.execute(select(Faculty).order_by(Faculty.name))).scalars().all()
    items = []
    for f in faculties:
        depts = (await db.execute(
            select(Department).where(Department.faculty_id == f.id)
        )).scalars().all()
        specs = (await db.execute(
            select(Specialization).where(Specialization.faculty_id == f.id)
        )).scalars().all()
        group_count = 0
        for sp in specs:
            gc = (await db.execute(
                select(func.count(Group.id)).where(Group.specialization_id == sp.id)
            )).scalar_one()
            group_count += gc
        student_count = 0
        for sp in specs:
            gs = (await db.execute(
                select(Group.id).where(Group.specialization_id == sp.id)
            )).scalars().all()
            for gid in gs:
                sc = (await db.execute(
                    select(func.count(StudentProfile.id)).where(StudentProfile.group_id == gid)
                )).scalar_one()
                student_count += sc
        items.append({
            "id": f.id, "name": f.name, "code": f.code,
            "name_kz": f.name_kz, "name_en": f.name_en,
            "description": f.description, "is_active": f.is_active,
            "departments": [{"id": d.id, "name": d.name, "code": d.code} for d in depts],
            "specializations": [{"id": s.id, "name": s.name, "code": s.code, "category": s.category} for s in specs],
            "group_count": group_count,
            "student_count": student_count,
        })
    return items


@admin_router.post("/faculties")
async def admin_create_faculty(
    body: FacultyAdminBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    existing = (await db.execute(select(Faculty).where(Faculty.code == body.code))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Факультет с таким кодом уже существует")
    f = Faculty(name=body.name, code=body.code, name_kz=body.name_kz, name_en=body.name_en, description=body.description)
    db.add(f)
    await db.commit()
    await db.refresh(f)
    return {"id": f.id, "name": f.name}


@admin_router.delete("/faculties/{faculty_id}")
async def admin_delete_faculty(
    faculty_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    f = await db.get(Faculty, faculty_id)
    if not f:
        raise HTTPException(status_code=404)
    f.is_active = False
    await db.commit()
    return {"ok": True}


@admin_router.post("/groups")
async def admin_create_group(
    body: GroupAdminBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    from models.education import CourseYear
    try:
        cy = CourseYear(body.course_year)
    except ValueError:
        cy = CourseYear.FIRST
    existing = (await db.execute(select(Group).where(Group.name == body.name))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Группа с таким именем уже существует")
    g = Group(
        name=body.name, specialization_id=body.specialization_id,
        course_year=cy, enrollment_year=body.enrollment_year,
        max_students=body.max_students,
    )
    db.add(g)
    await db.commit()
    await db.refresh(g)
    return {"id": g.id, "name": g.name}


@admin_router.delete("/groups/{group_id}")
async def admin_delete_group(
    group_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    g = await db.get(Group, group_id)
    if not g:
        raise HTTPException(status_code=404)
    g.is_active = False
    await db.commit()
    return {"ok": True}


@admin_router.post("/subjects")
async def admin_create_subject(
    body: SubjectAdminBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    existing = (await db.execute(select(Subject).where(Subject.code == body.code))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Предмет с таким кодом уже существует")
    s = Subject(name=body.name, code=body.code, credits=body.credits, description=body.description)
    db.add(s)
    await db.commit()
    await db.refresh(s)
    return {"id": s.id, "name": s.name}


# ===========================================================================
# ADMIN — Audit Log
# ===========================================================================

@admin_router.get("/audit")
async def admin_audit_log(
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    total = (await db.execute(select(func.count(AuditLog.id)))).scalar_one()
    rows = (await db.execute(
        select(AuditLog).order_by(AuditLog.created_at.desc()).offset(skip).limit(limit)
    )).scalars().all()
    items = []
    for a in rows:
        u = await db.get(User, a.user_id)
        items.append({
            "id": a.id,
            "user": _user_display(u) if u else None,
            "action": a.action,
            "target_type": a.target_type,
            "target_id": a.target_id,
            "details": a.details,
            "created_at": a.created_at.isoformat(),
        })
    return {"items": items, "total": total}


# ===========================================================================
# ADMIN — Database Viewer (read-only)
# ===========================================================================

@admin_router.get("/db/tables")
async def admin_db_tables(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Список всех таблиц с количеством строк."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    from sqlalchemy import inspect as sa_inspect, text as sa_text
    result = await db.execute(sa_text(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ))
    table_names = [row[0] for row in result.fetchall()]
    tables = []
    for t in table_names:
        cnt = (await db.execute(sa_text(f'SELECT COUNT(*) FROM "{t}"'))).scalar_one()
        tables.append({"name": t, "row_count": cnt})
    return {"tables": tables}


@admin_router.get("/db/tables/{table_name}")
async def admin_db_table_rows(
    table_name: str,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Содержимое таблицы с пагинацией (read-only)."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    import re
    if not re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', table_name):
        raise HTTPException(status_code=400, detail="Неверное имя таблицы")
    from sqlalchemy import text as sa_text
    # Verify table exists
    exists = (await db.execute(sa_text(
        "SELECT name FROM sqlite_master WHERE type='table' AND name = :tn"
    ), {"tn": table_name})).fetchone()
    if not exists:
        raise HTTPException(status_code=404, detail="Таблица не найдена")
    # Get columns
    col_result = await db.execute(sa_text(f'PRAGMA table_info("{table_name}")'))
    columns = [{"name": r[1], "type": r[2]} for r in col_result.fetchall()]
    col_names = [c["name"] for c in columns]
    # Total count
    total = (await db.execute(sa_text(f'SELECT COUNT(*) FROM "{table_name}"'))).scalar_one()
    # Rows
    rows_result = await db.execute(sa_text(
        f'SELECT * FROM "{table_name}" LIMIT :lim OFFSET :off'
    ), {"lim": min(limit, 100), "off": skip})
    raw_rows = rows_result.fetchall()
    rows = []
    for r in raw_rows:
        row = {}
        for i, val in enumerate(r):
            row[col_names[i]] = str(val) if val is not None else None
        rows.append(row)
    return {"table": table_name, "columns": columns, "rows": rows, "total": total}


@admin_router.put("/db/tables/{table_name}/{row_id}")
async def admin_db_update_row(
    table_name: str,
    row_id: int,
    body: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Обновить строку в таблице. Логируется в audit_logs."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    import re
    if not re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', table_name):
        raise HTTPException(status_code=400, detail="Неверное имя таблицы")
    from sqlalchemy import text as sa_text
    # Verify table exists
    exists = (await db.execute(sa_text(
        "SELECT name FROM sqlite_master WHERE type='table' AND name = :tn"
    ), {"tn": table_name})).fetchone()
    if not exists:
        raise HTTPException(status_code=404, detail="Таблица не найдена")
    # Get column info
    col_result = await db.execute(sa_text(f'PRAGMA table_info("{table_name}")'))
    col_info = {r[1]: r[2] for r in col_result.fetchall()}
    # Find PK column
    pk_col = None
    pk_result = await db.execute(sa_text(f'PRAGMA table_info("{table_name}")'))
    for r in pk_result.fetchall():
        if r[5]:  # pk flag
            pk_col = r[1]
            break
    if not pk_col:
        pk_col = "id"
    # Get old values for audit
    old_row = (await db.execute(sa_text(
        f'SELECT * FROM "{table_name}" WHERE "{pk_col}" = :rid'
    ), {"rid": row_id})).fetchone()
    if not old_row:
        raise HTTPException(status_code=404, detail="Запись не найдена")
    old_cols = list(col_info.keys())
    old_vals = {old_cols[i]: str(old_row[i]) if old_row[i] is not None else None for i in range(len(old_cols))}
    # Filter changes to only valid columns (exclude PK)
    changes = {}
    for k, v in body.items():
        if k in col_info and k != pk_col:
            changes[k] = v
    if not changes:
        raise HTTPException(status_code=400, detail="Нет данных для обновления")
    # Build SET clause with params
    set_parts = []
    params = {"rid": row_id}
    for i, (k, v) in enumerate(changes.items()):
        param_name = f"p{i}"
        if not re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', k):
            continue
        set_parts.append(f'"{k}" = :{param_name}')
        params[param_name] = v
    if not set_parts:
        raise HTTPException(status_code=400, detail="Нет валидных полей")
    sql = f'UPDATE "{table_name}" SET {", ".join(set_parts)} WHERE "{pk_col}" = :rid'
    await db.execute(sa_text(sql), params)
    # Create audit log
    changed_details = []
    for k, new_v in changes.items():
        old_v = old_vals.get(k)
        if str(new_v) != str(old_v):
            changed_details.append(f"{k}: {old_v} → {new_v}")
    from models.admin_models import AuditLog
    audit = AuditLog(
        user_id=current_user.id,
        action="db_edit",
        target_type=table_name,
        target_id=row_id,
        details="; ".join(changed_details) if changed_details else "No changes",
    )
    db.add(audit)
    await db.commit()
    return {"ok": True, "changes": changed_details}


@admin_router.get("/db/tables/{table_name}/search")
async def admin_db_search(
    table_name: str,
    q: str = "",
    column: str = "",
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Поиск строк в таблице."""
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(status_code=403, detail="Нет прав")
    import re as _re
    if not _re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', table_name):
        raise HTTPException(status_code=400, detail="Неверное имя таблицы")
    from sqlalchemy import text as sa_text
    exists = (await db.execute(sa_text(
        "SELECT name FROM sqlite_master WHERE type='table' AND name = :tn"
    ), {"tn": table_name})).fetchone()
    if not exists:
        raise HTTPException(status_code=404, detail="Таблица не найдена")
    col_result = await db.execute(sa_text(f'PRAGMA table_info("{table_name}")'))
    columns = [{"name": r[1], "type": r[2]} for r in col_result.fetchall()]
    col_names = [c["name"] for c in columns]
    if not q:
        return {"table": table_name, "columns": columns, "rows": [], "total": 0}
    # Build WHERE clause
    if column and column in col_names and _re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', column):
        where = f'CAST("{column}" AS TEXT) LIKE :search'
    else:
        parts = [f'CAST("{c}" AS TEXT) LIKE :search' for c in col_names if _re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", c)]
        where = " OR ".join(parts)
    total = (await db.execute(sa_text(
        f'SELECT COUNT(*) FROM "{table_name}" WHERE {where}'
    ), {"search": f"%{q}%"})).scalar_one()
    rows_result = await db.execute(sa_text(
        f'SELECT * FROM "{table_name}" WHERE {where} LIMIT :lim OFFSET :off'
    ), {"search": f"%{q}%", "lim": min(limit, 100), "off": skip})
    rows = []
    for r in rows_result.fetchall():
        row = {}
        for i, val in enumerate(r):
            row[col_names[i]] = str(val) if val is not None else None
        rows.append(row)
    return {"table": table_name, "columns": columns, "rows": rows, "total": total}


# ===========================================================================
# ENHANCED CHAT — reply_to, read status, reactions, group CRUD
# ===========================================================================

class MessageSendEnhanced(BaseModel):
    content: str = Field(..., min_length=1)
    message_type: str = "text"
    reply_to_id: Optional[int] = None


class GroupChatCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    member_ids: List[int] = []


@chat_router.post("/group", status_code=status.HTTP_201_CREATED)
async def create_group_chat(
    body: GroupChatCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Создание группового чата."""
    chat = Chat(
        name=body.name,
        description=body.description,
        chat_type=ChatType.GROUP,
        created_by_id=current_user.id,
        last_message_at=datetime.utcnow(),
        is_active=True,
    )
    db.add(chat)
    await db.flush()
    # Add creator as admin
    db.add(ChatMember(chat_id=chat.id, user_id=current_user.id, role="admin"))
    # Add members
    for uid in body.member_ids:
        if uid != current_user.id:
            u = await db.get(User, uid)
            if u:
                db.add(ChatMember(chat_id=chat.id, user_id=uid, role="member"))
    await db.commit()
    await db.refresh(chat)
    return {"id": chat.id, "name": chat.name, "created": True}


@chat_router.post("/{chat_id}/messages/enhanced", status_code=status.HTTP_201_CREATED)
async def send_message_enhanced(
    chat_id: int,
    body: MessageSendEnhanced,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send message with optional reply_to and message_type."""
    chat = await _get_chat_or_404(chat_id, current_user, db)
    try:
        mt = MessageType(body.message_type)
    except ValueError:
        mt = MessageType.TEXT
    msg = Message(
        chat_id=chat_id,
        sender_id=current_user.id,
        content=body.content,
        message_type=mt,
        reply_to_id=body.reply_to_id,
    )
    db.add(msg)
    chat.last_message_at = datetime.utcnow()
    chat.last_message_id = msg.id
    await db.commit()
    await db.refresh(msg)

    # Build reply_to data
    reply_data = None
    if msg.reply_to_id:
        reply_msg = await db.get(Message, msg.reply_to_id)
        if reply_msg:
            reply_sender = await db.get(User, reply_msg.sender_id)
            reply_data = {
                "id": reply_msg.id,
                "content": reply_msg.content[:80],
                "sender_name": f"{reply_sender.first_name} {reply_sender.last_name}" if reply_sender else "—",
            }

    return {
        "id": msg.id,
        "content": msg.content,
        "message_type": msg.message_type.value,
        "reply_to": reply_data,
        "created_at": msg.created_at.isoformat(),
        "is_mine": True,
        "sender": _user_display(current_user),
    }


@chat_router.post("/{chat_id}/read")
async def mark_chat_read(
    chat_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Отметить сообщения прочитанными."""
    membership = (await db.execute(
        select(ChatMember).where(and_(ChatMember.chat_id == chat_id, ChatMember.user_id == current_user.id))
    )).scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=403)
    # Get last message id
    last_msg = (await db.execute(
        select(Message.id).where(Message.chat_id == chat_id).order_by(Message.created_at.desc()).limit(1)
    )).scalar_one_or_none()
    if last_msg:
        membership.last_read_message_id = last_msg
    await db.commit()
    return {"ok": True}


@chat_router.get("/{chat_id}/messages/enhanced")
async def get_messages_enhanced(
    chat_id: int,
    skip: int = 0,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Messages with reply_to data, reactions, read status."""
    await _get_chat_or_404(chat_id, current_user, db)

    result = await db.execute(
        select(Message)
        .where(and_(Message.chat_id == chat_id, Message.is_deleted == False))
        .order_by(Message.created_at.asc())
        .offset(skip).limit(limit)
    )
    messages = result.scalars().all()

    sender_ids = list({m.sender_id for m in messages})
    senders = {}
    if sender_ids:
        senders_result = await db.execute(select(User).where(User.id.in_(sender_ids)))
        senders = {u.id: u for u in senders_result.scalars().all()}

    # Get read status for all members
    members_result = await db.execute(
        select(ChatMember).where(ChatMember.chat_id == chat_id)
    )
    members = members_result.scalars().all()
    read_map = {m.user_id: m.last_read_message_id or 0 for m in members}

    # Get reactions
    from models.communication import MessageReaction
    msg_ids = [m.id for m in messages]
    reactions_map: dict = {}
    if msg_ids:
        rx = (await db.execute(
            select(MessageReaction).where(MessageReaction.message_id.in_(msg_ids))
        )).scalars().all()
        for r in rx:
            reactions_map.setdefault(r.message_id, []).append({"emoji": r.emoji, "user_id": r.user_id})

    output = []
    for m in messages:
        # Reply
        reply_data = None
        if m.reply_to_id:
            reply_msg = await db.get(Message, m.reply_to_id)
            if reply_msg:
                rs = senders.get(reply_msg.sender_id)
                reply_data = {
                    "id": reply_msg.id,
                    "content": reply_msg.content[:80],
                    "sender_name": f"{rs.first_name} {rs.last_name}" if rs else "—",
                }
        # Read by count (how many members have read this message)
        read_by = sum(1 for uid, last_read in read_map.items() if last_read >= m.id and uid != m.sender_id)

        output.append({
            "id": m.id,
            "content": m.content,
            "message_type": m.message_type.value,
            "reply_to": reply_data,
            "reactions": reactions_map.get(m.id, []),
            "read_by_count": read_by,
            "created_at": m.created_at.isoformat(),
            "is_mine": m.sender_id == current_user.id,
            "is_edited": m.is_edited,
            "sender": _user_display(senders[m.sender_id]) if m.sender_id in senders else None,
        })
    return output


class ReactionBody(BaseModel):
    emoji: str = Field(..., min_length=1, max_length=10)


@chat_router.post("/{chat_id}/messages/{message_id}/reaction")
async def toggle_reaction(
    chat_id: int,
    message_id: int,
    body: ReactionBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from models.communication import MessageReaction
    await _get_chat_or_404(chat_id, current_user, db)
    existing = (await db.execute(
        select(MessageReaction).where(and_(
            MessageReaction.message_id == message_id,
            MessageReaction.user_id == current_user.id,
            MessageReaction.emoji == body.emoji,
        ))
    )).scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
        return {"added": False, "emoji": body.emoji}
    else:
        db.add(MessageReaction(message_id=message_id, user_id=current_user.id, emoji=body.emoji))
        await db.commit()
        return {"added": True, "emoji": body.emoji}


@chat_router.get("/enhanced")
async def list_chats_enhanced(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Enhanced chat list with unread counts."""
    memberships_result = await db.execute(
        select(ChatMember).where(ChatMember.user_id == current_user.id)
    )
    memberships = memberships_result.scalars().all()
    if not memberships:
        return []

    membership_map = {m.chat_id: m for m in memberships}
    chat_ids = list(membership_map.keys())

    chats_result = await db.execute(
        select(Chat).where(and_(Chat.id.in_(chat_ids), Chat.is_active == True))
        .order_by(Chat.last_message_at.desc().nullslast())
    )
    chats = chats_result.scalars().all()

    output = []
    for chat in chats:
        my_membership = membership_map[chat.id]
        last_read = my_membership.last_read_message_id or 0

        # Unread count
        unread = (await db.execute(
            select(func.count(Message.id)).where(and_(
                Message.chat_id == chat.id,
                Message.is_deleted == False,
                Message.id > last_read,
                Message.sender_id != current_user.id,
            ))
        )).scalar_one()

        other_user = None
        if chat.chat_type == ChatType.PRIVATE:
            other_member = (await db.execute(
                select(ChatMember).where(and_(ChatMember.chat_id == chat.id, ChatMember.user_id != current_user.id))
            )).scalar_one_or_none()
            if other_member:
                other_user = await db.get(User, other_member.user_id)

        last_msg = (await db.execute(
            select(Message).where(and_(Message.chat_id == chat.id, Message.is_deleted == False))
            .order_by(Message.created_at.desc()).limit(1)
        )).scalar_one_or_none()

        # Member count for groups
        member_count = 0
        if chat.chat_type != ChatType.PRIVATE:
            member_count = (await db.execute(
                select(func.count(ChatMember.id)).where(ChatMember.chat_id == chat.id)
            )).scalar_one()

        output.append({
            "id": chat.id,
            "name": chat.name or (f"{other_user.first_name} {other_user.last_name}" if other_user else "Чат"),
            "chat_type": chat.chat_type.value,
            "avatar_url": chat.avatar_url or (other_user.avatar_url if other_user else None),
            "other_user": _user_display(other_user) if other_user else None,
            "last_message": {
                "content": last_msg.content,
                "created_at": last_msg.created_at.isoformat(),
                "sender_id": last_msg.sender_id,
            } if last_msg else None,
            "unread_count": unread,
            "is_muted": my_membership.is_muted,
            "is_pinned": my_membership.is_pinned,
            "member_count": member_count,
            "created_at": chat.created_at.isoformat(),
        })
    return output
