"""
Конфигурация приложения.
API ключи хранятся в .env файле и могут быть изменены без модификации кода.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator
from typing import List, Optional
from functools import lru_cache
from pathlib import Path
import os

# Путь к .env файлу
ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    """Настройки приложения с поддержкой переменных окружения"""
    
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding='utf-8',
        extra='ignore'
    )
    
    # Основные настройки приложения
    APP_NAME: str = "EduAI Platform"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    SECRET_KEY: str = "your-super-secret-key-change-in-production"
    
    # База данных
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/eduai_db"
    DATABASE_ECHO: bool = False
    
    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    
    # JWT настройки
    JWT_SECRET_KEY: str = "jwt-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # CORS
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000", "http://127.0.0.1:5173"]
    
    # AI API ключи - Основной и резервные для OpenRouter
    OPENROUTER_API_KEY_1: str = ""
    OPENROUTER_API_KEY_2: str = ""  # Резервный ключ 2
    OPENROUTER_API_KEY_3: str = ""  # Резервный ключ 3
    OPENROUTER_API_KEY_4: str = ""  # Резервный ключ 4
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL: str = "meta-llama/llama-3.3-70b-instruct:free"
    
    # Groq API
    GROQ_API_KEY: str = ""
    GROQ_BASE_URL: str = "https://api.groq.com/openai/v1"
    GROQ_MODEL: str = "meta-llama/llama-4-scout-17b-16e-instruct"
    GROQ_MODEL_PRIMARY: str = "meta-llama/llama-4-scout-17b-16e-instruct"
    
    # Google Gemini API
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    # Separate keys for Next Level EduAI features. Keep empty in code and set via .env.
    NEXTLEVEL_GROQ_API_KEY: str = ""
    NEXTLEVEL_GROQ_BASE_URL: str = "https://api.groq.com/openai/v1"
    NEXTLEVEL_GROQ_MODEL: str = "llama-3.3-70b-versatile"
    NEXTLEVEL_GEMINI_API_KEY: str = ""
    NEXTLEVEL_GEMINI_MODEL: str = "gemini-2.5-flash"

    # Ollama (local)
    OLLAMA_BASE_URL: str = "http://localhost:11434/v1"
    OLLAMA_MODEL: str = "llama3:latest"

    # Активный провайдер AI ("gemini", "openrouter", "groq" или "ollama")
    ACTIVE_AI_PROVIDER: str = "groq"
    
    # Активный индекс ключа OpenRouter (1-4)
    ACTIVE_OPENROUTER_KEY_INDEX: int = 1
    
    # Файловое хранилище
    UPLOAD_DIR: str = "uploads"
    MAX_FILE_SIZE: int = 10 * 1024 * 1024  # 10 MB
    ALLOWED_IMAGE_TYPES: List[str] = ["image/jpeg", "image/png", "image/webp"]
    ALLOWED_DOCUMENT_TYPES: List[str] = ["application/pdf", "image/jpeg", "image/png"]
    
    # Face Recognition
    FACE_RECOGNITION_TOLERANCE: float = 0.6
    FACE_ENCODING_MODEL: str = "large"
    
    # Email (для верификации)
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    
    # SMS (для верификации)
    SMS_API_KEY: str = ""
    SMS_SENDER: str = "EduAI"

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug_flag(cls, value):
        if isinstance(value, str) and value.strip().lower() in {"release", "prod", "production"}:
            return False
        return value
    
    def get_active_openrouter_key(self) -> str:
        """Получить активный ключ OpenRouter"""
        keys = {
            1: self.OPENROUTER_API_KEY_1,
            2: self.OPENROUTER_API_KEY_2,
            3: self.OPENROUTER_API_KEY_3,
            4: self.OPENROUTER_API_KEY_4,
        }
        return keys.get(self.ACTIVE_OPENROUTER_KEY_INDEX, self.OPENROUTER_API_KEY_1)
    
    def get_all_openrouter_keys(self) -> List[str]:
        """Получить все доступные ключи OpenRouter"""
        keys = [
            self.OPENROUTER_API_KEY_1,
            self.OPENROUTER_API_KEY_2,
            self.OPENROUTER_API_KEY_3,
            self.OPENROUTER_API_KEY_4,
        ]
        return [k for k in keys if k]  # Только непустые ключи


@lru_cache()
def get_settings() -> Settings:
    """Кэшированное получение настроек"""
    return Settings()


# Экспорт для удобства
settings = get_settings()
