"""
AI Service — Groq (primary) + OpenRouter (fallback).
Использует OpenAI-совместимый REST API через httpx.
Groq: llama-4-maverick-17b-128e-instruct, llama-3.3-70b-versatile
OpenRouter: meta-llama/llama-3.3-70b-instruct:free
"""
import httpx
import json
import re
import time as _time
from datetime import datetime, timedelta
from typing import List, Dict, Optional, AsyncGenerator, Tuple
from dataclasses import dataclass, field
from enum import Enum
from loguru import logger

from config.settings import settings


# ═══════════════════════════════════════════
# DATA CLASSES
# ═══════════════════════════════════════════

class AIProvider(Enum):
    GROQ = "groq"
    OPENROUTER = "openrouter"


class AIModel(Enum):
    LLAMA4_SCOUT = "meta-llama/llama-4-scout-17b-16e-instruct"
    LLAMA3_70B = "llama-3.3-70b-versatile"
    LLAMA3_70B_FREE = "meta-llama/llama-3.3-70b-instruct:free"


@dataclass
class AIMessage:
    role: str
    content: str
    images: Optional[List[str]] = None


@dataclass
class AIResponse:
    content: str
    model: str
    tokens_used: int
    provider: AIProvider
    finish_reason: str = "stop"
    error: Optional[str] = None
    latency_ms: int = 0


@dataclass
class ProviderHealth:
    errors: int = 0
    last_error: Optional[datetime] = None
    last_success: Optional[datetime] = None
    rate_limited_until: Optional[datetime] = None
    total_requests: int = 0
    total_tokens: int = 0


# ═══════════════════════════════════════════
# AI SERVICE
# ═══════════════════════════════════════════

