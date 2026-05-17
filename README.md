# EduAI Platform

**EduAI Platform** - Қожа Ахмет Ясауи атындағы Халықаралық қазақ-түрік университетінің оқу процесін цифрландыруға арналған AI қолдауы бар білім беру платформасы.

**EduAI Platform** - образовательная платформа с AI-поддержкой для цифровизации учебного процесса Международного казахско-турецкого университета имени Ходжи Ахмеда Ясави.

## Мазмұны / Оглавление

1. [Жобаға шолу / Обзор проекта](#жобаға-шолу--обзор-проекта)
2. [Технологиялық стек / Технологический стек](#технологиялық-стек--технологический-стек)
3. [Жүйе архитектурасы / Архитектура системы](#жүйе-архитектурасы--архитектура-системы)
4. [Орнату және іске қосу / Установка и запуск](#орнату-және-іске-қосу--установка-и-запуск)
5. [Жоба құрылымы / Структура проекта](#жоба-құрылымы--структура-проекта)
6. [API құжаттамасы / API документация](#api-құжаттамасы--api-документация)
7. [Рөлдер және құқықтар / Роли и права доступа](#рөлдер-және-құқықтар--роли-и-права-доступа)
8. [AI интеграциясы / Интеграция с AI](#ai-интеграциясы--интеграция-с-ai)
9. [Деректер базасы / База данных](#деректер-базасы--база-данных)
10. [Қауіпсіздік / Безопасность](#қауіпсіздік--безопасность)
11. [Конфигурация / Конфигурация](#конфигурация--конфигурация)
12. [Орналастыру / Развертывание](#орналастыру--развертывание)
13. [Қолдау / Поддержка](#қолдау--поддержка)
14. [Лицензия / Лицензия](#лицензия--лицензия)
15. [Авторлар / Авторы](#авторлар--авторы)

## Жобаға шолу / Обзор проекта

EduAI - студент, оқытушы, куратор және әкімшіге арналған біртұтас web-платформа. Жүйе сабақ кестесін, бағаларды, қатысуды, оқу материалдарын, чаттарды, хабарламаларды, бонус жүйесін, smart learning құралдарын және AI аналитиканы біріктіреді.

EduAI - единая web-платформа для студентов, преподавателей, кураторов и администраторов. Система объединяет расписание, оценки, посещаемость, учебные материалы, чаты, уведомления, бонусную систему, smart learning и AI-аналитику.

Негізгі мүмкіндіктер / Основные возможности:

- студенттің жеке кабинеті, GPA, кредиттер, топ, бонус балдары;
- оқытушы кабинеті, топтар, студенттер, бағалар және қатысу журналы;
- AI чат, AI аналитика, жеке оқу жоспары және тақырыптық ұсыныстар;
- нақты уақытқа жақын хабарламалар: баға, чат, сабақ және жүйелік оқиғалар;
- көптілді интерфейс: қазақша, орысша, ағылшынша, түрікше;
- Face ID, JWT авторизациясы, әкімші панелі және жүйелік мониторинг.

## Технологиялық стек / Технологический стек

### Backend

| Технология | Мақсаты / Назначение |
| --- | --- |
| Python | Негізгі серверлік тіл |
| FastAPI | REST API және OpenAPI құжаттамасы |
| SQLAlchemy Async | ORM және асинхронды деректермен жұмыс |
| Pydantic | Схемалар, валидация, конфигурация |
| SQLite | Локалды әзірлеу деректер базасы |
| JWT | Access және refresh token авторизациясы |

### Frontend

| Технология | Мақсаты / Назначение |
| --- | --- |
| React | Пайдаланушы интерфейсі |
| TypeScript | Типтелген frontend-код |
| Vite | Dev server және production build |
| Tailwind CSS | UI стильдері |
| Framer Motion | Анимациялар |
| i18next | Көптілді интерфейс |

### AI

| Провайдер | Қолданылуы / Использование |
| --- | --- |
| Groq | Жылдам LLM жауаптары |
| OpenRouter | Бірнеше модельге ортақ шлюз |
| Gemini | Голосовой ARIA және қосымша AI сценарийлер |
| Ollama | Локалды модельдерді қосу мүмкіндігі |

## Жүйе архитектурасы / Архитектура системы

```text
Пайдаланушы / Пользователь
        |
        v
React + TypeScript + Vite
        |
        v
FastAPI REST API
        |
        +--> Auth, Users, Profiles
        +--> Education: schedule, grades, attendance, courses
        +--> AI: chat, analysis, plans, recommendations
        +--> Social: chats, posts, news, notifications
        +--> Bonuses, achievements, smart learning
        |
        v
SQLAlchemy Async + SQLite
        |
        v
AI providers: Groq, OpenRouter, Gemini, Ollama
```

## Орнату және іске қосу / Установка и запуск

### Windows

```powershell
cd ayadiplom\backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

```powershell
cd ayadiplom\frontend
npm install
npm run dev
```

### Linux / macOS

```bash
cd ayadiplom/backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

```bash
cd ayadiplom/frontend
npm install
npm run dev
```

Әдепкі адрестер / Адреса по умолчанию:

- Frontend: `http://127.0.0.1:3000`
- Backend API: `http://127.0.0.1:8000`
- Swagger Docs: `http://127.0.0.1:8000/docs`

## Жоба құрылымы / Структура проекта

```text
ayadiplom/
├── backend/
│   ├── config/              # Конфигурация
│   ├── database/            # Қосылу және session
│   ├── models/              # SQLAlchemy модельдері
│   ├── routes/              # FastAPI routes
│   ├── schemas/             # Pydantic схемалары
│   ├── services/            # Бизнес логика және AI services
│   └── main.py              # FastAPI entrypoint
├── frontend/
│   ├── public/              # Статикалық файлдар
│   ├── src/
│   │   ├── components/      # UI компоненттері
│   │   ├── layouts/         # Layout
│   │   ├── locales/         # ru, kk, en, tr аудармалары
│   │   ├── pages/           # Беттер
│   │   ├── services/        # API clients
│   │   ├── store/           # Zustand stores
│   │   └── runtimeLocalization.ts
│   └── package.json
└── README.md
```

## API құжаттамасы / API документация

### Авторизация

```http
POST /api/auth/login
POST /api/auth/login/email
POST /api/auth/refresh
GET  /api/auth/me
POST /api/auth/face/register
POST /api/auth/face/login
```

### Оқу модулі / Учебный модуль

```http
GET  /api/users/me/dashboard
GET  /api/education/schedule
GET  /api/education/grades
GET  /api/education/attendance
GET  /api/education/courses
```

### AI

```http
POST /api/ai/analyze
GET  /api/ai/analyze/my-students
POST /api/ai/analyze/my-students
POST /api/ai/plan/generate
GET  /api/ai/chats
POST /api/ai/chats
POST /api/ai/chats/{chat_id}/messages
```

### Әлеуметтік модуль / Социальный модуль

```http
GET  /api/social/chats
POST /api/social/chats/{chat_id}/messages
GET  /api/posts
POST /api/posts
GET  /api/news
GET  /api/notifications
POST /api/notifications/{id}/read
POST /api/notifications/read-all
```

## Рөлдер және құқықтар / Роли и права доступа

| Рөл / Роль | Код | Мүмкіндіктер / Возможности |
| --- | --- | --- |
| Студент | `student` | Кесте, бағалар, GPA, қатысу, курстар, AI чат, smart learning, бонус, профиль |
| Оқытушы / Преподаватель | `teacher` | Пәндер, топтар, студенттер, бағалар, қатысу, AI талдау |
| Куратор | `curator` | Кураторлық топтар, тәуекел студенттері, есептер |
| Декан | `dean` | Факультет деңгейіндегі бақылау және аналитика |
| Кафедра меңгерушісі | `department_head` | Кафедра, пәндер, оқытушылар және топтар |
| Әкімші / Администратор | `admin` | Пайдаланушылар, құрылым, жүйелік баптаулар |
| Бас әкімші / Суперадмин | `super_admin` | Толық жүйелік қолжетімділік |
| IT маманы | `it_specialist` | Техникалық диагностика, қауіпсіздік, API кілттері |

## AI интеграциясы / Интеграция с AI

AI модульдері оқу деректерімен байланысады және симуляция емес, жүйеде бар нақты деректерді қолдануға бағытталған:

- студент үлгерімін талдау;
- силлабус тақырыптары бойынша әлсіз және күшті аймақтарды анықтау;
- оқытушыға студенттер бойынша тәуекел талдауы;
- жеке оқу жоспарын құру;
- AI чат және контекстпен жауап беру;
- ARIA дауыстық көмекшісі;
- әкімшіге платформа денсаулығы бойынша AI қорытынды.

AI-провайдерлер `.env` арқылы қосылады. Егер сыртқы провайдер қолжетімсіз болса, жүйе статистикалық fallback жауаптарын бере алады.

## Деректер базасы / База данных

Негізгі объектілер / Основные сущности:

- `users`, `student_profiles`, `teacher_profiles`;
- `faculties`, `departments`, `specializations`, `groups`;
- `subjects`, `topics`, `schedules`;
- `grades`, `attendance`;
- `ai_chats`, `ai_messages`, `individual_plans`;
- `notifications`, `posts`, `comments`, `chats`;
- `bonuses`, `student_points`, `achievements`.

GPA бағалар негізінде қайта есептеледі. Студент профиліндегі GPA, оқытушы беттеріндегі GPA және dashboard деректері бір көзден алынуы керек.

GPA пересчитывается на основе оценок. GPA в профиле студента, на страницах преподавателя и в dashboard должен отображаться из одного источника данных.

## Қауіпсіздік / Безопасность

- JWT access және refresh tokens;
- role-based access control;
- protected routes;
- Face ID registration/login;
- API request interceptor;
- CORS баптауы;
- admin және security monitoring беттері;
- notification read markers нақты timestamp арқылы сақталады.

## Конфигурация / Конфигурация

Негізгі `.env` параметрлері:

```env
DATABASE_URL=sqlite+aiosqlite:///./eduai.db
SECRET_KEY=change-me
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7
ACTIVE_AI_PROVIDER=groq
GROQ_API_KEY=
OPENROUTER_API_KEY=
GEMINI_API_KEY=
OLLAMA_BASE_URL=http://localhost:11434
```

Frontend:

```env
VITE_API_BASE_URL=/api
```

## Орналастыру / Развертывание

Production build:

```bash
cd frontend
npm run build
```

Backend:

```bash
cd backend
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Ұсынылатын production схемасы / Рекомендуемая схема:

- Nginx reverse proxy;
- HTTPS сертификаты;
- PostgreSQL production DB;
- бөлек static/upload storage;
- systemd немесе Docker service;
- environment secrets арқылы AI кілттері.

## Қолдау / Поддержка

Жүйені тексеру үшін:

```bash
cd frontend
npm run build
```

```bash
cd backend
python -m uvicorn main:app --reload
```

Қате шықса, алдымен `.env`, деректер базасының жолын, AI кілттерін және frontend `VITE_API_BASE_URL` мәнін тексеріңіз.

Если возникает ошибка, сначала проверьте `.env`, путь к базе данных, AI-ключи и значение `VITE_API_BASE_URL`.

## Лицензия / Лицензия

Бұл жоба дипломдық жұмыс шеңберінде дайындалған. Кодты қолдану, өзгерту және тарату шарттары автор шешімімен анықталады.

Проект подготовлен в рамках дипломной работы. Условия использования, изменения и распространения кода определяются автором.

## Авторлар / Авторы

- Жоба / Проект: **EduAI Platform**
- Университет: **Қожа Ахмет Ясауи атындағы Халықаралық қазақ-түрік университеті**
- Университет: **Международный казахско-турецкий университет имени Ходжи Ахмеда Ясави**
- Репозиторий үлгісі / Референс структуры: `ayaulym077/diplom2026`

Соңғы жаңарту / Последнее обновление: 2026-05-18
