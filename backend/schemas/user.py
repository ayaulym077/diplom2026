"""
Pydantic схемы для пользователей.
"""
from datetime import datetime, date
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, EmailStr, Field, HttpUrl, validator
from models.user import UserRole, VerificationStatus, DocumentType


class SocialLinks(BaseModel):
    """Социальные сети"""
    instagram: Optional[str] = None
    github: Optional[str] = None
    youtube: Optional[str] = None
    linkedin: Optional[str] = None
    telegram: Optional[str] = None
    twitter: Optional[str] = None
    facebook: Optional[str] = None
    website: Optional[str] = None


class UserBase(BaseModel):
    """Базовая схема пользователя"""
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    nickname: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    bio: Optional[str] = None
    social_links: Optional[SocialLinks] = None


class UserCreate(UserBase):
    """Создание пользователя"""
    iin: Optional[str] = None
    password: str = Field(..., min_length=8)
    role: UserRole = UserRole.STUDENT


class UserUpdate(BaseModel):
    """Обновление пользователя"""
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    nickname: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    bio: Optional[str] = None
    social_links: Optional[SocialLinks] = None
    birth_date: Optional[date] = None


class UserResponse(BaseModel):
    """Ответ с данными пользователя"""
    id: int
    iin: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    nickname: Optional[str] = None
    birth_date: Optional[date] = None
    avatar_url: Optional[str] = None
    banner_url: Optional[str] = None
    role: UserRole
    verification_status: VerificationStatus
    is_verified: bool = False
    social_links: Optional[Dict[str, Any]] = None
    bio: Optional[str] = None
    is_active: bool
    is_online: bool
    last_seen: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True
    
    @validator('is_verified', pre=True, always=True)
    def compute_is_verified(cls, v, values):
        vs = values.get('verification_status')
        if vs and hasattr(vs, 'value'):
            return vs.value == 'verified'
        return vs == 'verified' if isinstance(vs, str) else bool(v)
    
    @property
    def full_name(self) -> str:
        parts = [self.last_name, self.first_name]
        if self.middle_name:
            parts.append(self.middle_name)
        return " ".join(parts)


class UserListResponse(BaseModel):
    """Список пользователей"""
    items: List[UserResponse]
    total: int
    page: int
    size: int
    pages: int


class AvatarUploadResponse(BaseModel):
    """Ответ загрузки аватара"""
    avatar_url: str
    message: str


class DocumentUploadRequest(BaseModel):
    """Запрос загрузки документа для верификации"""
    document_type: DocumentType


class DocumentResponse(BaseModel):
    """Ответ с данными документа"""
    id: int
    document_type: DocumentType
    document_url: str
    status: VerificationStatus
    reviewer_comment: Optional[str] = None
    created_at: datetime
    reviewed_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class NotificationResponse(BaseModel):
    """Ответ с уведомлением"""
    id: int
    title: str
    message: str
    notification_type: str
    related_url: Optional[str] = None
    is_read: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


class NotificationListResponse(BaseModel):
    """Список уведомлений"""
    items: List[NotificationResponse]
    total: int
    unread_count: int
