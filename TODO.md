# TODO: Тематический AI-анализ и индивидуальный план

## Фаза 1: Критические исправления (черный экран + падение сервера)
- [ ] Исправить синтаксическую ошибку Python в `backend/routes/other_routes.py` (дублирующийся код в конце)
- [ ] Исправить TypeScript-интерфейсы в `frontend/src/pages/ai/AIAnalysisPage.tsx`
- [ ] Добавить обработку ошибок в `AIAnalysisPage.tsx` (не возвращать null)

## Фаза 2: Тематические оценки (backend)
- [ ] Добавить `topic_id` в `GradeCreateBody` в `other_routes.py`
- [ ] Включать `topic_id`, `topic_name` в ответ API `/grades`
- [ ] Обновить `teacher_add_grade` для приема `topic_id`
- [ ] Обновить `users/me/dashboard` для включения topic в оценки

## Фаза 3: Тематический AI-анализ
- [ ] Обновить `backend/routes/ai.py` — группировать оценки по topic_id
- [ ] Обновить промпт в `backend/services/ai_service.py` для topic_analysis
- [ ] Обновить fallback-анализ для отображения тем

## Фаза 4: Тематический индивидуальный план
- [ ] Обновить `generate_individual_plan` для focus на слабые темы
- [ ] Обновить `IndividualPlanPage.tsx` для отображения тем
- [ ] Добавить "Топ-3 слабые темы" в анализ

## Фаза 5: UI для преподавателя
- [ ] Обновить `TeacherGradesPage.tsx` — выбор темы при создании оценки
- [ ] Добавить API для получения тем по предмету
