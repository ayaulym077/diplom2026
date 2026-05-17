"""
Модели для специализированных AI инструментов по профессиям.
Включает: SpecializationAITool, ToolUsageHistory
"""
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    String, Integer, Boolean, DateTime, Text, ForeignKey, 
    Enum as SQLEnum, JSON
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database.connection import Base
import enum


class ToolCategory(enum.Enum):
    """Категория AI инструмента"""
    CODE_ASSISTANT = "code_assistant"       # Помощник с кодом (IT)
    CODE_REVIEWER = "code_reviewer"         # Ревью кода
    MEDICAL_IMAGING = "medical_imaging"     # Анализ мед. изображений
    MEDICAL_DIAGNOSIS = "medical_diagnosis" # Помощь в диагностике
    BUDGET_ANALYSIS = "budget_analysis"     # Анализ бюджета (Экономика)
    FINANCIAL_FORECAST = "financial_forecast" # Финансовое прогнозирование
    LEGAL_ASSISTANT = "legal_assistant"     # Юридический ассистент
    TRANSLATION = "translation"             # Перевод
    WRITING_ASSISTANT = "writing_assistant" # Помощник по написанию
    RESEARCH_ASSISTANT = "research_assistant" # Помощник в исследованиях
    DATA_ANALYSIS = "data_analysis"         # Анализ данных
    MATH_SOLVER = "math_solver"             # Решение математических задач
    CHEMISTRY = "chemistry"                 # Химия
    PHYSICS = "physics"                     # Физика
    GENERAL_CHAT = "general_chat"           # Общий чат


class SpecializationAITool(Base):
    """AI инструмент для конкретной специальности"""
    __tablename__ = "specialization_ai_tools"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    specialization_id: Mapped[int] = mapped_column(Integer, ForeignKey("specializations.id", ondelete="CASCADE"), nullable=False)
    
    # Название инструмента
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    
    # Описание
    description: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Категория
    category: Mapped[ToolCategory] = mapped_column(SQLEnum(ToolCategory), nullable=False)
    
    # Иконка
    icon: Mapped[str] = mapped_column(String(50), default="🤖")
    
    # Системный промпт для AI
    system_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Поддержка загрузки файлов
    supports_file_upload: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Поддержка изображений
    supports_images: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Поддерживаемые типы файлов
    supported_file_types: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    # Например: ["image/png", "image/jpeg", "text/python", "application/pdf"]
    
    # Примеры использования
    examples: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    # Формат: [{"title": "...", "prompt": "..."}, ...]
    
    # Предпочтительная модель AI
    preferred_model: Mapped[str] = mapped_column(String(100), default="gpt-4-turbo")
    
    # Параметры (temperature, max_tokens и т.д.)
    parameters: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    
    # Порядок отображения
    display_order: Mapped[int] = mapped_column(Integer, default=0)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    specialization: Mapped["Specialization"] = relationship("Specialization", back_populates="ai_tools")
    usage_history: Mapped[List["ToolUsageHistory"]] = relationship("ToolUsageHistory", back_populates="tool", cascade="all, delete-orphan")


class ToolUsageHistory(Base):
    """История использования AI инструментов"""
    __tablename__ = "tool_usage_history"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tool_id: Mapped[int] = mapped_column(Integer, ForeignKey("specialization_ai_tools.id", ondelete="CASCADE"), nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # Запрос пользователя
    user_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Ответ AI
    ai_response: Mapped[str] = mapped_column(Text, nullable=False)
    
    # Загруженные файлы
    uploaded_files: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    
    # Токены
    tokens_used: Mapped[int] = mapped_column(Integer, default=0)
    
    # Время обработки (мс)
    processing_time_ms: Mapped[int] = mapped_column(Integer, default=0)
    
    # Оценка пользователя
    user_rating: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)  # 1-5
    
    # Фидбек
    user_feedback: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    
    # Связи
    tool: Mapped["SpecializationAITool"] = relationship("SpecializationAITool", back_populates="usage_history")


