"""
Зависимости для API маршрутов.
"""
from typing import Optional, List
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database.connection import get_db
from services.auth_service import auth_service
from models.user import User, UserRole

# Bearer token схема
security = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: AsyncSession = Depends(get_db)
) -> User:
    """
    Получение текущего пользователя из JWT токена.
    """
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется авторизация",
            headers={"WWW-Authenticate": "Bearer"}
        )
    
    token = credentials.credentials
    payload = auth_service.decode_token(token)
    
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Невалидный токен",
            headers={"WWW-Authenticate": "Bearer"}
        )
    
    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный тип токена",
            headers={"WWW-Authenticate": "Bearer"}
        )
    
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Невалидный токен",
            headers={"WWW-Authenticate": "Bearer"}
        )
    
    user = await auth_service.get_user_by_id(db, int(user_id))
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Пользователь не найден"
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Аккаунт деактивирован"
        )
    
    return user


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: AsyncSession = Depends(get_db)
) -> Optional[User]:
    """
    Получение текущего пользователя (опционально).
    Не выбрасывает исключение если пользователь не авторизован.
    """
    if not credentials:
        return None
    
    try:
        return await get_current_user(credentials, db)
    except HTTPException:
        return None


class RoleChecker:
    """
    Проверка роли пользователя.
    Использование: Depends(RoleChecker([UserRole.ADMIN, UserRole.DEAN]))
    """
    
    def __init__(self, allowed_roles: List[UserRole]):
        self.allowed_roles = allowed_roles
    
    async def __call__(self, user: User = Depends(get_current_user)) -> User:
        if user.role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Недостаточно прав для выполнения операции"
            )
        return user


# Предустановленные проверки ролей
require_super_admin = RoleChecker([UserRole.SUPER_ADMIN])
require_admin = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN])
require_it_specialist = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.IT_SPECIALIST])
require_dean = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEAN])
require_department_head = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEAN, UserRole.DEPARTMENT_HEAD])
require_curator = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEAN, UserRole.DEPARTMENT_HEAD, UserRole.CURATOR, UserRole.TEACHER])
require_teacher = RoleChecker([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.DEAN, UserRole.DEPARTMENT_HEAD, UserRole.CURATOR, UserRole.TEACHER])


async def get_verified_user(user: User = Depends(get_current_user)) -> User:
    """
    Получение только верифицированного пользователя.
    """
    from models.user import VerificationStatus
    
    if user.verification_status != VerificationStatus.VERIFIED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Требуется верификация аккаунта"
        )
    
    return user