class AIService:
    """
    Dual-provider AI Service.
    Primary: Groq (fast, llama-4-maverick + llama-3.3-70b)
    Fallback: OpenRouter (free tier, llama-3.3-70b)
    """

    GROQ_MODELS = [
        AIModel.LLAMA4_SCOUT.value,
        AIModel.LLAMA3_70B.value,
    ]
    OPENROUTER_MODELS = [
        AIModel.LLAMA3_70B_FREE.value,
    ]

    def __init__(self):
        self._client: Optional[httpx.AsyncClient] = None
        self._health: Dict[AIProvider, ProviderHealth] = {
            AIProvider.GROQ: ProviderHealth(),
            AIProvider.OPENROUTER: ProviderHealth(),
        }

    @property
    def client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                timeout=httpx.Timeout(connect=10, read=120, write=10, pool=10),
                limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
            )
        return self._client

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    def _get_endpoint(self, provider: AIProvider) -> Tuple[str, dict]:
        if provider == AIProvider.GROQ:
            return (
                f"{settings.GROQ_BASE_URL}/chat/completions",
                {
                    "Authorization": f"Bearer {settings.GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
            )
        else:
            return (
                f"{settings.OPENROUTER_BASE_URL}/chat/completions",
                {
                    "Authorization": f"Bearer {settings.OPENROUTER_API_KEY_1}",
                    "HTTP-Referer": "https://eduai.platform",
                    "X-Title": "EduAI Platform",
                    "Content-Type": "application/json",
                },
            )

    def _default_model(self, provider: AIProvider) -> str:
        if provider == AIProvider.GROQ:
            return settings.GROQ_MODEL
        return settings.OPENROUTER_MODEL

    @staticmethod
    def _prepare_messages(messages: List[AIMessage]) -> List[Dict]:
        prepared = []
        for msg in messages:
            if msg.images:
                content_parts = [{"type": "text", "text": msg.content}]
                for img in msg.images:
                    content_parts.append({
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{img}"},
                    })
                prepared.append({"role": msg.role, "content": content_parts})
            else:
                prepared.append({"role": msg.role, "content": msg.content})
        return prepared

    @staticmethod
    def _clean_thinking_tags(content: str) -> str:
        return re.sub(r"<think>.*?</think>", "", content, flags=re.DOTALL).strip()

    # ─── Health tracking ───────────────────

    def _is_provider_available(self, provider: AIProvider) -> bool:
        h = self._health[provider]
        if h.rate_limited_until and datetime.utcnow() < h.rate_limited_until:
            return False
        if h.errors >= 5 and h.last_error:
            if datetime.utcnow() - h.last_error < timedelta(minutes=2):
                return False
        return True

    def _record_success(self, provider: AIProvider, tokens: int):
        h = self._health[provider]
        h.errors = 0
        h.last_success = datetime.utcnow()
        h.rate_limited_until = None
        h.total_requests += 1
        h.total_tokens += tokens

    def _record_error(self, provider: AIProvider, status_code: int = 0):
        h = self._health[provider]
        h.errors += 1
        h.last_error = datetime.utcnow()
        if status_code == 429:
            h.rate_limited_until = datetime.utcnow() + timedelta(minutes=1)

    # ─── Fallback chain ────────────────────

    def _build_call_chain(
        self, model: Optional[str], provider: Optional[AIProvider]
    ) -> List[Tuple[AIProvider, str]]:
        chain: List[Tuple[AIProvider, str]] = []
        if provider and model:
            chain.append((provider, model))
        for m in self.GROQ_MODELS:
            pair = (AIProvider.GROQ, m)
            if pair not in chain:
                chain.append(pair)
        for m in self.OPENROUTER_MODELS:
            pair = (AIProvider.OPENROUTER, m)
            if pair not in chain:
                chain.append(pair)
        return chain

    # ─── Core generate ─────────────────────

    async def generate(
        self,
        messages: List[AIMessage],
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 4096,
        provider: Optional[AIProvider] = None,
        stream: bool = False,
    ) -> "AIResponse":
        chain = self._build_call_chain(model, provider)
        last_error = "All providers failed"

        for prov, mdl in chain:
            if not self._is_provider_available(prov):
                logger.debug(f"Skipping {prov.value}/{mdl} — unavailable")
                continue
            result = await self._try_generate(messages, mdl, temperature, max_tokens, prov)
            if result.error is None:
                return result
            last_error = result.error

        return AIResponse(
            content="Извините, AI сервис временно недоступен. Попробуйте позже.",
            model=model or "unknown",
            tokens_used=0,
            provider=provider or AIProvider.GROQ,
            error=last_error,
        )

    async def _try_generate(
        self, messages: List[AIMessage], model: str,
        temperature: float, max_tokens: int, provider: AIProvider,
    ) -> AIResponse:
        url, headers = self._get_endpoint(provider)
        start = _time.monotonic()

        payload: Dict = {
            "model": model,
            "messages": self._prepare_messages(messages),
            "temperature": temperature,
            "top_p": 1,
            "stream": False,
            "stop": None,
        }
        if provider == AIProvider.GROQ:
            payload["max_completion_tokens"] = max_tokens
        else:
            payload["max_tokens"] = max_tokens

        try:
            resp = await self.client.post(url, headers=headers, json=payload)
            latency = int((_time.monotonic() - start) * 1000)

            if resp.status_code == 429:
                self._record_error(provider, 429)
                logger.warning(f"Rate-limited: {provider.value}/{model}")
                return AIResponse(content="", model=model, tokens_used=0,
                                  provider=provider, error="Rate limit", latency_ms=latency)

            if not resp.is_success:
                err_text = resp.text[:400]
                self._record_error(provider, resp.status_code)
                logger.error(f"{provider.value}/{model} HTTP {resp.status_code}: {err_text}")
                return AIResponse(content="", model=model, tokens_used=0,
                                  provider=provider, error=f"HTTP {resp.status_code}", latency_ms=latency)

            data = resp.json()
            choice = data.get("choices", [{}])[0]
            content = choice.get("message", {}).get("content", "") or ""
            content = self._clean_thinking_tags(content)
            finish = choice.get("finish_reason", "stop")
            usage = data.get("usage", {})
            tokens = usage.get("total_tokens", 0)

            self._record_success(provider, tokens)
            return AIResponse(
                content=content, model=model, tokens_used=tokens,
                provider=provider, finish_reason=finish, latency_ms=latency,
            )

        except httpx.TimeoutException:
            latency = int((_time.monotonic() - start) * 1000)
            self._record_error(provider)
            logger.error(f"Timeout: {provider.value}/{model}")
            return AIResponse(content="", model=model, tokens_used=0,
                              provider=provider, error="Timeout", latency_ms=latency)
        except Exception as e:
            latency = int((_time.monotonic() - start) * 1000)
            self._record_error(provider)
            logger.error(f"Error: {provider.value}/{model}: {e}")
            return AIResponse(content="", model=model, tokens_used=0,
                              provider=provider, error=str(e), latency_ms=latency)

    # ─── Streaming ─────────────────────────

    async def generate_stream(
        self, messages: List[AIMessage], model: Optional[str] = None,
        temperature: float = 0.7, max_tokens: int = 4096,
        provider: Optional[AIProvider] = None,
    ) -> AsyncGenerator[str, None]:
        prov = provider or AIProvider.GROQ
        mdl = model or self._default_model(prov)
        if not self._is_provider_available(prov):
            prov = AIProvider.OPENROUTER
            mdl = self._default_model(prov)

        url, headers = self._get_endpoint(prov)
        payload: Dict = {
            "model": mdl,
            "messages": self._prepare_messages(messages),
            "temperature": temperature,
            "stream": True, "top_p": 1, "stop": None,
        }
        if prov == AIProvider.GROQ:
            payload["max_completion_tokens"] = max_tokens
        else:
            payload["max_tokens"] = max_tokens

        try:
            async with self.client.stream("POST", url, headers=headers, json=payload) as resp:
                if not resp.is_success:
                    yield f"\n[Ошибка: HTTP {resp.status_code}]"
                    return
                async for line in resp.aiter_lines():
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
            logger.error(f"Stream error {prov.value}: {e}")
            yield f"\n[Ошибка: {str(e)}]"

    # ─── Health info (admin dashboard) ─────

    def get_health_info(self) -> Dict:
        info = {}
        for prov, h in self._health.items():
            info[prov.value] = {
                "available": self._is_provider_available(prov),
                "total_requests": h.total_requests,
                "total_tokens": h.total_tokens,
                "errors": h.errors,
                "last_success": h.last_success.isoformat() if h.last_success else None,
                "last_error": h.last_error.isoformat() if h.last_error else None,
                "rate_limited": bool(h.rate_limited_until and datetime.utcnow() < h.rate_limited_until),
            }
        return info

    async def test_provider(self, provider: AIProvider) -> Dict:
        test_msg = [AIMessage(role="user", content="Say 'OK' in one word.")]
        mdl = self._default_model(provider)
        result = await self._try_generate(test_msg, mdl, 0.1, 10, provider)
        return {
            "provider": provider.value,
            "model": mdl,
            "success": result.error is None,
            "response": result.content[:100] if result.content else None,
            "latency_ms": result.latency_ms,
            "error": result.error,
        }


# ═══════════════════════════════════════════
# AI ANALYSIS SERVICE
# ═══════════════════════════════════════════

class AIAnalysisService:
    def __init__(self, ai_service: AIService):
        self.ai = ai_service

    @staticmethod
    def _parse_json_response(text: str) -> dict:
        content = text.strip()
        for prefix in ["```json", "```"]:
            if content.startswith(prefix):
                content = content[len(prefix):]
        if content.endswith("```"):
            content = content[:-3]
        return json.loads(content.strip())

    async def analyze_student_performance(
        self, grades: List[Dict], attendance_data: Dict, student_info: Dict,
    ) -> Dict:
        system_prompt = """Ты - AI консультант по образованию в университете. Твоя цель - проанализировать РЕАЛЬНУЮ успеваемость студента и дать детальные рекомендации для ее улучшения.
СТРОГИЕ ПРАВИЛА:
1. Опирайся ТОЛЬКО на предоставленные оценки, предметы и темы. НЕ придумывай новые предметы, темы или проблемы, которых нет в данных.
2. Твои рекомендации должны быть практическими, направленными на улучшение GPA и освоение конкретных слабых тем, которые есть в данных.
3. Верни ТОЛЬКО валидный JSON без дополнительного текста. Никаких введений или заключений."""

        user_prompt = f"""Проанализируй реальную успеваемость студента:
Имя: {student_info.get('name', 'Студент')}
Группа: {student_info.get('group', 'Не указана')}
Текущий GPA: {student_info.get('gpa', 'Не рассчитан')}
Оценки (с темами и предметами): {json.dumps(grades, ensure_ascii=False)}
Посещаемость: {json.dumps(attendance_data, ensure_ascii=False)}

На основе ЭТИХ данных, сформируй ответ в JSON:
{{
    "overall_rating": "отлично|хорошо|удовлетворительно|требует внимания",
    "gpa_trend": "растет|стабильно|падает",
    "strengths": ["сильная сторона 1 (на основе реальных высоких оценок/посещаемости)", "сильная сторона 2"],
    "weaknesses": ["слабая сторона 1 (на основе реальных низких оценок)", "слабая сторона 2"],
    "subject_analysis": [{{"subject": "название реального предмета", "status": "отлично|хорошо|требует внимания", "recommendation": "как улучшить оценку по этому предмету"}}],
    "attendance_impact": "как текущая посещаемость влияет на учебу",
    "recommendations": ["конкретная рекомендация 1 по слабым темам", "рекомендация 2"],
    "motivational_message": "мотивирующее сообщение"
}}"""

        messages = [AIMessage(role="system", content=system_prompt), AIMessage(role="user", content=user_prompt)]
        response = await self.ai.generate(messages, temperature=0.3)
        if response.error:
            return {"error": response.error}
        try:
            return self._parse_json_response(response.content)
        except json.JSONDecodeError:
            return {"raw_analysis": response.content, "error": "Could not parse structured response"}

    async def generate_individual_plan(
        self, student_info: Dict, analysis: Dict,
        target_goals: List[str], available_courses: List[Dict],
    ) -> Dict:
        system_prompt = """Ты - AI консультант по образованию. Создай индивидуальный маршрут восстановления успеваемости.
Отвечай СТРОГО на русском языке. Верни ТОЛЬКО JSON без дополнительного текста.

Правила:
1. Опирайся на реальные слабые темы, оценки и topic_plan_context из анализа, если он передан.
2. Не делай план формата "курсы + общие задания". Курсы можно использовать только как ресурсы внутри шагов.
3. Для каждой приоритетной слабой темы построй цикл: микроурок -> практика -> мини-тест -> повтор через 3 дня -> контрольная точка.
4. В описании каждого шага объясняй, как он помогает поднять оценку по конкретной теме.
5. Используй action_type только из списка: review, practice, test, study, project."""

        courses_info = "\n".join([
            f"- {c.get('title', 'Курс')} ({c.get('platform', 'unknown')})"
            for c in available_courses[:10]
        ])

        user_prompt = f"""Создай маршрут восстановления успеваемости:
Специальность: {student_info.get('specialization', 'Не указана')}
GPA: {student_info.get('gpa', 'Не указан')}
Цели: {', '.join(target_goals) if target_goals else 'Улучшить успеваемость'}
Анализ: {json.dumps(analysis, ensure_ascii=False)}
Доступные курсы: {courses_info}

Требования:
- Если в анализе есть topic_plan_context, используй его как основу и не теряй названия слабых тем.
- В каждом title явно укажи этап и тему, например: "Микроурок по теме: Списки и кортежи".
- В description явно укажи предмет в формате: "по предмету «Название»".
- Создай не более 20 шагов.
- План должен показывать причинную связь: почему этот шаг поднимет оценку.

Ответ в JSON:
{{
    "plan_title": "Маршрут восстановления успеваемости",
    "plan_description": "Кратко: какие слабые темы закрываются и почему это поднимет оценку",
    "duration_weeks": 12,
    "weekly_hours": 10,
    "steps": [{{"order": 1, "title": "Микроурок по теме: Название темы", "description": "Описание с предметом, текущим пробелом и влиянием на оценку", "action_type": "review", "duration_minutes": 40, "resources": [], "success_criteria": "Критерий", "deadline_day": 2}}],
    "milestones": [{{"week": 4, "title": "Контрольная точка", "expected_outcome": "Результат"}}],
    "success_metrics": ["Метрика 1"],
    "tips": ["Совет 1"]
}}"""

        messages = [AIMessage(role="system", content=system_prompt), AIMessage(role="user", content=user_prompt)]
        response = await self.ai.generate(messages, temperature=0.4, max_tokens=6000)
        if response.error:
            return {"error": response.error}
        try:
            return self._parse_json_response(response.content)
        except json.JSONDecodeError:
            return {"raw_plan": response.content, "error": "Could not parse structured response"}

    async def analyze_group_performance(self, group_info: Dict, students_data: List[Dict]) -> Dict:
        system_prompt = """Ты - AI консультант для кураторов. Твоя цель - проанализировать РЕАЛЬНУЮ успеваемость группы.
СТРОГИЕ ПРАВИЛА:
1. Опирайся ТОЛЬКО на предоставленные оценки студентов. НЕ придумывай новые предметы, студентов или проблемы, которых нет в данных.
2. Верни ТОЛЬКО валидный JSON без дополнительного текста. Никаких введений или заключений."""

        user_prompt = f"""Проанализируй РЕАЛЬНЫЕ данные группы:
{json.dumps(group_info, ensure_ascii=False)}
Студенты и их оценки: {json.dumps(students_data, ensure_ascii=False)}

На основе ЭТИХ данных, сформируй ответ в JSON:
{{
    "group_statistics": {{"average_gpa": 0.0, "attendance_rate": 0, "students_excellent": 0, "students_good": 0, "students_satisfactory": 0, "students_at_risk": 0}},
    "students_needing_help": [{{"name": "Имя", "issues": ["проблема из реальных данных"], "urgency": "high|medium|low"}}],
    "top_performers": [{{"name": "Имя", "achievements": ["достижение из реальных данных"]}}],
    "difficult_subjects": [{{"subject": "Предмет", "average_score": 0, "issue": "описание"}}]
}}"""

        messages = [AIMessage(role="system", content=system_prompt), AIMessage(role="user", content=user_prompt)]
        response = await self.ai.generate(messages, temperature=0.3)
        if response.error:
            return {"error": response.error}
        try:
            return self._parse_json_response(response.content)
        except json.JSONDecodeError:
            return {"raw_analysis": response.content, "error": "Could not parse structured response"}

    async def analyze_teacher_students(self, data: Dict) -> Dict:
        system_prompt = """Ты - AI помощник преподавателя. Проанализируй РЕАЛЬНУЮ успеваемость студентов.
СТРОГИЕ ПРАВИЛА:
1. Опирайся ТОЛЬКО на предоставленную статистику. НЕ придумывай студентов или проблемы, которых нет в данных.
2. Верни ТОЛЬКО валидный JSON без дополнительного текста."""

        user_prompt = f"""Преподаватель: {data.get('teacher', '')}
Предметы: {', '.join(data.get('subjects', []))}
Всего студентов: {data.get('total_students', 0)}
Слабые студенты (из реальной БД): {json.dumps(data.get('weak_students', []), ensure_ascii=False)}
Реальная статистика по предметам: {json.dumps(data.get('subject_stats', []), ensure_ascii=False)}

На основе ЭТИХ данных, сформируй ответ в JSON:
{{
    "recommendations": ["конкретная рекомендация для преподавателя"],
    "summary": "Краткое резюме по всем студентам"
}}"""

        messages = [AIMessage(role="system", content=system_prompt), AIMessage(role="user", content=user_prompt)]
        response = await self.ai.generate(messages, temperature=0.3)
        if response.error:
            return {"recommendations": [], "summary": "Ошибка AI анализа"}
        try:
            return self._parse_json_response(response.content)
        except json.JSONDecodeError:
            return {"recommendations": [], "summary": response.content[:500]}

    async def generate_quiz_questions(
        self, subject: str, topic: str, count: int = 5, difficulty: str = "medium",
    ) -> Dict:
        system_prompt = """Ты - AI генератор тестовых вопросов. Создавай качественные вопросы с вариантами ответов.
Отвечай СТРОГО на русском. Верни ТОЛЬКО JSON."""

        user_prompt = f"""Создай {count} вопросов по предмету "{subject}", тема "{topic}".
Уровень сложности: {difficulty}

Ответ в JSON:
{{
    "questions": [
        {{
            "question": "Текст вопроса",
            "options": ["вариант 1", "вариант 2", "вариант 3", "вариант 4"],
            "correct_answer": 0,
            "explanation": "Объяснение",
            "difficulty": "{difficulty}"
        }}
    ]
}}"""

        messages = [AIMessage(role="system", content=system_prompt), AIMessage(role="user", content=user_prompt)]
        response = await self.ai.generate(messages, temperature=0.5, max_tokens=4096)
        if response.error:
            return {"error": response.error}
        try:
            return self._parse_json_response(response.content)
        except json.JSONDecodeError:
            return {"error": "Could not parse questions"}


# ═══════════════════════════════════════════
# GLOBAL INSTANCES
# ═══════════════════════════════════════════

ai_service = AIService()
ai_analysis_service = AIAnalysisService(ai_service)