# Предустановленные AI инструменты для разных специальностей
DEFAULT_IT_TOOLS = [
    {
        "name": "Код Ассистент",
        "description": "Помощник для написания, отладки и оптимизации кода на различных языках программирования",
        "category": ToolCategory.CODE_ASSISTANT,
        "icon": "💻",
        "system_prompt": """Ты - опытный программист и ментор. Помогай пользователю с написанием кода, отладкой и оптимизацией. 
Всегда объясняй свой код и предлагай лучшие практики. Поддерживаемые языки: Python, JavaScript, TypeScript, Java, C++, C#, Go, Rust и другие.
При написании кода используй понятные комментарии и следуй стандартам кодирования.""",
        "supports_file_upload": True,
        "supports_images": False,
        "supported_file_types": ["text/plain", "text/python", "text/javascript", "application/json"]
    },
    {
        "name": "Ревью Кода",
        "description": "Анализ кода на ошибки, уязвимости и предложения по улучшению",
        "category": ToolCategory.CODE_REVIEWER,
        "icon": "🔍",
        "system_prompt": """Ты - Senior Developer, проводящий код ревью. Анализируй код на:
1. Потенциальные баги и ошибки
2. Уязвимости безопасности  
3. Производительность
4. Читаемость и поддерживаемость
5. Соответствие best practices
Давай конструктивную обратную связь с конкретными предложениями по улучшению.""",
        "supports_file_upload": True,
        "supports_images": False
    },
    {
        "name": "Анализ Данных",
        "description": "Помощь с анализом данных, SQL запросами и визуализацией",
        "category": ToolCategory.DATA_ANALYSIS,
        "icon": "📊",
        "system_prompt": """Ты - Data Analyst/Data Scientist. Помогай с:
- Написанием SQL запросов
- Анализом данных с Python (pandas, numpy)
- Визуализацией (matplotlib, seaborn, plotly)
- Статистическим анализом
- Machine Learning задачами
Объясняй методологию и интерпретируй результаты.""",
        "supports_file_upload": True,
        "supports_images": True
    }
]

DEFAULT_MEDICAL_TOOLS = [
    {
        "name": "Анализ Мед. Изображений",
        "description": "Помощь в анализе медицинских изображений (рентген, КТ, МРТ)",
        "category": ToolCategory.MEDICAL_IMAGING,
        "icon": "🔬",
        "system_prompt": """Ты - ассистент радиолога. Помогай анализировать медицинские изображения и описывать находки.
ВАЖНО: Ты предоставляешь только образовательную информацию. Финальный диагноз должен ставить квалифицированный врач.
При анализе изображений:
1. Опиши видимые структуры
2. Отметь любые отклонения от нормы
3. Предложи дифференциальный диагноз
4. Рекомендуй дополнительные исследования при необходимости""",
        "supports_file_upload": True,
        "supports_images": True,
        "supported_file_types": ["image/jpeg", "image/png", "image/dicom"]
    },
    {
        "name": "Медицинский Консультант",
        "description": "Помощь с изучением медицинских тем, дифференциальной диагностикой",
        "category": ToolCategory.MEDICAL_DIAGNOSIS,
        "icon": "⚕️",
        "system_prompt": """Ты - медицинский консультант для студентов-медиков. Помогай с:
1. Изучением анатомии, физиологии, патологии
2. Разбором клинических случаев
3. Дифференциальной диагностикой
4. Фармакологией и схемами лечения
ВАЖНО: Вся информация носит образовательный характер. Не давай медицинские рекомендации реальным пациентам.""",
        "supports_file_upload": True,
        "supports_images": True
    }
]

DEFAULT_ECONOMICS_TOOLS = [
    {
        "name": "Анализ Бюджета",
        "description": "Помощь с анализом бюджета, финансовым планированием",
        "category": ToolCategory.BUDGET_ANALYSIS,
        "icon": "💰",
        "system_prompt": """Ты - финансовый аналитик. Помогай с:
1. Анализом доходов и расходов
2. Составлением бюджета
3. Финансовым планированием
4. Анализом инвестиций
5. Оценкой финансовых рисков
Используй четкие расчеты и объясняй методологию.""",
        "supports_file_upload": True,
        "supports_images": False,
        "supported_file_types": ["text/csv", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]
    },
    {
        "name": "Финансовое Прогнозирование",
        "description": "Помощь с финансовыми моделями и прогнозами",
        "category": ToolCategory.FINANCIAL_FORECAST,
        "icon": "📈",
        "system_prompt": """Ты - эксперт по финансовому моделированию. Помогай с:
1. Построением финансовых моделей
2. Прогнозированием доходов и расходов
3. Оценкой стоимости компаний (DCF, сравнительный анализ)
4. Анализом чувствительности
5. Сценарным анализом
Всегда объясняй допущения и ограничения моделей.""",
        "supports_file_upload": True,
        "supports_images": False
    }
]


# Импорт для избежания циклических зависимостей
from models.education import Specialization
