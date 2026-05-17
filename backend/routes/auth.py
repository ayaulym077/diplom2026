"""
API маршруты для аутентификации.
"""
import uuid
import shutil
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, status, Request, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession

from database.connection import get_db
from services.auth_service import auth_service
from services.face_recognition_service import face_service
from models.user import User, LoginMethod, VerificationStatus, UserRole
from schemas.auth import (
    LoginByIINRequest, LoginByEmailRequest, LoginByPhoneRequest,
    LoginByFaceRequest, RegisterRequest, TokenResponse,
    RefreshTokenRequest, PasswordResetByFaceRequest,
    PasswordChangeRequest, FaceRegistrationRequest,
    VerifyFaceRequest, VerifyFaceResponse
)
from schemas.user import UserResponse
from routes.deps import get_current_user
from config.settings import settings

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

router = APIRouter()


def get_client_ip(request: Request) -> str:
    """Получение IP клиента"""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/login/iin", response_model=TokenResponse)
async def login_by_iin(
    data: LoginByIINRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Вход по ИИН и паролю"""
    user = await auth_service.authenticate_by_iin(db, data.iin, data.password)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный ИИН или пароль"
        )
    
    access_token, refresh_token = await auth_service.create_session(
        db, user, LoginMethod.IIN_PASSWORD,
        data.device_info, get_client_ip(request)
    )

    # Anomaly detection
    from services.anomaly_service import detect_login_anomaly
    await detect_login_anomaly(db, user.id, get_client_ip(request), True)

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/login/email", response_model=TokenResponse)
async def login_by_email(
    data: LoginByEmailRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Вход по email и паролю (неверифицированный аккаунт)"""
    user = await auth_service.authenticate_by_email(db, data.email, data.password)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный email или пароль"
        )
    
    access_token, refresh_token = await auth_service.create_session(
        db, user, LoginMethod.EMAIL,
        data.device_info, get_client_ip(request)
    )

    from services.anomaly_service import detect_login_anomaly
    await detect_login_anomaly(db, user.id, get_client_ip(request), True)

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/login/phone", response_model=TokenResponse)
async def login_by_phone(
    data: LoginByPhoneRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Вход по телефону и паролю (неверифицированный аккаунт)"""
    user = await auth_service.authenticate_by_phone(db, data.phone, data.password)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный номер телефона или пароль"
        )
    
    access_token, refresh_token = await auth_service.create_session(
        db, user, LoginMethod.PHONE,
        data.device_info, get_client_ip(request)
    )

    from services.anomaly_service import detect_login_anomaly
    await detect_login_anomaly(db, user.id, get_client_ip(request), True)

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/login/face", response_model=TokenResponse)
async def login_by_face(
    data: LoginByFaceRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Вход по Face Recognition"""
    if not face_service.is_available:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face Recognition недоступен"
        )
    
    user = await face_service.authenticate_by_face(db, data.image)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Лицо не распознано"
        )
    
    access_token, refresh_token = await auth_service.create_session(
        db, user, LoginMethod.FACE_RECOGNITION,
        data.device_info, get_client_ip(request)
    )

    from services.anomaly_service import detect_login_anomaly
    await detect_login_anomaly(db, user.id, get_client_ip(request), True)

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/register", response_model=TokenResponse)
async def register(
    data: RegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Регистрация нового пользователя"""
    # Проверяем существование пользователя
    exists = await auth_service.check_user_exists(db, data.iin, data.email, data.phone)
    if exists:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пользователь с такими данными уже существует"
        )
    
    # Определяем метод входа и статус верификации
    if data.iin and auth_service.validate_iin(data.iin):
        login_method = LoginMethod.IIN_PASSWORD
        verification_status = VerificationStatus.PENDING
    else:
        login_method = LoginMethod.EMAIL if data.email else LoginMethod.PHONE
        verification_status = VerificationStatus.UNVERIFIED
    
    # Определяем роль
    role_map = {
        'student': UserRole.STUDENT,
        'teacher': UserRole.TEACHER,
        'curator': UserRole.CURATOR,
        'admin': UserRole.ADMIN,
    }
    user_role = role_map.get(data.role, UserRole.STUDENT)
    
    # Создаем пользователя
    user = User(
        iin=data.iin,
        email=data.email.lower() if data.email else None,
        phone=data.phone,
        password_hash=auth_service.hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        middle_name=data.middle_name,
        role=user_role,
        verification_status=verification_status
    )
    
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    # Создаем сессию
    access_token, refresh_token = await auth_service.create_session(
        db, user, login_method, None, get_client_ip(request)
    )
    
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_tokens(
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db)
):
    """Обновление токенов"""
    result = await auth_service.refresh_tokens(db, data.refresh_token)
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Невалидный refresh token"
        )
    
    access_token, refresh_token = result
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/logout")
async def logout(
    data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db)
):
    """Выход из системы"""
    await auth_service.logout(db, data.refresh_token)
    return {"message": "Успешный выход"}


@router.post("/logout/all")
async def logout_all(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Выход из всех сессий"""
    count = await auth_service.logout_all_sessions(db, current_user.id)
    return {"message": f"Закрыто {count} сессий"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """Получение текущего пользователя"""
    return current_user


@router.post("/me/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Загрузка аватара пользователя"""
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Допустимы только изображения (JPEG, PNG, WebP, GIF)")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="Файл слишком большой (макс. 10 МБ)")

    ext = file.filename.rsplit(".", 1)[-1] if file.filename and "." in file.filename else "jpg"
    filename = f"{current_user.id}_{uuid.uuid4().hex[:8]}.{ext}"
    dest = UPLOAD_DIR / "avatars" / filename
    dest.write_bytes(content)

    # Delete old avatar file if exists
    if current_user.avatar_url and current_user.avatar_url.startswith("/uploads/avatars/"):
        old_path = UPLOAD_DIR.parent / current_user.avatar_url.lstrip("/").replace("uploads/", "uploads" + "/", 1)
        # simplify
        old_file = UPLOAD_DIR / "avatars" / current_user.avatar_url.split("/")[-1]
        if old_file.exists() and old_file != dest:
            old_file.unlink(missing_ok=True)

    current_user.avatar_url = f"/uploads/avatars/{filename}"
    db.add(current_user)
    await db.commit()

    return {"avatar_url": current_user.avatar_url}


@router.post("/me/banner")
async def upload_banner(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Загрузка баннера профиля"""
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Допустимы только изображения (JPEG, PNG, WebP, GIF)")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="Файл слишком большой (макс. 10 МБ)")

    ext = file.filename.rsplit(".", 1)[-1] if file.filename and "." in file.filename else "jpg"
    filename = f"banner_{current_user.id}_{uuid.uuid4().hex[:8]}.{ext}"
    dest = UPLOAD_DIR / "avatars" / filename
    dest.write_bytes(content)

    # Store in user model — use avatar_url field pattern or a separate field
    # For now we return the URL and frontend can use it  
    banner_url = f"/uploads/avatars/{filename}"
    return {"banner_url": banner_url}


@router.post("/me/document")
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Загрузка документа (резюме, сертификат и т.д.)"""
    allowed = ALLOWED_IMAGE_TYPES | {"application/pdf", "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Допустимы: изображения, PDF, DOC/DOCX")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="Файл слишком большой (макс. 10 МБ)")

    ext = file.filename.rsplit(".", 1)[-1] if file.filename and "." in file.filename else "pdf"
    safe_name = file.filename.replace(" ", "_") if file.filename else f"doc.{ext}"
    filename = f"{current_user.id}_{uuid.uuid4().hex[:8]}_{safe_name}"
    dest = UPLOAD_DIR / "documents" / filename
    dest.write_bytes(content)

    return {"url": f"/uploads/documents/{filename}", "name": file.filename, "type": file.content_type}


@router.post("/face/register")
async def register_face(
    data: FaceRegistrationRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Регистрация лица для пользователя"""
    if not face_service.is_available:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face Recognition недоступен"
        )
    
    success = await face_service.register_face(db, current_user, data.image)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Не удалось распознать лицо на изображении"
        )
    
    return {"message": "Лицо успешно зарегистрировано"}


@router.post("/face/verify", response_model=VerifyFaceResponse)
async def verify_face(
    data: VerifyFaceRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Верификация лица пользователя"""
    if not face_service.is_available:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face Recognition недоступен"
        )
    
    verified, confidence = await face_service.verify_face(db, current_user, data.image)
    
    return VerifyFaceResponse(
        verified=verified,
        confidence=confidence,
        message="Лицо верифицировано" if verified else "Лицо не совпадает"
    )


@router.post("/password/reset/face", response_model=TokenResponse)
async def reset_password_by_face(
    data: PasswordResetByFaceRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Сброс пароля через Face Recognition"""
    if not face_service.is_available:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face Recognition недоступен"
        )
    
    user = await face_service.authenticate_by_face(db, data.image)
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Лицо не распознано"
        )
    
    # Обновляем пароль
    user.password_hash = auth_service.hash_password(data.new_password)
    
    # Закрываем все сессии
    await auth_service.logout_all_sessions(db, user.id)
    
    # Создаем новую сессию
    access_token, refresh_token = await auth_service.create_session(
        db, user, LoginMethod.FACE_RECOGNITION, None, get_client_ip(request)
    )
    
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/password/change")
async def change_password(
    data: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Смена пароля"""
    if not auth_service.verify_password(data.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неверный текущий пароль"
        )
    
    current_user.password_hash = auth_service.hash_password(data.new_password)
    await db.commit()
    
    return {"message": "Пароль успешно изменен"}
