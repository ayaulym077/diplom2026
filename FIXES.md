# FIXES.md — Аудит и исправления EduAI (ayadiplom)

Полный список изменений, сделанных для приведения проекта в production-ready состояние.

---

## 1. Backend — Новые модели и данные

### Quiz модели (`backend/routes/quiz.py`)
- Добавлены SQLAlchemy-модели **QuizCategory** и **QuizQuestion** с полями slug, name, icon, color, difficulty, xp_reward, difficulty_tier и т.д.
- Добавлена модель **QuizAttempt** для хранения результатов.
- Серверный лимит XP: `MAX_XP_REWARD = 100` (защита от клиентского мошенничества).

### Seed data (`backend/seed_data.py`)
- Добавлено 6 категорий квизов (математика, программирование, английский, физика, история, экономика).
- Добавлено 30 вопросов (по 5 на категорию) с вариантами ответов и пояснениями.

---

## 2. Backend — Новые API-эндпоинты

### `GET /bonuses/achievements` (`backend/routes/other_routes.py`)
- Возвращает список всех достижений с полем `unlocked` (привязано к текущему студенту).
- Возвращает данные баллов: `total_points`, `available_points`, `level`, `daily_streak`, `best_streak`.

### `GET /schedule?today=true` (`backend/routes/other_routes.py`)
- Добавлен query-параметр `today: Optional[bool]` — фильтрация расписания по текущему дню недели.

---

## 3. Backend — RBAC / Безопасность

| Эндпоинт | Было | Стало |
|----------|------|-------|
| `GET /users/` | `get_current_user` | `require_admin` |
| `GET /students/` | `get_current_user` | `require_teacher` |
| `GET /students/{id}` | `get_current_user` | `require_teacher` |
| `POST /smart/knowledge-graph/seed-demo` | `get_current_user` | `require_admin` |

### `POST /grades/` — teacher_id fallback
- **Было:** `teacher_id = teacher.id if teacher else 1` (подставлял чужой id=1).
- **Стало:** `HTTPException(400, "Профиль преподавателя не найден")` — явная ошибка вместо молчаливого фоллбэка.

### SQL-совместимость с PostgreSQL
- **Файл:** `other_routes.py`, эндпоинт `GET /teacher/my-subjects`
- **Было:** `s.is_active = 1` (числовой литерал, не работает в PostgreSQL).
- **Стало:** `s.is_active = TRUE`.

---

## 4. Frontend — Удаление hardcoded mock-данных

Все перечисленные страницы полностью переписаны: удалены массивы захардкоженных данных, добавлены `useEffect` + `api.get()` для загрузки с бэкенда.

### `QuizPage.tsx`
- Удалено ~150 строк: `QUIZ_CATEGORIES` (6 категорий, 30 вопросов) и `LEADERBOARD` (5 записей).
- Данные загружаются из `GET /quiz/categories`, `GET /quiz/stats/my`, `GET /quiz/leaderboard`.
- Добавлен `ICON_MAP` для маппинга строковых иконок на React-компоненты.

### `AchievementsPage.tsx`
- Удалено: 8 захардкоженных достижений, 4 статистики, фиксированные XP/streak/level.
- Данные загружаются из `GET /bonuses/achievements`.

### `FacultiesPage.tsx`
- Удалены `mockFaculties` (4 факультета с фейковыми деканами).
- Данные из `GET /faculties/`.

### `GroupsPage.tsx`
- Удалены `mockGroups` (4 группы с фейковой посещаемостью "85%").
- Данные из `GET /groups/`.

### `GroupDetailPage.tsx`
- Удалён `mockGroup` (4 фейковых студента).
- Используется `useParams()` для `GET /groups/{id}` и `GET /students/?group_id=X`.

### `PostsPage.tsx`
- Удалены `initialPosts` (3 поста с фейковыми комментариями).
- Все действия через API: `GET/POST /posts/`, `POST /posts/{id}/like`, `GET/POST /posts/{id}/comments`.

### `NewsPage.tsx`
- Удалены `mockNews` (6 новостей с emoji).
- Данные из `GET /posts/`, фильтрация по `post_type`.

### `DynamicDifficultyPage.tsx`
- Удалены `demoQuestions` (5 захардкоженных вопросов).
- Вопросы загружаются из `GET /quiz/categories`, подбираются по сложности на основе профиля.

---

## 5. Frontend — Dashboard

### Расписание
- `TeacherDashboard` и `StudentDashboard` теперь запрашивают `GET /schedule?today=true` — показывается только расписание на текущий день.

### «Фокус недели»
- **Было:** Прогресс-бар 70% и текст «Осталось 3 дня» — захардкожены.
- **Стало:** Прогресс рассчитывается из `pts.xp`, текст показывает реальный уровень и XP.
- **Было:** «4 выполнено / 2 осталось» — захардкожены.
- **Стало:** Показывает `total_points` и `available_points` из API.

---

## 6. Frontend — Исправления импортов

### `AIAnalysisPage.tsx`
- Добавлен отсутствующий `import { api } from '@/services/api'` — страница крашилась с `ReferenceError`.

---

## Оставшиеся заметки

- SQLite используется как основная БД (`sqlite+aiosqlite`). Для production рекомендуется PostgreSQL.
- Перед первым запуском нужен `python seed_data.py` для заполнения БД.
- Telegram-интеграция (`TelegramIntegrationEngine`) требует конфигурации бота в `.env`.
