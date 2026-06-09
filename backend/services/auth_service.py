"""
Сервис аутентификации.
Поддерживает: ИИН + пароль, Face Recognition, Email, Phone, Google OAuth.
"""
import re
import hashlib
import secrets
from datetime import datetime, timedelta
from typing import Optional, Tuple, List
import bcrypt as _bcrypt
from passlib.context import CryptContext
from jose import jwt, JWTError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from loguru import logger

from config.settings import settings
from models.user import User, UserSession, LoginMethod, VerificationStatus, UserRole


if not hasattr(_bcrypt, "__about__"):
    class _BcryptAbout:
        __version__ = getattr(_bcrypt, "__version__", "unknown")

    _bcrypt.__about__ = _BcryptAbout()


# Контекст для хэширования паролей
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class AuthService:
    """Сервис аутентификации"""
    
    @staticmethod
    def hash_password(password: str) -> str:
        """Хэширование пароля"""
        return pwd_context.hash(password)
    
    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        """Проверка пароля"""
        return pwd_context.verify(plain_password, hashed_password)
    
    @staticmethod
    def validate_iin(iin: str) -> bool:
        """
        Валидация ИИН Казахстана.
        ИИН состоит из 12 цифр:
        - 6 цифр: дата рождения (ГГММДД)
        - 1 цифра: век и пол
        - 5 цифр: порядковый номер и контрольная сумма
        """
        if not iin or len(iin) != 12:
            return False
        if not iin.isdigit():
            return False
        
        # Проверка даты рождения (базовая)
        year = int(iin[0:2])
        month = int(iin[2:4])
        day = int(iin[4:6])
        
        if month < 1 or month > 12:
            return False
        if day < 1 or day > 31:
            return False
        
        # Проверка контрольной суммы
        weights1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
        weights2 = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2]
        
        sum1 = sum(int(iin[i]) * weights1[i] for i in range(11))
        check = sum1 % 11
        
        if check == 10:
            sum2 = sum(int(iin[i]) * weights2[i] for i in range(11))
            check = sum2 % 11
        
        return check == int(iin[11])
    
    @staticmethod
    def validate_email(email: str) -> bool:
        """Валидация email"""
        pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        return bool(re.match(pattern, email))
    
    @staticmethod
    def validate_phone(phone: str) -> bool:
        """Валидация казахстанского номера телефона"""
        # Удаляем все символы кроме цифр
        digits = re.sub(r'\D', '', phone)
        
        # Казахстанские номера начинаются с 7 или +7 и имеют 11 цифр
        if len(digits) == 11 and digits.startswith('7'):
            return True
        if len(digits) == 10 and digits.startswith('7'):
            return True
        return False
    
    @staticmethod
    def create_access_token(user_id: int, role: UserRole, expires_delta: Optional[timedelta] = None) -> str:
        """Создание access token"""
        expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
        
        to_encode = {
            "sub": str(user_id),
            "role": role.value,
            "type": "access",
            "exp": expire
        }
        
        return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    
    @staticmethod
    def create_refresh_token(user_id: int) -> Tuple[str, str, datetime]:
        """
        Создание refresh token.
        
        Returns:
            (token, token_hash, expires_at)
        """
        token = secrets.token_urlsafe(64)
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        expires_at = datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        
        return token, token_hash, expires_at
    
    @staticmethod
    def decode_token(token: str) -> Optional[dict]:
        """Декодирование JWT токена"""
        try:
            payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
            return payload
        except JWTError as e:
            logger.debug(f"JWT decode error: {e}")
            return None
    
    async def authenticate_by_iin(
        self, 
        db: AsyncSession, 
        iin: str, 
        password: str
    ) -> Optional[User]:
        """Аутентификация по ИИН и паролю"""
        # Проверяем только формат (12 цифр), без проверки контрольной суммы
        # чтобы не блокировать вход пользователям, зарегистрированным без валидации
        if not iin or len(iin) != 12 or not iin.isdigit():
            return None
        
        result = await db.execute(select(User).where(User.iin == iin))
        user = result.scalar_one_or_none()
        
        if not user:
            return None
        
        if not self.verify_password(password, user.password_hash):
            return None
        
        if not user.is_active:
            return None
        
        return user
    
    async def authenticate_by_email(
        self, 
        db: AsyncSession, 
        email: str, 
        password: str
    ) -> Optional[User]:
        """Аутентификация по email и паролю"""
        result = await db.execute(select(User).where(User.email == email.lower()))
        user = result.scalar_one_or_none()
        
        if not user:
            return None
        
        if not self.verify_password(password, user.password_hash):
            return None
        
        if not user.is_active:
            return None
        
        return user
    
    async def authenticate_by_phone(
        self, 
        db: AsyncSession, 
        phone: str, 
        password: str
    ) -> Optional[User]:
        """Аутентификация по телефону и паролю"""
        # Нормализуем номер телефона
        digits = re.sub(r'\D', '', phone)
        if len(digits) == 10:
            digits = '7' + digits
        
        result = await db.execute(select(User).where(User.phone == digits))
        user = result.scalar_one_or_none()
        
        if not user:
            return None
        
        if not self.verify_password(password, user.password_hash):
            return None
        
        if not user.is_active:
            return None
        
        return user
    
    async def get_user_by_id(self, db: AsyncSession, user_id: int) -> Optional[User]:
        """Получение пользователя по ID"""
        result = await db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()
    
    async def get_user_by_iin(self, db: AsyncSession, iin: str) -> Optional[User]:
        """Получение пользователя по ИИН"""
        result = await db.execute(select(User).where(User.iin == iin))
        return result.scalar_one_or_none()
    
    async def create_session(
        self,
        db: AsyncSession,
        user: User,
        login_method: LoginMethod,
        device_info: Optional[str] = None,
        ip_address: Optional[str] = None
    ) -> Tuple[str, str]:
        """
        Создание сессии и токенов.
        
        Returns:
            (access_token, refresh_token)
        """
        access_token = self.create_access_token(user.id, user.role)
        refresh_token, token_hash, expires_at = self.create_refresh_token(user.id)
        
        session = UserSession(
            user_id=user.id,
            refresh_token_hash=token_hash,
            device_info=device_info,
            ip_address=ip_address,
            login_method=login_method,
            expires_at=expires_at
        )
        
        db.add(session)
        
        # Обновляем информацию о последнем входе
        user.last_login_method = login_method
        user.last_seen = datetime.utcnow()
        user.is_online = True
        
        await db.commit()
        
        return access_token, refresh_token
    
    async def refresh_tokens(
        self,
        db: AsyncSession,
        refresh_token: str
    ) -> Optional[Tuple[str, str]]:
        """
        Обновление токенов по refresh token.
        
        Returns:
            (new_access_token, new_refresh_token) или None
        """
        token_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
        
        result = await db.execute(
            select(UserSession)
            .where(UserSession.refresh_token_hash == token_hash)
            .where(UserSession.is_active == True)
            .where(UserSession.expires_at > datetime.utcnow())
        )
        session = result.scalar_one_or_none()
        
        if not session:
            return None
        
        user = await self.get_user_by_id(db, session.user_id)
        if not user or not user.is_active:
            return None
        
        # Инвалидируем старую сессию
        session.is_active = False
        
        # Создаём новую
        return await self.create_session(
            db, user, session.login_method,
            session.device_info, session.ip_address
        )
    
    async def logout(self, db: AsyncSession, refresh_token: str) -> bool:
        """Выход из системы (инвалидация сессии)"""
        token_hash = hashlib.sha256(refresh_token.encode()).hexdigest()
        
        result = await db.execute(
            select(UserSession).where(UserSession.refresh_token_hash == token_hash)
        )
        session = result.scalar_one_or_none()
        
        if session:
            session.is_active = False
            await db.commit()
            return True
        
        return False
    
    async def logout_all_sessions(self, db: AsyncSession, user_id: int) -> int:
        """Выход из всех сессий пользователя"""
        result = await db.execute(
            select(UserSession)
            .where(UserSession.user_id == user_id)
            .where(UserSession.is_active == True)
        )
        sessions = result.scalars().all()
        
        for session in sessions:
            session.is_active = False
        
        await db.commit()
        return len(sessions)
    
    async def check_user_exists(
        self,
        db: AsyncSession,
        iin: Optional[str] = None,
        email: Optional[str] = None,
        phone: Optional[str] = None
    ) -> bool:
        """Проверка существования пользователя"""
        conditions = []
        if iin:
            conditions.append(User.iin == iin)
        if email:
            conditions.append(User.email == email.lower())
        if phone:
            digits = re.sub(r'\D', '', phone)
            if len(digits) == 10:
                digits = '7' + digits
            conditions.append(User.phone == digits)
        
        if not conditions:
            return False
        
        result = await db.execute(select(User).where(or_(*conditions)))
        return result.scalar_one_or_none() is not None


# Глобальный экземпляр сервиса
auth_service = AuthService()
