"""API for Next Level EduAI algorithms."""
from __future__ import annotations

import time
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from database.connection import get_db
from models.user import User
from routes.deps import get_current_user, require_admin, require_teacher
from services.next_level_ai_service import NextLevelAIEngine

router = APIRouter()


class BehaviorEventIn(BaseModel):
    event_type: str = Field(..., min_length=1, max_length=80)
    source: str = "platform"
    page_url: Optional[str] = None
    subject_id: Optional[int] = None
    topic_id: Optional[int] = None
    plan_id: Optional[int] = None
    step_id: Optional[int] = None
    session_id: Optional[str] = None
    value_float: Optional[float] = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class BehaviorEventBatch(BaseModel):
    events: list[BehaviorEventIn]


class PanicRequest(BaseModel):
    topic: Optional[str] = None
    subject: Optional[str] = None


class PanicAnswerRequest(BaseModel):
    answers: list[str]


class BossStartRequest(BaseModel):
    topic: str
    subject: Optional[str] = None


class BossAnswerRequest(BaseModel):
    answer_index: int


class BossActionRequest(BaseModel):
    node_id: str
    answer_text: Optional[str] = None
    answer_index: Optional[int] = None


class DebateStartRequest(BaseModel):
    topic: str
    thesis: str
    subject: Optional[str] = None


class DebateAnswerRequest(BaseModel):
    answer: str


class IndependentWorkTextRequest(BaseModel):
    title: str
    work_type: str = "rk1"
    subject_id: Optional[int] = None
    content_text: str
    assignment_id: Optional[int] = None


class IndependentWorkGradeRequest(BaseModel):
    score: Optional[float] = None
    comment: Optional[str] = None
    status: str = "accepted"


class IndependentWorkAssignmentCreate(BaseModel):
    group_id: int
    subject_id: int
    work_type: str = "rk1"
    title: Optional[str] = None
    instructions: Optional[str] = None
    due_at: Optional[str] = None


