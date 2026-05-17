"""
Pydantic схемы для аутентификации.
"""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field, validator
import re


class LoginByIINRequest(BaseModel):
    """Запрос на вход по ИИН"""
    iin: str = Field(..., min_length=12, max_length=12, description="ИИН (12 цифр)")
    password: str = Field(..., min_length=1, description="Пароль")
    device_info: Optional[str] = None
    
    @validator('iin')
    def validate_iin(cls, v):
        if not v.isdigit():
            raise ValueError('ИИН должен содержать только цифры')
        return v


class LoginByEmailRequest(BaseModel):
    """Запрос на вход по email"""
    email: EmailStr
    password: str = Field(..., min_length=1)
    device_info: Optional[str] = None


class LoginByPhoneRequest(BaseModel):
    """Запрос на вход по телефону"""
    phone: str = Field(..., description="Номер телефона")
    password: str = Field(..., min_length=1)
    device_info: Optional[str] = None
    
    @validator('phone')
    def validate_phone(cls, v):
        digits = re.sub(r'\D', '', v)
        if len(digits) < 10 or len(digits) > 12:
            raise ValueError('Некорректный номер телефона')
        return digits


class LoginByFaceRequest(BaseModel):
    """Запрос на вход по Face Recognition"""
    image: str = Field(..., description="Base64 изображение лица")
    device_info: Optional[str] = None


class RegisterRequest(BaseModel):
    """Запрос на регистрацию"""
    iin: Optional[str] = Field(None, min_length=12, max_length=12)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    password: str = Field(..., min_length=8)
    first_name: str = Field(..., min_length=2, max_length=100)
    last_name: str = Field(..., min_length=2, max_length=100)
    middle_name: Optional[str] = Field(None, max_length=100)
    role: Optional[str] = Field("student", description="Роль пользователя")
    
    @validator('iin')
    def validate_iin(cls, v):
        if v and not v.isdigit():
            raise ValueError('ИИН должен содержать только цифры')
        return v


class TokenResponse(BaseModel):
    """Ответ с токенами"""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int = 1800  # 30 минут


class RefreshTokenRequest(BaseModel):
    """Запрос на обновление токенов"""
    refresh_token: str


class PasswordResetRequest(BaseModel):
    """Запрос на сброс пароля"""
    iin: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None


class PasswordResetByFaceRequest(BaseModel):
    """Запрос на сброс пароля через Face Recognition"""
    image: str = Field(..., description="Base64 изображение лица")
    new_password: str = Field(..., min_length=8)
    new_password_confirm: str = Field(..., min_length=8)
    
    @validator('new_password_confirm')
    def passwords_match(cls, v, values):
        if 'new_password' in values and v != values['new_password']:
            raise ValueError('Пароли не совпадают')
        return v


class PasswordChangeRequest(BaseModel):
    """Запрос на смену пароля"""
    current_password: str
    new_password: str = Field(..., min_length=8)
    new_password_confirm: str = Field(..., min_length=8)
    
    @validator('new_password_confirm')
    def passwords_match(cls, v, values):
        if 'new_password' in values and v != values['new_password']:
            raise ValueError('Пароли не совпадают')
        return v


class FaceRegistrationRequest(BaseModel):
    """Запрос на регистрацию лица"""
    image: str = Field(..., description="Base64 изображение лица")


class VerifyFaceRequest(BaseModel):
    """Запрос на верификацию лица"""
    image: str = Field(..., description="Base64 изображение лица")


class VerifyFaceResponse(BaseModel):
    """Ответ верификации лица"""
    verified: bool
    confidence: float
    message: str
