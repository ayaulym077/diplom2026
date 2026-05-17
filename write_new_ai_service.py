"""Write new ai_service.py using Gemini's OpenAI-compatible REST API (httpx only, no SDK)"""
from pathlib import Path

content = '''"""
Сервис для работы с AI API.
Используем Gemini через OpenAI-совместимый REST API (httpx, без SDK).
Это исключает конфликты event loop с uvicorn.
"""
import httpx
import json
import re
from typing import List, Dict, Optional, AsyncGenerator
from dataclasses import dataclass
from enum import Enum
from loguru import logger

from config.settings import settings


class AIProvider(Enum):
    """Провайдеры AI"""
    GEMINI = "gemini"
    OPENROUTER = "openrouter"
    GROQ = "groq"


@dataclass
class AIMessage:
    """Сообщение для AI"""
    role: str  # "system", "user", "assistant"
    content: str
    images: Optional[List[str]] = None


@dataclass
class AIResponse:
    """Ответ от AI"""
    content: str
    model: str
    tokens_used: int
    provider: AIProvider
    finish_reason: str = "stop"
    error: Optional[str] = None


class AIService:
    """Сервис для работы с AI API через httpx (REST)"""

    def __init__(self):
        self.active_provider = AIProvider(settings.ACTIVE_AI_PROVIDER)
        self._client: Optional[httpx.AsyncClient] = None

    @property
    def client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=120.0)
        return self._client

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    def _get_default_model(self, provider: AIProvider) -> str:
        if provider == AIProvider.GEMINI:
            return settings.GEMINI_MODEL
        elif provider == AIProvider.OPENROUTER:
            return settings.OPENROUTER_MODEL
        return settings.GROQ_MODEL

    def _get_endpoint(self, provider: AIProvider) -> tuple[str, dict]:
        """Returns (url, headers) for provider"""
        if provider == AIProvider.GEMINI:
            return (
                "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                {
                    "Authorization": f"Bearer {settings.GEMINI_API_KEY}",
                    "Content-Type": "application/json",
                }
            )
        elif provider == AIProvider.OPENROUTER:
            keys = [k for k in [
                settings.OPENROUTER_API_KEY_1,
                settings.OPENROUTER_API_KEY_2,
                settings.OPENROUTER_API_KEY_3,
                settings.OPENROUTER_API_KEY_4,
            ] if k]
            key = keys[0] if keys else ""
            return (
                f"{settings.OPENROUTER_BASE_URL}/chat/completions",
                {
                    "Authorization": f"Bearer {key}",
                    "HTTP-Referer": "https://eduai.platform",
                    "X-Title": "EduAI Platform",
                    "Content-Type": "application/json",
                }
            )
        else:  # GROQ
            return (
                f"{settings.GROQ_BASE_URL}/chat/completions",
                {
                    "Authorization": f"Bearer {settings.GROQ_API_KEY}",
                    "Content-Type": "application/json",
                }
            )

    def _prepare_messages(self, messages: List[AIMessage]) -> List[Dict]:
        prepared = []
        for msg in messages:
            if msg.images:
                content_parts = [{"type": "text", "text": msg.content}]
                for img in msg.images:
                    content_parts.append({
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{img}"}
                    })
                prepared.append({"role": msg.role, "content": content_parts})
            else:
                prepared.append({"role": msg.role, "content": msg.content})
        return prepared

    @staticmethod
    def _clean_thinking_tags(content: str) -> str:
        cleaned = re.sub(r\'<think>.*?</think>\', \'\', content, flags=re.DOTALL)
        return cleaned.strip()

    async def generate(
        self,
        messages: List[AIMessage],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 4096,
        provider: Optional[AIProvider] = None,
        stream: bool = False
    ) -> "AIResponse":
        provider = provider or self.active_provider
        model = model or self._get_default_model(provider)

        url, headers = self._get_endpoint(provider)

        payload = {
            "model": model,
            "messages": self._prepare_messages(messages),
            "temperature": temperature,
            "max_tokens": max_tokens,
        }

        try:
            response = await self.client.post(url, headers=headers, json=payload)

            if response.status_code == 429:
                logger.warning(f"Rate limit for {provider.value}, trying Groq fallback")
                if provider != AIProvider.GROQ:
                    return await self.generate(messages, None, temperature, max_tokens, AIProvider.GROQ)
                return AIResponse(content="", model=model, tokens_used=0, provider=provider,
                                  error="Rate limit exceeded")

            if not response.is_success:
                error_text = response.text[:300]
                logger.error(f"{provider.value} error {response.status_code}: {error_text}")
                # Fallback to Groq on error (only if not already Groq)
                if provider != AIProvider.GROQ:
                    logger.warning(f"Falling back to Groq")
                    return await self.generate(messages, None, temperature, max_tokens, AIProvider.GROQ)
                return AIResponse(content="", model=model, tokens_used=0, provider=provider,
                                  error=f"HTTP {response.status_code}: {error_text}")

            data = response.json()
            choice = data.get("choices", [{}])[0]
            content = choice.get("message", {}).get("content", "") or ""
            content = self._clean_thinking_tags(content)
            finish_reason = choice.get("finish_reason", "stop")
            usage = data.get("usage", {})
            tokens_used = usage.get("total_tokens", 0)

            return AIResponse(
                content=content,
                model=model,
                tokens_used=tokens_used,
                provider=provider,
                finish_reason=finish_reason,
            )

        except httpx.TimeoutException:
            logger.error(f"Timeout calling {provider.value}")
            if provider != AIProvider.GROQ:
                return await self.generate(messages, None, temperature, max_tokens, AIProvider.GROQ)
            return AIResponse(content="", model=model, tokens_used=0, provider=provider, error="Timeout")

        except Exception as e:
            logger.error(f"Error calling {provider.value}: {e}")
            if provider != AIProvider.GROQ:
                return await self.generate(messages, None, temperature, max_tokens, AIProvider.GROQ)
            return AIResponse(content="", model=model, tokens_used=0, provider=provider, error=str(e))

    async def generate_stream(
        self,
        messages: List[AIMessage],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 4096,
        provider: Optional[AIProvider] = None
    ) -> AsyncGenerator[str, None]:
        provider = provider or self.active_provider
        model = model or self._get_default_model(provider)
        url, headers = self._get_endpoint(provider)

        payload = {
            "model": model,
            "messages": self._prepare_messages(messages),
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
        }

        try:
            async with self.client.stream("POST", url, headers=headers, json=payload) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        data_str = line[6:]
                        if data_str.strip() == "[DONE]":
                            break
                        try:
                            data = json.loads(data_str)
                            delta = data.get("choices", [{}])[0].get("delta", {})
                            chunk = delta.get("content", "")
                            if chunk:
                                yield chunk
                        except json.JSONDecodeError:
                            continue
        except Exception as e:
            logger.error(f"Stream error {provider.value}: {e}")
            yield f"\\n[Ошибка: {str(e)}]"


class AIAnalysisService:
    """Сервис для AI анализа успеваемости и создания индивидуальных планов"""

    def __init__(self, ai_service: AIService):
        self.ai = ai_service

    async def analyze_student_performance(
        self,
        grades: List[Dict],
        attendance_data: Dict,
        student_info: Dict
    ) -> Dict:
        system_prompt = """Ты - AI консультант по образованию. Проанализируй успеваемость студента и дай детальные рекомендации.
Отвечай на русском языке. Будь конструктивным и мотивирующим."""

        user_prompt = f"""Проанализируй успеваемость студента:
Имя: {student_info.get(\'name\', \'Студент\')}
Группа: {student_info.get(\'group\', \'Не указана\')}
GPA: {student_info.get(\'gpa\', \'Не рассчитан\')}
Оценки: {json.dumps(grades, ensure_ascii=False)}
Посещаемость: {json.dumps(attendance_data, ensure_ascii=False)}

Ответ в JSON:
{{
    "overall_rating": "отлично|хорошо|удовлетворительно|требует внимания",
    "gpa_trend": "растет|стабильно|падает",
    "strengths": ["сильная сторона 1", "сильная сторона 2"],
    "weaknesses": ["область для улучшения 1"],
    "subject_analysis": [{{"subject": "название", "status": "отлично|хорошо|требует внимания", "recommendation": "рекомендация"}}],
    "attendance_impact": "описание",
    "recommendations": ["рекомендация 1", "рекомендация 2"],
    "motivational_message": "мотивирующее сообщение"
}}"""

        messages = [
            AIMessage(role="system", content=system_prompt),
            AIMessage(role="user", content=user_prompt)
        ]
        response = await self.ai.generate(messages, temperature=0.3)
        if response.error:
            return {"error": response.error}
        try:
            content = response.content.strip()
            for prefix in ["```json", "```"]:
                if content.startswith(prefix):
                    content = content[len(prefix):]
            if content.endswith("```"):
                content = content[:-3]
            return json.loads(content.strip())
        except json.JSONDecodeError:
            return {"raw_analysis": response.content, "error": "Could not parse structured response"}

    async def generate_individual_plan(
        self,
        student_info: Dict,
        analysis: Dict,
        target_goals: List[str],
        available_courses: List[Dict]
    ) -> Dict:
        system_prompt = """Ты - AI консультант по образованию. Создай детальный индивидуальный план обучения. Отвечай на русском языке."""

        courses_info = "\\n".join([
            f"- {c.get(\'title\', \'Курс\')} ({c.get(\'platform\', \'unknown\')})"
            for c in available_courses[:10]
        ])

        user_prompt = f"""Создай план обучения:
Специальность: {student_info.get(\'specialization\', \'Не указана\')}
GPA: {student_info.get(\'gpa\', \'Не указан\')}
Цели: {\', \'.join(target_goals) if target_goals else \'Улучшить успеваемость\'}
Анализ: {json.dumps(analysis, ensure_ascii=False)}
Доступные курсы: {courses_info}

Ответ в JSON:
{{
    "plan_title": "Название",
    "plan_description": "Описание",
    "duration_weeks": 12,
    "weekly_hours": 10,
    "steps": [{{"order": 1, "title": "Шаг 1", "description": "Описание", "action_type": "study", "duration_minutes": 60, "resources": [], "success_criteria": "Критерий", "deadline_day": 7}}],
    "milestones": [{{"week": 4, "title": "Контрольная точка", "expected_outcome": "Результат"}}],
    "success_metrics": ["Метрика 1"],
    "tips": ["Совет 1"]
}}"""

        messages = [
            AIMessage(role="system", content=system_prompt),
            AIMessage(role="user", content=user_prompt)
        ]
        response = await self.ai.generate(messages, temperature=0.4, max_tokens=6000)
        if response.error:
            return {"error": response.error}
        try:
            content = response.content.strip()
            for prefix in ["```json", "```"]:
                if content.startswith(prefix):
                    content = content[len(prefix):]
            if content.endswith("```"):
                content = content[:-3]
            return json.loads(content.strip())
        except json.JSONDecodeError:
            return {"raw_plan": response.content, "error": "Could not parse structured response"}

    async def analyze_group_performance(self, group_info: Dict, students_data: List[Dict]) -> Dict:
        system_prompt = """Ты - AI консультант для кураторов. Проанализируй успеваемость группы. Отвечай на русском языке."""
        user_prompt = f"""Проанализируй группу:
{json.dumps(group_info, ensure_ascii=False)}
Студенты: {json.dumps(students_data, ensure_ascii=False)}

Ответ в JSON:
{{
    "group_statistics": {{"average_gpa": 0.0, "attendance_rate": 0, "students_excellent": 0, "students_good": 0, "students_satisfactory": 0, "students_at_risk": 0}},
    "students_needing_help": [{{"name": "Имя", "issues": ["проблема"], "urgency": "high|medium|low"}}],
    "top_performers": [{{"name": "Имя", "achievements": ["достижение"]}}],
    "difficult_subjects": [{{"subject": "Предмет", "average_score": 0, "issue": "описание"}}],
    "recommendations_for_curator": ["рекомендация"],
    "summary": "Краткое резюме"
}}"""

        messages = [
            AIMessage(role="system", content=system_prompt),
            AIMessage(role="user", content=user_prompt)
        ]
        response = await self.ai.generate(messages, temperature=0.3)
        if response.error:
            return {"error": response.error}
        try:
            content = response.content.strip()
            for prefix in ["```json", "```"]:
                if content.startswith(prefix):
                    content = content[len(prefix):]
            if content.endswith("```"):
                content = content[:-3]
            return json.loads(content.strip())
        except json.JSONDecodeError:
            return {"raw_analysis": response.content, "error": "Could not parse structured response"}


# Глобальный экземпляр сервиса
ai_service = AIService()
ai_analysis_service = AIAnalysisService(ai_service)
'''

path = Path(r"c:\Users\shadow\Desktop\MKTU\python\ayadiplom\backend\services\ai_service.py")
path.write_text(content, encoding="utf-8")
print("ai_service.py written successfully")
print(f"Size: {len(content)} chars")