@router.get("/student/overview")
async def get_student_overview(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.get_student_overview(db, current_user.id)


@router.post("/events/batch")
async def record_behavior_events(
    payload: BehaviorEventBatch,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.record_behavior_events(
        db,
        current_user.id,
        [event.model_dump() for event in payload.events],
    )


@router.post("/panic/check")
async def check_panic(
    payload: PanicRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.check_panic(db, current_user.id, payload.topic, payload.subject)


@router.post("/panic/{session_id}/answer")
async def answer_panic(
    session_id: int,
    payload: PanicAnswerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.answer_panic(db, current_user.id, session_id, payload.answers)


@router.post("/boss/start")
async def start_boss(
    payload: BossStartRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.start_boss(db, current_user.id, payload.topic, payload.subject)


@router.post("/boss/{session_id}/answer")
async def answer_boss(
    session_id: int,
    payload: BossAnswerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.answer_boss(db, current_user.id, session_id, payload.answer_index)


@router.post("/boss/{session_id}/action")
async def boss_action(
    session_id: int,
    payload: BossActionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.boss_action(
        db,
        current_user.id,
        session_id,
        payload.node_id,
        payload.answer_text,
        payload.answer_index,
    )


@router.post("/debate/start")
async def start_debate(
    payload: DebateStartRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.start_debate(
        db,
        current_user.id,
        payload.topic,
        payload.thesis,
        payload.subject,
    )


@router.post("/debate/{session_id}/answer")
async def answer_debate(
    session_id: int,
    payload: DebateAnswerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.answer_debate(db, current_user.id, session_id, payload.answer)


@router.post("/sos/evaluate")
async def evaluate_sos(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.evaluate_sos(db, current_user.id)


@router.get("/independent-work")
async def list_my_independent_works(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.list_independent_works(db, current_user, staff_scope=False)


@router.get("/independent-work/assignments")
async def list_my_independent_work_assignments(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.list_independent_work_assignments(db, current_user, staff_scope=False)


@router.post("/independent-work/text")
async def submit_independent_work_text(
    payload: IndependentWorkTextRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.submit_independent_work(
        db,
        current_user.id,
        payload.title,
        payload.work_type,
        payload.subject_id,
        payload.content_text,
        assignment_id=payload.assignment_id,
    )


@router.post("/independent-work/upload")
async def submit_independent_work_file(
    title: str = Form(...),
    work_type: str = Form("rk1"),
    subject_id: Optional[int] = Form(None),
    assignment_id: Optional[int] = Form(None),
    content_text: Optional[str] = Form(None),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    safe_name = Path(file.filename or "work.bin").name
    if not safe_name:
        raise HTTPException(status_code=400, detail="File name is required")
    upload_dir = Path(__file__).resolve().parents[1] / "uploads" / "independent_works" / str(current_user.id)
    upload_dir.mkdir(parents=True, exist_ok=True)
    target_path = upload_dir / f"{int(time.time())}_{safe_name}"
    raw = await file.read()
    target_path.write_bytes(raw)
    extracted = _extract_submission_text(target_path, raw, file.content_type)
    merged_text = "\n\n".join(part for part in [content_text, extracted] if part)
    return await NextLevelAIEngine.submit_independent_work(
        db,
        current_user.id,
        title,
        work_type,
        subject_id,
        merged_text,
        str(target_path),
        safe_name,
        assignment_id=assignment_id,
    )


@router.get("/staff/independent-work")
async def list_staff_independent_works(
    current_user: User = Depends(require_teacher),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.list_independent_works(db, current_user, staff_scope=True)


@router.get("/staff/independent-work/assignments")
async def list_staff_independent_work_assignments(
    current_user: User = Depends(require_teacher),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.list_independent_work_assignments(db, current_user, staff_scope=True)


@router.post("/staff/independent-work/assignments")
async def create_staff_independent_work_assignment(
    payload: IndependentWorkAssignmentCreate,
    current_user: User = Depends(require_teacher),
    db: AsyncSession = Depends(get_db),
):
    due_at = None
    if payload.due_at:
        try:
            due_at = datetime.fromisoformat(payload.due_at.replace("Z", "+00:00")).replace(tzinfo=None)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid due_at")
    return await NextLevelAIEngine.create_independent_work_assignment(
        db,
        current_user,
        payload.group_id,
        payload.subject_id,
        payload.work_type,
        payload.title,
        payload.instructions,
        due_at,
    )


@router.post("/staff/independent-work/assignments/{assignment_id}/close")
async def close_staff_independent_work_assignment(
    assignment_id: int,
    current_user: User = Depends(require_teacher),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.close_independent_work_assignment(db, current_user, assignment_id)


@router.post("/staff/independent-work/{work_id}/grade")
async def grade_independent_work(
    work_id: int,
    payload: IndependentWorkGradeRequest,
    current_user: User = Depends(require_teacher),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.grade_independent_work(
        db,
        current_user,
        work_id,
        payload.score,
        payload.comment,
        payload.status,
    )


@router.get("/staff/overview")
async def get_staff_overview(
    current_user: User = Depends(require_teacher),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.staff_overview(db, current_user, admin_scope=False)


@router.get("/admin/overview")
async def get_admin_overview(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    return await NextLevelAIEngine.staff_overview(db, current_user, admin_scope=True)


def _extract_submission_text(path: Path, raw: bytes, content_type: Optional[str]) -> str:
    suffix = path.suffix.lower()
    if suffix in {".txt", ".md", ".csv"} or (content_type or "").startswith("text/"):
        return raw.decode("utf-8", errors="ignore")
    if suffix == ".pdf":
        try:
            import PyPDF2  # type: ignore

            reader = PyPDF2.PdfReader(str(path))
            return "\n".join(page.extract_text() or "" for page in reader.pages[:12]).strip()
        except Exception:
            return ""
    if suffix == ".docx":
        try:
            import docx  # type: ignore

            document = docx.Document(str(path))
            return "\n".join(p.text for p in document.paragraphs).strip()
        except Exception:
            return ""
    return raw[:12000].decode("utf-8", errors="ignore")
