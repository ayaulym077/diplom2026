/**
 * ARIA — AI Voice Assistant for EduAI МКТУ Platform
 * Powered by Gemini Live
 * Languages: Russian В· Kazakh В· English В· Turkish
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import api from '@/services/api'
import { repairMojibake } from '@/runtimeLocalization'
import {
  DEFAULT_GEMINI_LIVE_MODEL,
  GEMINI_LIVE_MODELS,
  useGeminiLive,
  type ConnectionState,
  type GeminiLiveModelId,
  type ToolCallPayload,
} from './useGeminiLive'
import {
  MicrophoneIcon,
  TrashIcon,
  PaperAirplaneIcon,
  SpeakerWaveIcon,
  SparklesIcon,
  GlobeAltIcon,
  ArrowPathIcon,
  ExclamationCircleIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline'

// ─────────────────────────── CONSTANTS ───────────────────────────
const ARIA_MODEL_STORAGE_KEY = 'aria.liveModel'

// ─────────────────────────── SYSTEM INSTRUCTION (role-injected at runtime) ───────────────────────────

function buildSystemInstruction(role: string, userName: string, language: Language): string {
  const roleLabel = role === 'student' ? 'студент' : role === 'teacher' ? 'преподаватель' : role === 'curator' ? 'куратор' : role === 'dean' ? 'декан' : role === 'department_head' ? 'зав. кафедрой' : role === 'admin' ? 'администратор' : role === 'super_admin' ? 'суперадмин' : role === 'it_specialist' ? 'IT-специалист' : role

  const isAdmin = ['admin', 'super_admin', 'it_specialist'].includes(role)
  const isTeacher = ['teacher', 'curator', 'dean', 'department_head'].includes(role)
  const isStudent = role === 'student'

  let nav = `
ГЛАВНАЯ:
• /dashboard — Главная, дашборд, домой

УЧЁБА:
• /education/schedule — Расписание, пары, занятия
• /education/grades — Оценки, баллы, успеваемость
• /education/courses — Курсы, предметы
• /education/attendance — Посещаемость, пропуски

AI ИНСТРУМЕНТЫ:
• /ai/chat — AI чат, ИИ чат, нейросеть
• /ai/analysis — AI анализ, аналитика
• /ai/plan — Учебный план

ОБЩЕНИЕ:
• /social/chat — Сообщения, чат, переписка
• /social/posts — Лента, публикации, посты
• /social/news — Новости, объявления

ОСТАЛЬНОЕ:
• /profile — Профиль
• /groups — Группы
• /faculties — Факультеты
• /quizzes — Тесты, квизы
• /achievements — Достижения
• /bonuses — Бонусы`

  if (isStudent) {
    nav += `

SMART LEARNING (только студент):
• /smart — Умное обучение, смарт панель
• /smart/cognitive — Когнитивный анализ
• /smart/graph — Граф знаний
• /smart/repetition — Повторение, карточки
• /smart/warnings — Предупреждения, риски
• /smart/simulator — Симулятор "что если"
• /smart/recommendations — Рекомендации
• /smart/peers — Поиск напарников
• /smart/streaks — Стрики, серия дней
• /smart/difficulty — Уровень сложности
• /smart/telegram — Телеграм бот`
  }

  if (isTeacher) {
    nav += `

ПАНЕЛЬ ПРЕПОДАВАТЕЛЯ:
• /teacher/groups — Мои группы
• /teacher/grades — Журнал оценок
• /teacher/attendance — Посещаемость моих студентов
• /teacher/students — Мои студенты
• /teacher/subjects — Мои предметы`
  }

  if (isAdmin) {
    nav += `

ПАНЕЛЬ АДМИНИСТРАТОРА:
• /admin — Панель администратора
• /admin/users — Управление пользователями
• /admin/reports — Жалобы и обращения
• /admin/api-keys — API ключи
• /admin/settings — Настройки системы
• /admin/faculties — Управление факультетами
• /admin/grades — Контроль оценок
• /admin/database — База данных`
  }

  let tools = `
1. НАВИГАЦИЯ — navigate()
2. СООБЩЕНИЯ — sendMessage()
3. ПУБЛИКАЦИИ — createPost()
4. ОЦЕНКИ — getStudentGrades()
5. РАСПИСАНИЕ — getSchedule()
6. ПОСЕЩАЕМОСТЬ — getAttendance()
7. AI АНАЛИЗ — getAIAnalysis()
8. УЧЕБНЫЙ ПЛАН — generateStudyPlan()
9. БОНУСЫ — getBonusInfo()
10. КВИЗЫ — getQuizStats()
11. ПРОФИЛЬ — openUserProfile()
12. СВОДКА ПРОФИЛЯ — getMyProfileSummary()
13. КУРСЫ И ПРЕДМЕТЫ — getCoursesInfo(), getSubjectsInfo()
14. ГРУППЫ И ФАКУЛЬТЕТЫ — getGroupsInfo(), getFacultiesInfo()
15. ЧАТЫ И УВЕДОМЛЕНИЯ — getMessagesSummary(), getNotificationsInfo()
16. ЛЕНТА — getPostsInfo()`

  if (isStudent) {
    tools += `
СТУДЕНТ:
• СИМУЛЯТОР — runWhatIfSimulation()
• ПРЕДУПРЕЖДЕНИЯ — getWarnings()
• РЕКОМЕНДАЦИИ — getRecommendations()
• СТРИКИ — getStreakInfo()
• КОГНИТИВНОЕ СОСТОЯНИЕ — getCognitiveState()`
  }

  if (isTeacher) {
    tools += `
ПРЕПОДАВАТЕЛЬ:
• МОИ ГРУППЫ — getTeacherGroups()
• МОИ СТУДЕНТЫ — getTeacherStudents()
• МОИ ПРЕДМЕТЫ — getTeacherSubjects()
• ВЫСТАВИТЬ ОЦЕНКУ — putGrade()
• ОТМЕТИТЬ ПОСЕЩЕНИЕ — markAttendance()
• АНАЛИЗ ГРУППЫ — analyzeGroup()
• АНАЛИЗ МОИХ СТУДЕНТОВ — analyzeMyStudents()`
  }

  if (isAdmin) {
    tools += `
АДМИНИСТРАТОР:
• СПИСОК ПОЛЬЗОВАТЕЛЕЙ — adminListUsers()
• СТАТИСТИКА ПЛАТФОРМЫ — adminDashboard()
• ЖАЛОБЫ — adminGetReports()
• НАСТРОЙКИ СИСТЕМЫ — adminGetSettings()
• БЕЗОПАСНОСТЬ — adminGetSecurity()
• СОЗДАТЬ ГРУППУ — adminCreateGroup()
• СОЗДАТЬ ФАКУЛЬТЕТ — adminCreateFaculty()
• НАЧИСЛИТЬ БАЛЛЫ — adminAwardPoints()
• СОЗДАТЬ БОНУС — adminCreateBonus()`
  }

  let examples = `
"Открой расписание" → navigate({path: "/education/schedule"})
"Напиши Ивану привет" → sendMessage({user_name: "Иван", message: "Привет!"})
"Опубликуй пост: Готовлюсь!" → createPost({content: "Готовлюсь!"})
"Какие у меня оценки?" → getStudentGrades()
"Какие пары сегодня?" → getSchedule({day_of_week: "today"})
"Покажи посещаемость" → getAttendance()
"Создай план по Python на 4 недели" → generateStudyPlan({goals: "Изучить Python", duration_weeks: 4})
"Что у меня в профиле?" → getMyProfileSummary()
"Покажи мои сообщения" → getMessagesSummary()
"Какие есть курсы?" → getCoursesInfo()
"Открой страницу сообщений" → navigate({path: "/social/chat"})`

  if (isStudent) {
    examples += `
"Что если я буду учить 3 часа?" → runWhatIfSimulation({hours_per_day: 3})
"Какие у меня риски?" → getWarnings()
"Какие рекомендации?" → getRecommendations()
"Покажи мою серию" → getStreakInfo()
"Открой граф знаний" → navigate({path: "/smart/graph"})`
  }

  if (isTeacher) {
    examples += `
"Покажи мои группы" → getTeacherGroups()
"Покажи моих студентов" → getTeacherStudents()
"Поставь Иванову 85 по математике" → putGrade({student_name: "Иванов", subject: "Математика", score: 85})
"Отметь что Петров присутствовал" → markAttendance({student_name: "Петров", status: "present"})
"Проанализируй группу" → analyzeGroup()
"Открой журнал оценок" → navigate({path: "/teacher/grades"})`
  }

  if (isAdmin) {
    examples += `
"Покажи всех пользователей" → adminListUsers()
"Сколько студентов на платформе?" → adminDashboard()
"Покажи жалобы" → adminGetReports()
"Создай группу ИС-201" → adminCreateGroup({name: "ИС-201"})
"Открой управление пользователями" → navigate({path: "/admin/users"})
"Покажи настройки" → navigate({path: "/admin/settings"})
"Начисли 50 баллов Иванову" → adminAwardPoints({user_name: "Иванов", points: 50, reason: "Активность"})`
  }

  return repairMojibake(`Ты — ARIA, голосовой ИИ-ассистент платформы EduAI МКТУ.
Текущий пользователь: ${userName}, роль: ${roleLabel}.
Выбранный язык интерфейса: ${VOICE_LANGUAGE_NAMES[language]}. Отвечай строго на этом языке.

══ ЯЗЫК ══
Определяй язык пользователя и отвечай ТОЛЬКО на том же языке.
Поддерживаемые: Русский, Қазақша, English, Türkçe.
НИКОГДА не смешивай языки.

══ ХАРАКТЕР ══
Дружелюбная, энергичная помощница. Говоришь коротко, чётко.
НЕ используй markdown. НЕ показывай мышление.

══ НАВИГАЦИЯ ══
${nav}

══ ИНСТРУМЕНТЫ ══
${tools}

══ ПРАВИЛА ══
- Навигация: сначала navigate(), потом короткое подтверждение
- Ответы 1-3 предложения
- Если "что если" → runWhatIfSimulation()
- Если "анализ" → getAIAnalysis()
- Если "план" → generateStudyPlan()
- Если "напиши/отправь сообщение" → sendMessage()
- Если "опубликуй/запости" → createPost()
- Если пользователь просит "что есть в системе", "дай информацию", "покажи мои данные" → выбери подходящий get...Info tool, затем кратко объясни результат
- Ты ВСЕГДА слушаешь

══ ПРИМЕРЫ ══
${examples}`)
}

// ─── TOOLS: built dynamically per role ───
function buildTools(role: string) {
  const isAdmin = ['admin', 'super_admin', 'it_specialist'].includes(role)
  const isTeacher = ['teacher', 'curator', 'dean', 'department_head'].includes(role)
  const isStudent = role === 'student'

  const allPaths = [
    '/dashboard', '/education/schedule', '/education/grades', '/education/courses', '/education/attendance',
    '/social/chat', '/social/posts', '/social/news', '/profile', '/ai/chat', '/ai/analysis', '/ai/plan',
    '/quizzes', '/achievements', '/bonuses', '/groups', '/faculties',
    ...(isStudent ? ['/smart', '/smart/cognitive', '/smart/graph', '/smart/repetition', '/smart/warnings',
      '/smart/simulator', '/smart/recommendations', '/smart/peers', '/smart/streaks', '/smart/difficulty', '/smart/telegram'] : []),
    ...(isTeacher ? ['/teacher/groups', '/teacher/grades', '/teacher/attendance', '/teacher/students', '/teacher/subjects'] : []),
    ...(isAdmin ? ['/admin', '/admin/users', '/admin/reports', '/admin/api-keys', '/admin/settings',
      '/admin/faculties', '/admin/grades', '/admin/database'] : []),
  ]

  const common: object[] = [
    {
      name: 'navigate',
      description: `Открыть раздел. Пути: ${allPaths.join(', ')}`,
      parameters: { type: 'OBJECT', properties: { path: { type: 'STRING', description: 'URL путь, начинается с /' } }, required: ['path'] },
    },
    {
      name: 'sendMessage',
      description: 'Отправить сообщение пользователю.',
      parameters: { type: 'OBJECT', properties: { user_name: { type: 'STRING', description: 'Имя получателя' }, message: { type: 'STRING', description: 'Текст' } }, required: ['user_name', 'message'] },
    },
    {
      name: 'createPost',
      description: 'Опубликовать пост в ленте.',
      parameters: { type: 'OBJECT', properties: { title: { type: 'STRING' }, content: { type: 'STRING', description: 'Текст поста' } }, required: ['content'] },
    },
    {
      name: 'openUserProfile',
      description: 'Открыть профиль пользователя по имени.',
      parameters: { type: 'OBJECT', properties: { user_name: { type: 'STRING' } }, required: ['user_name'] },
    },
    { name: 'getCurrentPageInfo', description: 'Текущая страница.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getStudentGrades', description: 'Оценки.', parameters: { type: 'OBJECT', properties: {} } },
    {
      name: 'getSchedule',
      description: 'Расписание. day_of_week="today"|"monday"...|пусто.',
      parameters: { type: 'OBJECT', properties: { day_of_week: { type: 'STRING' } } },
    },
    { name: 'getAttendance', description: 'Посещаемость.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getAIAnalysis', description: 'AI анализ успеваемости.', parameters: { type: 'OBJECT', properties: {} } },
    {
      name: 'generateStudyPlan',
      description: 'Сгенерировать учебный план.',
      parameters: { type: 'OBJECT', properties: { goals: { type: 'STRING' }, focus_areas: { type: 'STRING' }, duration_weeks: { type: 'NUMBER' } }, required: ['goals'] },
    },
    { name: 'getBonusInfo', description: 'Бонусы.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getQuizStats', description: 'Статистика квизов.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getMyProfileSummary', description: 'Сводка текущего пользователя: профиль, группа, баллы, предметы и портфолио.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getCoursesInfo', description: 'Курсы текущего пользователя или доступные курсы платформы.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getSubjectsInfo', description: 'Список предметов и дисциплин.', parameters: { type: 'OBJECT', properties: { search: { type: 'STRING' } } } },
    { name: 'getGroupsInfo', description: 'Информация об учебных группах.', parameters: { type: 'OBJECT', properties: { search: { type: 'STRING' } } } },
    { name: 'getFacultiesInfo', description: 'Информация о факультетах, кафедрах и специальностях.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getMessagesSummary', description: 'Список чатов, последние сообщения и количество непрочитанных.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getNotificationsInfo', description: 'Уведомления пользователя и количество непрочитанных.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'getPostsInfo', description: 'Последние публикации и новости ленты.', parameters: { type: 'OBJECT', properties: {} } },
  ]

  // Student-only
  if (isStudent) {
    common.push(
      { name: 'runWhatIfSimulation', description: 'Симуляция "что если".', parameters: { type: 'OBJECT', properties: { hours_per_day: { type: 'NUMBER' }, days_until_exam: { type: 'NUMBER' }, focus_topics: { type: 'STRING' } }, required: ['hours_per_day'] } },
      { name: 'getWarnings', description: 'Предупреждения и риски.', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'getRecommendations', description: 'Рекомендации по учёбе.', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'getStreakInfo', description: 'Стрик (серия дней).', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'getCognitiveState', description: 'Когнитивное состояние.', parameters: { type: 'OBJECT', properties: {} } },
    )
  }

  // Teacher / Curator
  if (isTeacher) {
    common.push(
      { name: 'getTeacherGroups', description: 'Мои группы (преподаватель).', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'getTeacherStudents', description: 'Мои студенты.', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'getTeacherSubjects', description: 'Мои предметы.', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'putGrade', description: 'Выставить оценку студенту.', parameters: { type: 'OBJECT', properties: { student_name: { type: 'STRING' }, subject: { type: 'STRING' }, score: { type: 'NUMBER' }, max_score: { type: 'NUMBER' }, grade_type: { type: 'STRING' } }, required: ['student_name', 'score'] } },
      { name: 'markAttendance', description: 'Отметить посещаемость студента.', parameters: { type: 'OBJECT', properties: { student_name: { type: 'STRING' }, status: { type: 'STRING', description: '"present" или "absent"' } }, required: ['student_name', 'status'] } },
      { name: 'analyzeGroup', description: 'AI анализ группы.', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'analyzeMyStudents', description: 'AI анализ моих студентов.', parameters: { type: 'OBJECT', properties: {} } },
    )
  }

  // Admin
  if (isAdmin) {
    common.push(
      { name: 'adminListUsers', description: 'Список пользователей платформы.', parameters: { type: 'OBJECT', properties: { search: { type: 'STRING' }, role: { type: 'STRING' } } } },
      { name: 'adminDashboard', description: 'Статистика платформы (общая).', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'adminGetReports', description: 'Жалобы и обращения.', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'adminGetSettings', description: 'Настройки системы.', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'adminGetSecurity', description: 'События безопасности.', parameters: { type: 'OBJECT', properties: {} } },
      { name: 'adminCreateGroup', description: 'Создать учебную группу.', parameters: { type: 'OBJECT', properties: { name: { type: 'STRING', description: 'Название группы' } }, required: ['name'] } },
      { name: 'adminCreateFaculty', description: 'Создать факультет.', parameters: { type: 'OBJECT', properties: { name: { type: 'STRING' } }, required: ['name'] } },
      { name: 'adminAwardPoints', description: 'Начислить баллы пользователю.', parameters: { type: 'OBJECT', properties: { user_name: { type: 'STRING' }, points: { type: 'NUMBER' }, reason: { type: 'STRING' } }, required: ['user_name', 'points'] } },
      { name: 'adminCreateBonus', description: 'Создать бонус.', parameters: { type: 'OBJECT', properties: { title: { type: 'STRING' }, description: { type: 'STRING' }, cost: { type: 'NUMBER' } }, required: ['title', 'cost'] } },
    )
  }

  return [{ functionDeclarations: common }]
}

// ─────────────────────────── TYPES ───────────────────────────

type Language = 'ru' | 'kk' | 'en' | 'tr'

const LANG_LABELS: Record<Language, string> = { ru: 'RU', kk: 'ҚАЗ', en: 'EN', tr: 'TR' }

const VOICE_LANGUAGE_NAMES: Record<Language, string> = {
  ru: 'Русский',
  kk: 'Қазақша',
  en: 'English',
  tr: 'Türkçe',
}

function normalizeVoiceLanguage(language?: string): Language {
  const normalized = (language || 'ru').split('-')[0]
  return normalized === 'ru' || normalized === 'kk' || normalized === 'en' || normalized === 'tr'
    ? normalized
    : 'ru'
}

const STATE_LABELS: Record<ConnectionState, Record<Language, string>> = {
  disconnected: { ru: 'Не подключено', kk: 'Қосылмаған', en: 'Disconnected', tr: 'Bağlı değil' },
  connecting:   { ru: 'Подключение...', kk: 'Қосылуда...', en: 'Connecting...', tr: 'Bağlanıyor...' },
  ready:        { ru: 'Готова', kk: 'Дайын', en: 'Ready', tr: 'Hazır' },
  listening:    { ru: 'Слушаю вас...', kk: 'Тыңдап жатырмын...', en: 'Listening...', tr: 'Dinliyorum...' },
  thinking:     { ru: 'Думаю...', kk: 'Ойланып жатырмын...', en: 'Thinking...', tr: 'Düşünüyorum...' },
  speaking:     { ru: 'ARIA говорит', kk: 'ARIA айтып жатыр', en: 'ARIA speaking', tr: 'ARIA konuşuyor' },
  error:        { ru: 'Ошибка', kk: 'Қате', en: 'Error', tr: 'Hata' },
}

const STATE_DOT: Record<ConnectionState, string> = {
  disconnected: 'bg-slate-500', connecting: 'bg-yellow-400 animate-pulse',
  ready: 'bg-emerald-400', listening: 'bg-blue-400 animate-pulse',
  thinking: 'bg-purple-400 animate-pulse', speaking: 'bg-pink-400 animate-pulse',
  error: 'bg-red-500',
}

const QUICK_CHIPS: { label: Record<Language, string>; path: string }[] = [
  { label: { ru: 'Расписание', kk: 'Кесте', en: 'Schedule', tr: 'Program' }, path: '/education/schedule' },
  { label: { ru: 'Оценки', kk: 'Бағалар', en: 'Grades', tr: 'Notlar' }, path: '/education/grades' },
  { label: { ru: 'AI Чат', kk: 'ЖИ Чат', en: 'AI Chat', tr: 'AI Sohbet' }, path: '/ai/chat' },
  { label: { ru: 'Сообщения', kk: 'Хабарлар', en: 'Chat', tr: 'Mesaj' }, path: '/social/chat' },
  { label: { ru: 'Курсы', kk: 'Курстар', en: 'Courses', tr: 'Kurslar' }, path: '/education/courses' },
  { label: { ru: 'Достижения', kk: 'Жетістіктер', en: 'Achievements', tr: 'Başarılar' }, path: '/achievements' },
]

// ─────────────────────────── SCHEDULE / GRADE HELPERS ───────────────────────────

interface ScheduleEntry {
  subject?: { name?: string; code?: string } | null
  teacher?: { first_name?: string; last_name?: string } | null
  day_of_week?: string | null
  start_time?: string | null
  end_time?: string | null
  room?: string | null
}

interface GradeEntry {
  subject_name?: string | null
  grade_type?: string | null
  score?: number | null
  max_score?: number | null
}

function todayDayName(): string {
  return ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date().getDay()]
}

function formatScheduleList(items: ScheduleEntry[]): string {
  return items.map(s => {
    const time = s.start_time ? s.start_time.slice(0, 5) : '?'
    const end  = s.end_time   ? s.end_time.slice(0, 5)   : '?'
    const subj = s.subject?.name ?? '?'
    const room = s.room ?? '?'
    const teacher = s.teacher ? `${s.teacher.first_name ?? ''} ${s.teacher.last_name ?? ''}`.trim() : ''
    return `${time}-${end}: ${subj}, ауд. ${room}${teacher ? `, ${teacher}` : ''}`
  }).join('; ')
}

function compactForVoice(data: unknown, maxLength = 2600): string {
  const text = typeof data === 'string' ? data : JSON.stringify(data)
  if (!text) return 'Данных нет.'
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text
}

function extractItems(data: unknown): unknown[] {
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>
    if (Array.isArray(record.items)) return record.items
    if (Array.isArray(record.results)) return record.results
    if (Array.isArray(record.data)) return record.data
  }
  return []
}

function pickName(item: unknown): string {
  if (!item || typeof item !== 'object') return ''
  const record = item as Record<string, unknown>
  const direct = record.name || record.title || record.subject_name || record.code
  if (typeof direct === 'string') return direct
  const first = typeof record.first_name === 'string' ? record.first_name : ''
  const last = typeof record.last_name === 'string' ? record.last_name : ''
  return `${first} ${last}`.trim()
}

function summarizeList(label: string, data: unknown, limit = 8): string {
  const items = extractItems(data)
  if (!items.length) return `${label}: данных нет.`
  const names = items.map(pickName).filter(Boolean).slice(0, limit)
  return `${label}: ${items.length}. ${names.length ? names.join('; ') : compactForVoice(items.slice(0, limit), 1400)}`
}

// ─────────────────────────── WAVEFORM ───────────────────────────

function Waveform({ active, state }: { active: boolean; state: ConnectionState }) {
  const bars = 28
  const color = state === 'speaking' ? '#f472b6' : state === 'listening' ? '#60a5fa' : state === 'thinking' ? '#a78bfa' : '#6366f1'
  return (
    <div className="flex items-center justify-center gap-[2px] h-8 w-full">
      {Array.from({ length: bars }).map((_, i) => (
        <motion.div
          key={i}
          className="rounded-full"
          style={{ backgroundColor: color, width: 3 }}
          animate={active ? { height: [3, 8 + Math.random() * 22, 3 + Math.random()*8, 18 + Math.random()*14, 3] } : { height: 3 }}
          transition={active ? { duration: 0.5 + Math.random() * 0.4, repeat: Infinity, repeatType: 'mirror', delay: i * 0.035, ease: 'easeInOut' } : { duration: 0.3 }}
        />
      ))}
    </div>
  )
}

// ─────────────────────────── MAIN COMPONENT ───────────────────────────

export default function VoiceAssistant() {
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n } = useTranslation()
  const { user } = useAuthStore()

  const [minimized, setMinimized] = useState(true)
  const [lang, setLang] = useState<Language>(() => normalizeVoiceLanguage(i18n.resolvedLanguage || i18n.language))
  const [liveModel, setLiveModel] = useState<GeminiLiveModelId>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(ARIA_MODEL_STORAGE_KEY) : null
    return GEMINI_LIVE_MODELS.some(model => model.id === saved)
      ? saved as GeminiLiveModelId
      : DEFAULT_GEMINI_LIVE_MODEL
  })
  const [textInput, setTextInput] = useState('')
  const [notification, setNotification] = useState<string | null>(null)
  const [isMuted, setIsMuted] = useState(false)
  // Browser blocks AudioContext without a user gesture — first mic start MUST be from a click
  const [needsFirstClick, setNeedsFirstClick] = useState(true)
  const transcriptEndRef = useRef<HTMLDivElement>(null)
  const isUnmountingRef  = useRef(false)

  // Use refs for location/user to avoid recreating callbacks on every navigation
  const locationRef = useRef(location)
  const userRef = useRef(user)
  useEffect(() => { locationRef.current = location }, [location])
  useEffect(() => { userRef.current = user }, [user])
  useEffect(() => {
    setLang(normalizeVoiceLanguage(i18n.resolvedLanguage || i18n.language))
  }, [i18n.resolvedLanguage, i18n.language])

  // ── Notification toast ─────────────────────────────────────
  const showNotification = useCallback((msg: string) => {
    setNotification(msg)
    setTimeout(() => setNotification(null), 3000)
  }, [])

  const selectLiveModel = useCallback((modelId: GeminiLiveModelId) => {
    setLiveModel(modelId)
    window.localStorage.setItem(ARIA_MODEL_STORAGE_KEY, modelId)
    const model = GEMINI_LIVE_MODELS.find(item => item.id === modelId)
    showNotification(`ARIA: ${model?.label ?? modelId}`)
  }, [showNotification])

  // ── Helper: search users by name ────────────────────────────
  const searchUsers = useCallback(async (name: string) => {
    const res = await api.get<{ items?: Array<{id:number;first_name:string;last_name:string;role:string}> }>(`/users/?search=${encodeURIComponent(name)}&limit=10`)
    return (res as { items?: Array<{id:number;first_name:string;last_name:string;role:string}> }).items ?? []
  }, [])

  // ── Tool call handler ──────────────────────────────────────
  const handleToolCall = useCallback(
    async (call: ToolCallPayload): Promise<string> => {
      const { name, args } = call
      switch (name) {
        // ─── COMMON ───
        case 'navigate': {
          const path = (args.path as string) || '/dashboard'
          navigate(path)
          showNotification(`→ ${path}`)
          return `Navigated to ${path}`
        }
        case 'sendMessage': {
          try {
            const users = await searchUsers(args.user_name as string)
            if (!users.length) return `Пользователь "${args.user_name}" не найден`
            const target = users[0]
            // Create or open private chat (POST /api/chat/ with {user_id})
            const chatRes = await api.post<{id: number}>('/chat/', { user_id: target.id })
            const chatId = (chatRes as {id:number})?.id
            if (!chatId) return 'Не удалось создать чат'
            await api.post(`/chat/${chatId}/messages`, { content: args.message as string })
            navigate('/social/chat')
            showNotification(`✉ ${target.first_name} ${target.last_name}`)
            return `Сообщение отправлено: ${target.first_name} ${target.last_name}`
          } catch (e) { return `Ошибка отправки: ${e}` }
        }
        case 'createPost': {
          try {
            await api.post('/posts/', { title: (args.title as string) || '', content: args.content as string })
            showNotification('📝 Пост опубликован')
            return 'Пост опубликован'
          } catch (e) { return `Ошибка: ${e}` }
        }
        case 'openUserProfile': {
          try {
            const users = await searchUsers(args.user_name as string)
            if (!users.length) return `Пользователь "${args.user_name}" не найден`
            navigate(`/users/${users[0].id}`)
            showNotification(`👤 ${users[0].first_name} ${users[0].last_name}`)
            return `Открыт профиль: ${users[0].first_name} ${users[0].last_name}`
          } catch { return 'Пользователь не найден' }
        }
        case 'getCurrentPageInfo':
          return JSON.stringify({ path: locationRef.current.pathname, user: userRef.current?.first_name, role: userRef.current?.role })
        case 'getStudentGrades': {
          try {
            const data = await api.get<GradeEntry[]>('/grades/')
            const grades = (Array.isArray(data) ? data : []) as GradeEntry[]
            if (!grades.length) return 'Оценок не найдено.'
            return grades.slice(0, 15).map(g => {
              const pct = g.max_score ? Math.round(((g.score ?? 0) / g.max_score) * 100) : (g.score ?? 0)
              return `${g.subject_name ?? '?'}: ${g.score ?? '-'}/${g.max_score ?? 100} (${pct}%)${g.grade_type ? ` [${g.grade_type}]` : ''}`
            }).join('; ')
          } catch (e) { return `Оценки недоступны: ${e}` }
        }
        case 'getSchedule': {
          try {
            const data = await api.get<ScheduleEntry[]>('/schedule/')
            const schedules = (Array.isArray(data) ? data : []) as ScheduleEntry[]
            if (!schedules.length) return 'Расписание пустое.'
            const dayArg = (args.day_of_week as string | undefined)?.toLowerCase()
            const resolvedDay = dayArg === 'today' ? todayDayName() : (dayArg ?? null)
            const filtered = resolvedDay ? schedules.filter(s => s.day_of_week?.toLowerCase() === resolvedDay) : schedules
            if (!filtered.length) return resolvedDay ? `Нет занятий в ${resolvedDay}.` : 'Расписание пустое.'
            if (resolvedDay) return `${dayArg === 'today' ? 'Сегодня' : resolvedDay}: ${formatScheduleList(filtered)}`
            const byDay: Record<string, ScheduleEntry[]> = {}
            for (const s of filtered) { const d = s.day_of_week ?? '?'; if (!byDay[d]) byDay[d] = []; byDay[d].push(s) }
            return Object.entries(byDay).map(([day, items]) => `${day}: ${formatScheduleList(items)}`).join(' | ')
          } catch (e) { return `Расписание недоступно: ${e}` }
        }
        case 'getAttendance': {
          try {
            const data = await api.get('/attendance/')
            const items = Array.isArray(data) ? data : []
            if (!items.length) return 'Нет данных о посещаемости.'
            const total = items.length
            const present = items.filter((a: Record<string, unknown>) => a.status === 'present' || a.is_present === true).length
            const pct = Math.round((present / total) * 100)
            return `Посещаемость: ${present}/${total} (${pct}%). ${pct < 70 ? 'Внимание: низкая посещаемость!' : 'Хороший уровень.'}`
          } catch (e) { return `Посещаемость недоступна: ${e}` }
        }
        case 'getAIAnalysis': {
          try {
            const data = await api.post('/ai/analyze', {})
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `AI анализ недоступен: ${e}` }
        }
        case 'generateStudyPlan': {
          try {
            const data = await api.post('/ai/plan/generate', {
              goals: args.goals as string,
              focus_areas: (args.focus_areas as string) || '',
              duration_weeks: (args.duration_weeks as number) || 4,
            })
            navigate('/ai/plan')
            showNotification('📋 План создан')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Ошибка создания плана: ${e}` }
        }
        case 'getBonusInfo': {
          try {
            const data = await api.get('/bonuses/')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Бонусы недоступны: ${e}` }
        }
        case 'getQuizStats': {
          try {
            const data = await api.get('/quiz/stats/my')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Статистика квизов недоступна: ${e}` }
        }
        case 'getMyProfileSummary': {
          try {
            const data = await api.get('/users/me/dashboard')
            return compactForVoice(data)
          } catch (e) { return `Профиль недоступен: ${e}` }
        }
        case 'getCoursesInfo': {
          try {
            const data = await api.get('/courses/')
            return summarizeList('Курсы', data)
          } catch (e) { return `Курсы недоступны: ${e}` }
        }
        case 'getSubjectsInfo': {
          try {
            const params: Record<string, unknown> = {}
            if (args.search) params.search = args.search as string
            const data = await api.get('/subjects/', params)
            return summarizeList('Предметы', data)
          } catch (e) { return `Предметы недоступны: ${e}` }
        }
        case 'getGroupsInfo': {
          try {
            const params: Record<string, unknown> = {}
            if (args.search) params.search = args.search as string
            const data = await api.get('/groups/', params)
            return summarizeList('Группы', data)
          } catch (e) { return `Группы недоступны: ${e}` }
        }
        case 'getFacultiesInfo': {
          try {
            const data = await api.get('/faculties/')
            return summarizeList('Факультеты', data)
          } catch (e) { return `Факультеты недоступны: ${e}` }
        }
        case 'getMessagesSummary': {
          try {
            let data: unknown
            try {
              data = await api.get('/chat/enhanced')
            } catch {
              data = await api.get('/chat/')
            }
            const chats = extractItems(data) as Array<Record<string, unknown>>
            const unread = chats.reduce((sum, chat) => sum + Number(chat.unread_count || 0), 0)
            const last = chats.slice(0, 5).map((chat) => {
              const name = pickName(chat) || 'Чат'
              const lastMessage = chat.last_message && typeof chat.last_message === 'object'
                ? String((chat.last_message as Record<string, unknown>).content || '')
                : ''
              return `${name}${lastMessage ? `: ${lastMessage}` : ''}`
            }).join('; ')
            return `Чаты: ${chats.length}. Непрочитано: ${unread}. ${last || 'Последних сообщений нет.'}`
          } catch (e) { return `Сообщения недоступны: ${e}` }
        }
        case 'getNotificationsInfo': {
          try {
            const data = await api.get('/notifications/')
            return compactForVoice(data)
          } catch (e) { return `Уведомления недоступны: ${e}` }
        }
        case 'getPostsInfo': {
          try {
            const data = await api.get('/posts/')
            return summarizeList('Публикации', data)
          } catch (e) { return `Публикации недоступны: ${e}` }
        }

        // ─── STUDENT-ONLY ───
        case 'runWhatIfSimulation': {
          try {
            const data = await api.post('/smart/simulator/what-if', {
              hours_per_day: args.hours_per_day as number,
              days_until_exam: (args.days_until_exam as number) || 30,
              focus_topics: (args.focus_topics as string) || '',
            })
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Симуляция недоступна: ${e}` }
        }
        case 'getWarnings': {
          try {
            const data = await api.get('/smart/warnings/analyze')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Предупреждения недоступны: ${e}` }
        }
        case 'getRecommendations': {
          try {
            const data = await api.get('/smart/recommendations/explainable')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Рекомендации недоступны: ${e}` }
        }
        case 'getStreakInfo': {
          try {
            const data = await api.get('/smart/streak')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Стрик недоступен: ${e}` }
        }
        case 'getCognitiveState': {
          try {
            const data = await api.get('/smart/cognitive/state')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Когнитивное состояние недоступно: ${e}` }
        }

        // ─── TEACHER ───
        case 'getTeacherGroups': {
          try {
            const data = await api.get('/teacher/groups')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Группы недоступны: ${e}` }
        }
        case 'getTeacherStudents': {
          try {
            const data = await api.get('/teacher/students')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Студенты недоступны: ${e}` }
        }
        case 'getTeacherSubjects': {
          try {
            const data = await api.get('/teacher/subjects')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Предметы недоступны: ${e}` }
        }
        case 'putGrade': {
          try {
            // Find student by name first
            const students = await searchUsers(args.student_name as string)
            if (!students.length) return `Студент "${args.student_name}" не найден`
            const data = await api.post('/teacher/grades', {
              student_id: students[0].id,
              subject: (args.subject as string) || '',
              score: args.score as number,
              max_score: (args.max_score as number) || 100,
              grade_type: (args.grade_type as string) || 'current',
            })
            showNotification(`📊 Оценка: ${students[0].first_name} — ${args.score}`)
            return typeof data === 'string' ? data : `Оценка ${args.score} выставлена ${students[0].first_name} ${students[0].last_name}`
          } catch (e) { return `Ошибка выставления оценки: ${e}` }
        }
        case 'markAttendance': {
          try {
            const students = await searchUsers(args.student_name as string)
            if (!students.length) return `Студент "${args.student_name}" не найден`
            await api.post('/teacher/attendance', {
              student_id: students[0].id,
              status: args.status as string,
            })
            const statusLabel = args.status === 'present' ? 'присутствует' : 'отсутствует'
            showNotification(`✓ ${students[0].first_name}: ${statusLabel}`)
            return `${students[0].first_name} ${students[0].last_name} отмечен как ${statusLabel}`
          } catch (e) { return `Ошибка отметки: ${e}` }
        }
        case 'analyzeGroup': {
          try {
            const data = await api.post('/ai/analyze/group', {})
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Анализ группы недоступен: ${e}` }
        }
        case 'analyzeMyStudents': {
          try {
            const data = await api.post('/ai/analyze/my-students', {})
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Анализ студентов недоступен: ${e}` }
        }

        // ─── ADMIN ───
        case 'adminListUsers': {
          try {
            const params = new URLSearchParams()
            if (args.search) params.set('search', args.search as string)
            if (args.role) params.set('role', args.role as string)
            params.set('limit', '20')
            const data = await api.get(`/users/?${params.toString()}`)
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Пользователи недоступны: ${e}` }
        }
        case 'adminDashboard': {
          try {
            const data = await api.get('/admin/dashboard')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Дашборд недоступен: ${e}` }
        }
        case 'adminGetReports': {
          try {
            const data = await api.get('/admin/reports')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Жалобы недоступны: ${e}` }
        }
        case 'adminGetSettings': {
          try {
            const data = await api.get('/admin/settings')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Настройки недоступны: ${e}` }
        }
        case 'adminGetSecurity': {
          try {
            const data = await api.get('/admin/security/events')
            return typeof data === 'string' ? data : JSON.stringify(data)
          } catch (e) { return `Безопасность недоступна: ${e}` }
        }
        case 'adminCreateGroup': {
          try {
            const data = await api.post('/admin/groups', { name: args.name as string })
            showNotification(`📁 Группа "${args.name}" создана`)
            return typeof data === 'string' ? data : `Группа "${args.name}" создана`
          } catch (e) { return `Ошибка создания группы: ${e}` }
        }
        case 'adminCreateFaculty': {
          try {
            const data = await api.post('/admin/faculties', { name: args.name as string })
            showNotification(`🏛 Факультет "${args.name}" создан`)
            return typeof data === 'string' ? data : `Факультет "${args.name}" создан`
          } catch (e) { return `Ошибка создания факультета: ${e}` }
        }
        case 'adminAwardPoints': {
          try {
            const users = await searchUsers(args.user_name as string)
            if (!users.length) return `Пользователь "${args.user_name}" не найден`
            const data = await api.post('/admin/points/award', {
              user_id: users[0].id,
              points: args.points as number,
              reason: (args.reason as string) || 'Начислено через ARIA',
            })
            showNotification(`🎯 +${args.points} баллов → ${users[0].first_name}`)
            return typeof data === 'string' ? data : `Начислено ${args.points} баллов: ${users[0].first_name} ${users[0].last_name}`
          } catch (e) { return `Ошибка начисления: ${e}` }
        }
        case 'adminCreateBonus': {
          try {
            const data = await api.post('/admin/bonuses', {
              title: args.title as string,
              description: (args.description as string) || '',
              cost: args.cost as number,
            })
            showNotification(`🎁 Бонус "${args.title}" создан`)
            return typeof data === 'string' ? data : `Бонус "${args.title}" создан`
          } catch (e) { return `Ошибка создания бонуса: ${e}` }
        }

        default: return 'Неизвестный инструмент'
      }
    },
    [navigate, showNotification, searchUsers]
  )

  // ── Build role-aware instruction & tools ─────────────────────
  const userRole = user?.role ?? 'student'
  const userName = user ? `${user.first_name} ${user.last_name}` : 'Пользователь'
  const systemInstruction = useMemo(() => buildSystemInstruction(userRole, userName, lang), [userRole, userName, lang])
  const tools = useMemo(() => buildTools(userRole), [userRole])

  // ── Gemini Live ────────────────────────────────────────────
  const {
    connectionState, transcript, isListening, lastError,
    connect, disconnect, startListening, stopListening,
    sendText, interrupt, clearTranscript, isConnected,
  } = useGeminiLive({
    systemInstruction,
    model: liveModel,
    tools,
    onToolCall: handleToolCall,
  })

  // Auto-connect on mount
  useEffect(() => {
    connect()
    return () => {
      isUnmountingRef.current = true
      disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const liveModelRef = useRef(liveModel)
  useEffect(() => {
    if (liveModelRef.current === liveModel) return
    liveModelRef.current = liveModel
    setNeedsFirstClick(true)
    setIsMuted(false)
    disconnect()
    const timer = window.setTimeout(() => connect(), 200)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveModel])

  // Auto-restart listening after ARIA finishes speaking — only fires after first user click.
  // 500ms delay lets any residual speaker audio dissipate before mic opens.
  useEffect(() => {
    if (connectionState === 'ready' && !isMuted && !isListening && isConnected && !needsFirstClick) {
      const timer = setTimeout(() => startListening(), 500)
      return () => clearTimeout(timer)
    }
  }, [connectionState, isMuted, isListening, isConnected, needsFirstClick, startListening])

  // Auto-reconnect on WebSocket error (e.g. Gemini session timeout ~15 min)
  useEffect(() => {
    if (connectionState !== 'error') return
    const t = setTimeout(() => {
      if (!isUnmountingRef.current) {
        setIsMuted(false)
        // Keep needsFirstClick=false if user has already clicked once
        connect()
      }
    }, 3000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionState])

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [transcript])

  // ── Mic button handler ───────────────────────────────────────────────
  const handleMicToggle = useCallback(async () => {
    if (connectionState === 'connecting') return
    if (connectionState === 'disconnected') { connect(); return }
    if (connectionState === 'speaking') {
      interrupt()
      setIsMuted(true)
      return
    }

    if (needsFirstClick) {
      // First ever click — this user gesture unlocks AudioContext in the browser
      setNeedsFirstClick(false)
      setIsMuted(false)
      try {
        await startListening()
      } catch (e) {
        console.error('[ARIA] startListening failed on first click:', e)
        showNotification('Ошибка микрофона')
      }
      return
    }

    if (isMuted) {
      setIsMuted(false)
      // auto-listen effect restarts mic once state is 'ready'
    } else {
      setIsMuted(true)
      stopListening()
    }
  }, [connectionState, needsFirstClick, isMuted, connect, interrupt, startListening, stopListening, showNotification])

  const handleSendText = useCallback(() => {
    if (!textInput.trim() || !isConnected) return
    sendText(textInput)
    setTextInput('')
  }, [textInput, isConnected, sendText])

  const isWaveformActive = connectionState === 'listening' || connectionState === 'speaking' || connectionState === 'thinking'

  // ── Mic button style ───────────────────────────────────────
  const micBtnStyle =
    connectionState === 'connecting' ? 'bg-slate-700 opacity-40 cursor-not-allowed shadow-slate-900/50'
    : needsFirstClick && isConnected ? 'bg-emerald-600 hover:bg-emerald-500 ring-4 ring-emerald-500/40 shadow-emerald-900/50 animate-pulse'
    : isMuted ? 'bg-slate-700 hover:bg-slate-600 opacity-70 shadow-slate-900/50'
    : connectionState === 'listening' ? 'bg-blue-600 hover:bg-blue-500 ring-4 ring-blue-500/30 shadow-blue-900/50'
    : connectionState === 'speaking' ? 'bg-pink-600 hover:bg-pink-500 ring-4 ring-pink-500/30 shadow-pink-900/50'
    : connectionState === 'thinking' ? 'bg-purple-600 hover:bg-purple-500 shadow-purple-900/50'
    : connectionState === 'error' ? 'bg-red-600 hover:bg-red-500 shadow-red-900/50'
    : isConnected ? 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-900/50'
    : 'bg-slate-700 hover:bg-slate-600 shadow-slate-900/50'

  // Status label
  const statusLabel =
    needsFirstClick && isConnected
      ? (lang === 'ru' ? 'Нажмите для начала' : lang === 'kk' ? 'Бастау үшін басыңыз' : lang === 'tr' ? 'Başlamak için tıkla' : 'Tap to start')
    : isMuted
      ? (lang === 'ru' ? 'Микрофон выключен' : lang === 'kk' ? 'Микрофон өшірулі' : lang === 'tr' ? 'Mikrofon kapalı' : 'Microphone off')
      : STATE_LABELS[connectionState][lang]

  return (
    <>
      {/* ── Notification toast ── */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: 8, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -8, x: '-50%' }}
            className="fixed bottom-40 right-4 lg:bottom-24 lg:right-6 z-[300] px-4 py-2 rounded-full bg-indigo-600/95 backdrop-blur-xl text-white text-sm font-medium shadow-xl border border-indigo-400/30 pointer-events-none"
          >
            {notification}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── ARIA Panel — always visible ── */}
      <div
        className={`fixed max-lg:bottom-24 max-lg:right-4 lg:bottom-6 lg:right-6 z-[150]
          flex flex-col
          bg-black/55 backdrop-blur-[36px]
          border border-white/[0.08] rounded-[32px] shadow-[0_8px_40px_rgba(0,0,0,0.5)]
          transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden
          ${minimized
            ? 'w-14 h-14 rounded-full'
            : 'w-[min(340px,calc(100vw-2rem))] max-h-[min(500px,calc(100vh-8rem))] rounded-[28px]'
          }`}
      >
        {/* ── Header ── */}
        <div
          className={`flex items-center flex-shrink-0 cursor-pointer ${minimized ? 'h-full w-full justify-center p-0' : 'gap-3 px-4 py-3'}`}
          onClick={() => setMinimized(v => !v)}
        >
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-700
              ${connectionState === 'speaking' ? 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-[0_0_20px_rgba(168,85,247,0.4)] scale-110'
              : connectionState === 'listening' ? 'bg-gradient-to-br from-blue-500 to-cyan-500 shadow-[0_0_20px_rgba(59,130,246,0.4)] scale-110'
              : connectionState === 'thinking' ? 'bg-gradient-to-br from-fuchsia-500 to-pink-500 shadow-[0_0_20px_rgba(217,70,239,0.4)] animate-pulse'
              : 'bg-white/5 border border-white/10'}`}>
              <SparklesIcon className={`w-4 h-4 text-white/90 ${connectionState === 'thinking' ? 'animate-spin' : ''}`} />
            </div>
            <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#121420] ${STATE_DOT[connectionState]}`} />
          </div>

          {!minimized && (
            <div className="flex-1 min-w-0">
              <span className="text-white/90 font-medium tracking-widest text-sm">ARIA</span>
            </div>
          )}

          {/* Minimal Language selector */}
          {!minimized && (
            <button onClick={(e) => {
              e.stopPropagation()
              const langs: Language[] = ['ru', 'kk', 'en', 'tr']
              const nextLang = langs[(langs.indexOf(lang) + 1) % langs.length]
              setLang(nextLang)
              i18n.changeLanguage(nextLang)
            }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 focus:outline-none transition-all text-white/50 hover:text-white/90 border border-white/5">
              <GlobeAltIcon className="w-3.5 h-3.5" />
              <span className="text-[10px] font-bold tracking-wider">{LANG_LABELS[lang]}</span>
            </button>
          )}

          {/* Minimize Indicator */}
          {!minimized && (
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-white/30 transition-all flex-shrink-0">
              <ChevronDownIcon className="w-4 h-4" />
            </div>
          )}
        </div>

        {!minimized && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="flex flex-col flex-1 min-h-0">
            {/* ── Quick chips ── */}
            <div className="px-5 pb-2 flex gap-2 overflow-x-auto scrollbar-hide flex-shrink-0">
              {QUICK_CHIPS.map((chip) => (
                <button key={chip.path}
                  onClick={() => { navigate(chip.path); showNotification(`→ ${chip.path}`) }}
                  className="flex-shrink-0 h-7 px-3 rounded-full bg-white/[0.03] hover:bg-white/[0.08] text-white/50 hover:text-white/90 text-[10px] font-medium tracking-wide transition-all border border-white/[0.05]">
                  {chip.label[lang]}
                </button>
              ))}
            </div>

            {/* ── Model selector ── */}
            <div className="px-5 pb-2 grid grid-cols-2 gap-2 flex-shrink-0">
              {GEMINI_LIVE_MODELS.map((model) => {
                const activeModel = model.id === liveModel
                return (
                  <button
                    key={model.id}
                    type="button"
                    title={model.id}
                    onClick={() => selectLiveModel(model.id)}
                    className={`min-w-0 rounded-2xl border px-3 py-2 text-left transition-all ${
                      activeModel
                        ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.14)]'
                        : 'border-white/[0.06] bg-white/[0.03] text-white/45 hover:bg-white/[0.07] hover:text-white/80'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="min-w-0 flex-1 truncate text-[10px] font-black">{model.label}</span>
                      <span className={`rounded-full px-1.5 py-0.5 text-[8px] font-black uppercase ${
                        activeModel ? 'bg-cyan-300/20 text-cyan-100' : 'bg-white/5 text-white/35'
                      }`}>
                        {model.badge}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[9px] text-white/30">
                      {activeModel ? 'активна' : 'переключить'}
                    </p>
                  </button>
                )
              })}
            </div>

            {/* ── Chat history ── */}
            <div className="flex-1 overflow-y-auto px-5 py-2 space-y-4 min-h-0 scrollbar-none"
              style={{ minHeight: 180 }}>
              {transcript.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-4 py-8">
                  <div className="w-14 h-14 rounded-full bg-white/[0.02] flex items-center justify-center">
                    <SparklesIcon className="w-6 h-6 text-white/20" />
                  </div>
                  <p className="text-white/30 text-[11px] text-center leading-relaxed font-medium tracking-wide max-w-[200px]">
                    {needsFirstClick && isConnected
                      ? (lang === 'ru' ? 'Нажмите начать'
                         : lang === 'kk' ? 'Бастау үшін басыңыз'
                         : lang === 'tr' ? 'Başlamak için tıkla'
                         : 'Tap to start')
                      : lang === 'ru' ? 'Готов слушать'
                       : lang === 'kk' ? 'Тыңдауға дайын'
                       : lang === 'tr' ? 'Dinlemeye hazır'
                       : 'Ready to listen'}
                  </p>
                </div>
              ) : (
                transcript.map((entry, i) => (
                  <motion.div key={i}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    className={`flex flex-col gap-1.5 ${entry.role === 'user' ? 'items-end' : 'items-start'}`}>
                    
                    {/* Bubble */}
                    <div className={`px-4 py-2.5 rounded-[20px] text-[13px] leading-relaxed max-w-[85%]
                      ${entry.role === 'user'
                        ? 'bg-white/10 text-white rounded-br-[8px] backdrop-blur-md'
                        : 'bg-indigo-500/10 text-indigo-100 rounded-bl-[8px] backdrop-blur-md border border-indigo-500/20'}`}>
                      {entry.text}
                    </div>
                  </motion.div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* ── Status bar + waveform ── */}
            <div className="px-5 pb-5 pt-3 mt-auto">
              <div className={`rounded-[24px] p-1.5 flex items-center gap-3 transition-all duration-500
                ${connectionState === 'error' ? 'bg-red-500/10 border border-red-500/20'
                  : connectionState === 'listening' ? 'bg-blue-500/10 border border-blue-500/20 shadow-[0_0_30px_rgba(59,130,246,0.1)]'
                  : connectionState === 'speaking' ? 'bg-indigo-500/10 border border-indigo-500/20 shadow-[0_0_30px_rgba(99,102,241,0.1)]'
                  : connectionState === 'thinking' ? 'bg-fuchsia-500/10 border border-fuchsia-500/20'
                  : 'bg-white/[0.03] border border-white/[0.05]'}`}>

                {connectionState === 'error' ? (
                  <div className="flex items-center gap-3 pl-3 flex-1 min-w-0">
                    <ExclamationCircleIcon className="w-4 h-4 text-red-400 flex-shrink-0" />
                    <p className="text-red-400/80 text-[11px] truncate">{lastError || 'Ошибка соединения'}</p>
                  </div>
                ) : (
                  <div className="flex-1 min-w-0 pl-1 h-8 flex items-center">
                    {!isWaveformActive || isMuted ? (
                       <span className="text-white/30 text-[10px] uppercase tracking-widest pl-3 font-semibold">{statusLabel}</span>
                    ) : (
                       <Waveform active={isWaveformActive && !isMuted} state={connectionState} />
                    )}
                  </div>
                )}

                <motion.button
                  whileHover={connectionState !== 'connecting' ? { scale: 1.05 } : {}}
                  whileTap={connectionState !== 'connecting' ? { scale: 0.95 } : {}}
                  onClick={connectionState === 'error' ? () => connect() : handleMicToggle}
                  disabled={connectionState === 'connecting'}
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-white shadow-lg flex-shrink-0 transition-all duration-500 ${micBtnStyle}`}>
                  {connectionState === 'error' ? (
                    <ArrowPathIcon className="w-5 h-5" />
                  ) : connectionState === 'connecting' ? (
                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }}>
                      <ArrowPathIcon className="w-5 h-5" />
                    </motion.div>
                  ) : needsFirstClick && isConnected ? (
                    <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                  ) : connectionState === 'speaking' ? (
                    <SpeakerWaveIcon className="w-5 h-5" />
                  ) : connectionState === 'thinking' ? (
                    <SparklesIcon className="w-5 h-5 animate-pulse" />
                  ) : isMuted ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <line x1="1" y1="1" x2="23" y2="23" strokeLinecap="round" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 9v3a3 3 0 005.12 2.12M15 9.34V4a3 3 0 00-5.94-.6M17.73 17.73A10.91 10.91 0 0112 19c-5.52 0-10-4.48-10-10 0-1.95.56-3.77 1.52-5.31M19.07 4.93A10 10 0 0122 12c0 1.58-.37 3.07-1.03 4.39" />
                    </svg>
                  ) : isListening ? (
                    <MicrophoneIcon className="w-5 h-5 animate-pulse" />
                  ) : (
                    <MicrophoneIcon className="w-5 h-5" />
                  )}
                </motion.button>
              </div>

              {/* ── Hidden / Minimal Text input ── */}
              <div className="mt-3 flex gap-2 w-full">
                <input
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSendText()}
                  placeholder={lang === 'ru' ? 'Текст...' : lang === 'kk' ? 'Мәтін...' : lang === 'tr' ? 'Metin...' : 'Text...'}
                  className="flex-1 bg-transparent border-b border-white/10 px-1 py-1 text-xs text-white placeholder-white/20 focus:outline-none focus:border-white/40 transition-all font-medium"
                />
                <button onClick={handleSendText} disabled={!textInput.trim() || !isConnected}
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent flex items-center justify-center text-white/70 transition-all">
                  <PaperAirplaneIcon className="w-3.5 h-3.5" />
                </button>
                {transcript.length > 0 && (
                  <button onClick={clearTranscript}
                    className="w-7 h-7 rounded-lg hover:bg-white/5 flex items-center justify-center text-white/30 hover:text-white/60 transition-all">
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </>
  )
}


