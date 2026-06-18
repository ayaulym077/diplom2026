import { useState, useEffect, useMemo, type ComponentType } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, Button, EduAILoader } from '@/components/ui'
import { aiService } from '@/services/aiService'
import {
  nextLevelAIService,
  type BossBattleSession,
  type DebateSession,
  type NextLevelOverview,
  type PanicModeResponse,
  type SOSResponse,
} from '@/services/nextLevelAIService'
import api from '@/services/api'
import { repairMojibake } from '@/runtimeLocalization'
import { toast } from 'react-hot-toast'
import {
  DEFAULT_GEMINI_LIVE_MODEL,
  useGeminiLive,
  type ConnectionState,
  type TranscriptEntry,
} from '@/components/VoiceAssistant/useGeminiLive'
import {
  CheckCircleIcon, ClockIcon, PlayIcon, LinkIcon,
  ArrowPathIcon, SparklesIcon, DocumentTextIcon,
  BookOpenIcon, AcademicCapIcon, ChartBarIcon,
  FireIcon, ExclamationTriangleIcon, ChevronDownIcon,
  BoltIcon, CpuChipIcon, MapIcon, MicrophoneIcon,
  UserCircleIcon, BellAlertIcon, TrophyIcon,
  XMarkIcon, ArrowsPointingOutIcon,
} from '@heroicons/react/24/outline'

interface PlanStep {
  id: number; order: number; title: string; description: string
  action_type: string; duration_minutes: number
  resource_url?: string | null; status: string; deadline?: string | null
}
interface Plan {
  id: number; title: string; description?: string | null
  status: string; progress: number; is_ai_generated: boolean
  start_date?: string | null; end_date?: string | null
  steps: PlanStep[]; created_at: string
}
interface GradeItem {
  subject_id: number; subject_name: string
  topic_id?: number | null; topic_name?: string | null
  score: number; max_score: number
}
interface TopicProgress {
  topic_id: number | null; topic_name: string; subject: string
  avg: number; count: number; isWeak: boolean
}
interface ExternalCourse {
  id: number
  title: string
  platform?: string | null
  url: string
  description?: string | null
  category?: string | null
  level?: string | null
  difficulty?: string | null
  topics?: string[] | null
}

/* ── TopicProgressSection: real grade-based topic progress ── */
function TopicProgressSection() {
  const [bySubject, setBySubject] = useState<Record<string, TopicProgress[]>>({})
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    api.get<GradeItem[]>('/grades/')
      .then(data => {
        const grades = Array.isArray(data) ? data : []
        // Group by subject → topic
        const map: Record<string, Record<string, { scores: number[]; tid: number | null }>> = {}
        for (const g of grades) {
          const subj = g.subject_name || `Предмет ${g.subject_id}`
          const topicKey = g.topic_id ? `t:${g.topic_id}` : `s:${g.subject_id}`
          if (!map[subj]) map[subj] = {}
          if (!map[subj][topicKey]) map[subj][topicKey] = { scores: [], tid: g.topic_id ?? null }
          map[subj][topicKey].scores.push((g.score / (g.max_score || 100)) * 100)
        }
        const result: Record<string, TopicProgress[]> = {}
        for (const [subj, topics] of Object.entries(map)) {
          result[subj] = Object.entries(topics).map(([key, { scores, tid }]) => {
            const topicLabel = grades.find(g => g.topic_id != null && `t:${g.topic_id}` === key)?.topic_name
              ?? (key.startsWith('s:') ? 'Без темы' : key.replace('t:', ''))
            const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
            return { topic_id: tid, topic_name: topicLabel !== 'topic_not_set' ? topicLabel : 'Без темы', subject: subj, avg, count: scores.length, isWeak: avg < 65 }
          }).sort((a, b) => a.avg - b.avg)
        }
        setBySubject(result)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return null
  const entries = Object.entries(bySubject)
  if (!entries.length) return null
  const allTopics = entries.flatMap(([, ts]) => ts)
  const weakCount = allTopics.filter(t => t.isWeak).length
  const avgScore = Math.round(allTopics.reduce((sum, t) => sum + t.avg, 0) / Math.max(allTopics.length, 1))

  return (
    <section className="rounded-2xl border border-gray-200/80 bg-white/55 p-3 shadow-sm dark:border-white/10 dark:bg-white/[0.025]">
      <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(v => !v)}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10">
          <ChartBarIcon className="h-5 w-5 text-indigo-500" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-black text-gray-900 dark:text-white">Основание плана</span>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-500 dark:bg-white/10 dark:text-gray-400">
              {open ? 'сводка' : 'скрыто'}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
            {entries.length} предметов · {allTopics.length} тем · средний балл {avgScore}
          </p>
        </div>
        {weakCount > 0 && <span className="rounded-lg bg-red-500/10 px-2 py-1 text-xs font-black text-red-500">{weakCount} слабых</span>}
        <ChevronDownIcon className={`h-4 w-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {entries.map(([subj, topics]) => {
            const subjectAvg = Math.round(topics.reduce((sum, t) => sum + t.avg, 0) / Math.max(topics.length, 1))
            const weakTopics = topics.filter(t => t.isWeak).slice(0, 3)
            const weakest = topics[0]
            const weakestAvg = weakest?.avg ?? 0

            return (
              <div key={subj} className="rounded-xl border border-gray-200 bg-gray-50/70 p-3 dark:border-white/10 dark:bg-black/20">
                <div className="mb-2 flex items-center gap-2">
                  <AcademicCapIcon className="w-3.5 h-3.5 text-primary-500" />
                  <span className="min-w-0 flex-1 truncate text-xs font-black uppercase tracking-wider text-gray-600 dark:text-gray-300">{subj}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-gray-500 dark:bg-white/5">{topics.length}</span>
                  <span className={`text-xs font-black ${subjectAvg >= 80 ? 'text-emerald-600' : subjectAvg >= 65 ? 'text-blue-600' : 'text-red-600'}`}>{subjectAvg}</span>
                </div>
                <div className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg border border-gray-200/70 bg-white px-3 py-2 dark:border-white/5 dark:bg-white/[0.03]">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-gray-700 dark:text-gray-300">
                      Самая слабая: {weakest?.topic_name ?? 'нет данных'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-gray-400">
                      {weakTopics.length} слабых · {topics.length - weakTopics.length} стабильных
                    </p>
                  </div>
                  <span className={`text-sm font-black ${weakestAvg >= 80 ? 'text-emerald-600' : weakestAvg >= 65 ? 'text-blue-600' : 'text-red-600'}`}>
                    {weakest?.avg ?? '-'}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {weakTopics.length > 0 ? weakTopics.map(t => (
                    <span key={`${t.topic_id}-${t.topic_name}`} className="max-w-full truncate rounded-lg bg-red-500/10 px-2 py-1 text-[10px] font-bold text-red-500">
                      {t.topic_name} · {t.avg}
                    </span>
                  )) : (
                    <span className="rounded-lg bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-500">
                      критичных тем нет
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

// Parse topic/subject from step
function parseStep(s: PlanStep) {
  const topicRe = /(?:теори[юи]|теме|по теме|тему)[:\s]+([^.]+)/i
  const subjectRe = /предмет[уе]?\s*[«"']([^»"']+)[»"']/i
  const weekRe = /(?:нед[еёе]л[яьи]|week)\s*(\d+)/i
  const t = s.title.match(topicRe) || s.description.match(topicRe)
  const sub = s.description.match(subjectRe)
  const w = s.description.match(weekRe) || s.title.match(weekRe)
  return {
    topic: t?.[1]?.trim() ?? null,
    subject: sub?.[1]?.trim() ?? null,
    week: w ? parseInt(w[1]) : null,
  }
}

const ACTIONS: Record<string, { label: string; color: string; dot: string }> = {
  review:   { label: 'Повторение', color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400',    dot: 'bg-amber-400' },
  practice: { label: 'Практика',   color: 'text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400',    dot: 'bg-green-400' },
  study:    { label: 'Учёба',      color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400',         dot: 'bg-blue-400' },
  test:     { label: 'Тест',       color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20 dark:text-purple-400', dot: 'bg-purple-400' },
  project:  { label: 'Проект',     color: 'text-pink-600 bg-pink-50 dark:bg-pink-900/20 dark:text-pink-400',         dot: 'bg-pink-400' },
}

function fmtMins(m: number) {
  return m >= 60 ? `${Math.floor(m / 60)}ч ${m % 60 > 0 ? m % 60 + 'м' : ''}` : `${m}м`
}

type StepResource = { url: string; label: string; title: string }

const COURSE_FALLBACKS: Array<{ keywords: string[]; query: string; title: string }> = [
  { keywords: ['python', 'питон', 'программирование', 'функции', 'словари', 'списки', 'циклы', 'ооп'], query: 'Python программирование', title: 'Курс по Python' },
  { keywords: ['алгоритм', 'структур', 'дерев', 'граф', 'очеред', 'стек', 'сортиров'], query: 'алгоритмы и структуры данных', title: 'Курс по алгоритмам' },
  { keywords: ['fastapi', 'api', 'http', 'rest', 'backend'], query: 'FastAPI REST API', title: 'Курс по backend' },
  { keywords: ['react', 'frontend', 'javascript', 'css', 'html', 'web', 'веб'], query: 'React frontend JavaScript', title: 'Курс по веб-разработке' },
  { keywords: ['sql', 'база', 'данных', 'database'], query: 'SQL базы данных', title: 'Курс по базам данных' },
  { keywords: ['сети', 'wi-fi', 'маршрутизация', 'tcp', 'ip'], query: 'компьютерные сети', title: 'Курс по компьютерным сетям' },
  { keywords: ['безопас', 'крипто', 'xss', 'sql-инъек', 'защита'], query: 'информационная безопасность', title: 'Курс по безопасности' },
]

function normalizeResourceText(value?: string | null) {
  return repairMojibake(value || '').toLowerCase()
}

function getStepResource(step: PlanStep, courses: ExternalCourse[]): StepResource | null {
  if (step.resource_url) {
    return { url: step.resource_url, label: 'Материал', title: 'Материал шага' }
  }

  const meta = parseStep(step)
  const haystack = normalizeResourceText([
    step.title,
    step.description,
    meta.topic,
    meta.subject,
  ].filter(Boolean).join(' '))

  const course = courses.find((item) => {
    if (!item.url) return false
    const courseText = normalizeResourceText([
      item.title,
      item.description,
      item.category,
      item.level,
      item.difficulty,
      item.platform,
      ...(item.topics || []),
    ].filter(Boolean).join(' '))
    const tokens = courseText
      .split(/[^\p{L}\p{N}+#.-]+/u)
      .filter(token => token.length >= 4 && !['курс', 'course', 'урок', 'обучение'].includes(token))
    return tokens.some(token => haystack.includes(token))
  })

  if (course?.url) {
    return {
      url: course.url,
      label: course.platform ? `Курс: ${course.platform}` : 'Курс',
      title: repairMojibake(course.title),
    }
  }

  const fallback = COURSE_FALLBACKS.find(item => item.keywords.some(keyword => haystack.includes(keyword)))
  const query = fallback?.query || repairMojibake(meta.topic || meta.subject || 'онлайн курс')
  return {
    url: `https://stepik.org/catalog/search?query=${encodeURIComponent(query)}`,
    label: 'Курс',
    title: fallback?.title || 'Найти онлайн-курс',
  }
}

type RecoveryStageKey = 'micro' | 'practice' | 'test' | 'repeat' | 'checkpoint'

const RECOVERY_STAGES: Array<{ key: RecoveryStageKey; label: string; short: string; tone: string }> = [
  { key: 'micro', label: 'Микроурок', short: 'понять пробел', tone: 'from-sky-500/20 to-indigo-500/10 border-sky-500/20 text-sky-500' },
  { key: 'practice', label: 'Практика', short: 'закрепить', tone: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/20 text-emerald-500' },
  { key: 'test', label: 'Мини-тест', short: 'проверить', tone: 'from-violet-500/20 to-purple-500/10 border-violet-500/20 text-violet-500' },
  { key: 'repeat', label: 'Повтор 3 дня', short: 'не забыть', tone: 'from-amber-500/20 to-orange-500/10 border-amber-500/20 text-amber-500' },
  { key: 'checkpoint', label: 'Контроль', short: 'поднять балл', tone: 'from-rose-500/20 to-red-500/10 border-rose-500/20 text-rose-500' },
]

function getRecoveryStage(step: PlanStep): RecoveryStageKey {
  const text = `${step.title} ${step.description}`.toLowerCase()
  if (text.includes('контроль')) return 'checkpoint'
  if (text.includes('повтор через 3') || text.includes('через 3 дня')) return 'repeat'
  if (text.includes('мини-тест') || text.includes('самопровер') || step.action_type === 'test') return 'test'
  if (text.includes('практи') || step.action_type === 'practice') return 'practice'
  return 'micro'
}

export function RecoveryRoutePanel({ plan }: { plan: Plan }) {
  const ordered = [...plan.steps].sort((a, b) => a.order - b.order)
  const nextStep = ordered.find(step => step.status !== 'completed') ?? ordered[0]
  const nextMeta = nextStep ? parseStep(nextStep) : null
  const nextStage = nextStep ? RECOVERY_STAGES.find(stage => stage.key === getRecoveryStage(nextStep)) : null
  const topicNames = Array.from(new Set(ordered.map(step => parseStep(step).topic).filter(Boolean) as string[]))
  const routeProgress = RECOVERY_STAGES.map(stage => {
    const steps = ordered.filter(step => getRecoveryStage(step) === stage.key)
    const done = steps.filter(step => step.status === 'completed').length
    return { ...stage, total: steps.length, done }
  })

  return (
    <Card className="p-4 overflow-hidden">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[330px_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-500/10">
              <SparklesIcon className="h-5 w-5 text-primary-500" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-black text-gray-900 dark:text-white">Маршрут восстановления</h2>
              <p className="truncate text-xs text-gray-500 dark:text-gray-400">слабая тема → практика → тест → повтор → контроль</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-primary-500/20 bg-primary-500/10 p-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-primary-500">Ближайшее действие</p>
            <p className="mt-1 line-clamp-2 text-sm font-black text-gray-900 dark:text-white">
              {nextStep?.title ?? 'Все шаги завершены'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {nextStage && <span className="rounded-lg bg-white/60 px-2 py-1 text-[10px] font-bold text-gray-600 dark:bg-white/10 dark:text-gray-300">{nextStage.label}</span>}
              {nextMeta?.topic && <span className="max-w-full truncate rounded-lg bg-indigo-500/10 px-2 py-1 text-[10px] font-bold text-indigo-500">{nextMeta.topic}</span>}
              {nextStep?.deadline && <span className="rounded-lg bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-500">до {new Date(nextStep.deadline).toLocaleDateString('ru-RU')}</span>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
            {routeProgress.map(stage => {
              const pct = stage.total ? Math.round(stage.done / stage.total * 100) : 0
              return (
                <div key={stage.key} className={`rounded-xl border bg-gradient-to-br p-3 ${stage.tone}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-black text-gray-900 dark:text-white">{stage.label}</span>
                    <span className="text-xs font-black">{stage.done}/{stage.total}</span>
                  </div>
                  <p className="mt-1 truncate text-[10px] font-semibold text-gray-500 dark:text-gray-400">{stage.short}</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-200/80 dark:bg-white/10">
                    <div className="h-full rounded-full bg-current" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="rounded-xl border border-gray-200/80 bg-gray-50/80 p-3 dark:border-white/10 dark:bg-white/[0.03]">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">Почему это новое</p>
            <div className="mt-2 space-y-2 text-xs font-medium text-gray-600 dark:text-gray-300">
              <p>План ведёт тему до контрольной точки, а не просто даёт курс.</p>
              <p>Повтор через 3 дня встроен в маршрут, чтобы оценка не проседала снова.</p>
              <p>{topicNames.length ? `${topicNames.length} тем в фокусе` : 'Фокус появится после генерации нового маршрута'}.</p>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}

export function StudySprintCoach({ plan, onToggle, courses }: { plan: Plan; onToggle: (id: number, s: string) => void; courses: ExternalCourse[] }) {
  const ordered = [...plan.steps].sort((a, b) => a.order - b.order)
  const activeSteps = ordered.filter(step => step.status === 'in_progress')
  const queuedSteps = ordered.filter(step => step.status !== 'completed' && step.status !== 'in_progress')
  const sprint = [...activeSteps, ...queuedSteps].slice(0, 3)
  const nextStep = sprint[0]
  const nextMeta = nextStep ? parseStep(nextStep) : null
  const nextResource = nextStep ? getStepResource(nextStep, courses) : null
  const completed = ordered.filter(step => step.status === 'completed').length
  const remaining = Math.max(ordered.length - completed, 0)
  const minutes = sprint.reduce((sum, step) => sum + Math.max(step.duration_minutes || 0, 15), 0)
  const focusTopics = Array.from(new Set(sprint.map(step => parseStep(step).topic).filter(Boolean) as string[]))
  const stageStats = RECOVERY_STAGES.map(stage => {
    const steps = ordered.filter(step => getRecoveryStage(step) === stage.key)
    return {
      ...stage,
      total: steps.length,
      done: steps.filter(step => step.status === 'completed').length,
    }
  })

  const quickPlan = [
    { label: '1. Понять', text: '5 минут: выписать пробел и правило темы.' },
    { label: '2. Закрепить', text: '20 минут: решить короткую практику без подсказок.' },
    { label: '3. Проверить', text: '5 минут: объяснить ответ самому себе.' },
  ]

  return (
    <Card className="overflow-hidden p-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]">
        <div className="min-w-0">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-500/10">
              <SparklesIcon className="h-5 w-5 text-primary-500" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-gray-900 dark:text-white">Спринт подтягивания</h2>
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-black text-gray-500 dark:bg-white/10 dark:text-gray-300">
                  {remaining} шагов осталось
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                EduAI выбирает ближайшие шаги из вашего плана и превращает их в короткую работу на сегодня.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-primary-500/20 bg-primary-500/10 p-4">
            <p className="text-[11px] font-black uppercase tracking-widest text-primary-500">Следующее действие</p>
            <p className="mt-2 break-words text-base font-black leading-snug text-gray-900 dark:text-white">
              {nextStep?.title ?? 'Все шаги выполнены'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {nextMeta?.topic && (
                <span className="max-w-full truncate rounded-lg bg-indigo-500/10 px-2 py-1 text-xs font-bold text-indigo-500">
                  {nextMeta.topic}
                </span>
              )}
              {nextMeta?.subject && (
                <span className="rounded-lg bg-white/60 px-2 py-1 text-xs font-bold text-gray-600 dark:bg-white/10 dark:text-gray-300">
                  {nextMeta.subject}
                </span>
              )}
              <span className="rounded-lg bg-emerald-500/10 px-2 py-1 text-xs font-bold text-emerald-500">
                {minutes > 0 ? fmtMins(minutes) : '15м'} на сегодня
              </span>
              {nextResource && (
                <a
                  href={nextResource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={nextResource.title}
                  className="inline-flex max-w-full items-center gap-1 rounded-lg bg-blue-500/10 px-2 py-1 text-xs font-bold text-blue-500 transition-colors hover:bg-blue-500/20"
                >
                  <LinkIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{nextResource.label}</span>
                </a>
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-2 md:grid-cols-3">
            {quickPlan.map(item => (
              <div key={item.label} className="rounded-xl border border-gray-200/80 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-xs font-black text-gray-900 dark:text-white">{item.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{item.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 overflow-hidden">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-5">
            {stageStats.map(stage => {
              const pct = stage.total ? Math.round((stage.done / stage.total) * 100) : 0
              return (
                <div key={stage.key} className={`min-w-0 rounded-xl border bg-gradient-to-br p-3 ${stage.tone}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-black text-gray-900 dark:text-white">{stage.label}</span>
                    <span className="text-xs font-black">{stage.done}/{stage.total}</span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-200/80 dark:bg-white/10">
                    <div className="h-full rounded-full bg-current" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-3 space-y-2">
            {sprint.length > 0 ? sprint.map((step, index) => {
              const meta = parseStep(step)
              const inProgress = step.status === 'in_progress'
              const act = ACTIONS[step.action_type] ?? { label: step.action_type, color: 'text-gray-600 bg-gray-50', dot: 'bg-gray-400' }
              const resource = getStepResource(step, courses)
              return (
                <div key={step.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-gray-200/80 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.03] sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${inProgress ? 'bg-blue-500/10 text-blue-500' : 'bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-300'}`}>
                    {index + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="min-w-0 flex-1 break-words text-sm font-black text-gray-900 dark:text-white">{step.title}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${act.color}`}>{act.label}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 break-words text-xs text-gray-500 dark:text-gray-400">
                      {meta.topic || meta.subject || 'Шаг индивидуального плана'} · {fmtMins(Math.max(step.duration_minutes || 0, 15))}
                    </p>
                    {resource && (
                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={resource.title}
                        className="mt-2 inline-flex max-w-full items-center gap-1 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-500 transition-colors hover:bg-blue-500/20"
                      >
                        <LinkIcon className="h-3 w-3 shrink-0" />
                        <span className="truncate">{resource.label}</span>
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggle(step.id, step.status)}
                    className={`col-span-2 rounded-lg px-3 py-2 text-xs font-black transition-colors sm:col-span-1 ${
                      inProgress
                        ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                        : 'bg-primary-500/10 text-primary-500 hover:bg-primary-500 hover:text-white'
                    }`}
                  >
                    {inProgress ? 'Завершить' : 'Начать'}
                  </button>
                </div>
              )
            }) : (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm font-bold text-emerald-500">
                План закрыт. Можно сгенерировать новый маршрут или перейти к более сложным темам.
              </div>
            )}
          </div>

          <div className="rounded-xl border border-gray-200/80 bg-gray-50/80 p-3 dark:border-white/10 dark:bg-white/[0.03]">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">Почему это помогает</p>
            <p className="mt-2 break-words text-xs font-medium leading-relaxed text-gray-600 dark:text-gray-300">
              Система не просто показывает курс: она ведет слабую тему через короткий урок, практику, проверку и повтор.
              {focusTopics.length > 0 ? ` Сейчас в фокусе: ${focusTopics.slice(0, 3).join(', ')}.` : ' Фокус появится после генерации шагов по темам.'}
            </p>
          </div>
        </div>
      </div>
    </Card>
  )
}

function StepRow({ step, idx, onToggle, courses }: { step: PlanStep; idx: number; onToggle: (id: number, s: string) => void; courses: ExternalCourse[] }) {
  const { topic, subject, week } = parseStep(step)
  const act = ACTIONS[step.action_type] ?? { label: step.action_type, color: 'text-gray-600 bg-gray-50', dot: 'bg-gray-400' }
  const done = step.status === 'completed'
  const wip = step.status === 'in_progress'
  const Icon = done ? CheckCircleIcon : wip ? PlayIcon : ClockIcon
  const iconC = done ? 'text-emerald-500' : wip ? 'text-blue-500' : 'text-gray-300 dark:text-gray-600'
  const hasTopic = !!topic
  const resource = getStepResource(step, courses)

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.05 }}
      className={`relative flex min-w-0 gap-4 overflow-hidden p-4 rounded-2xl border transition-all group ${
        done ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/40' :
        wip  ? 'bg-blue-50/50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800/40 shadow-sm' :
               'bg-white dark:bg-white/[0.03] border-gray-200 dark:border-white/10 hover:border-primary-300 dark:hover:border-primary-700'
      }`}
    >
      {/* Left: step indicator */}
      <div className="flex flex-col items-center gap-1 shrink-0">
        <button
          onClick={() => onToggle(step.id, step.status)}
          disabled={done}
          title={done ? 'Шаг завершён' : wip ? 'Завершить шаг' : 'Начать шаг'}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform bg-white dark:bg-dark-100 shadow-sm border border-gray-200 dark:border-gray-700 ${
            done ? 'cursor-default' : 'hover:scale-110'
          }`}
        >
          <Icon className={`w-5 h-5 ${iconC}`} />
        </button>
        <span className="text-[9px] font-black text-gray-300 dark:text-gray-600 tracking-wider">#{step.order}</span>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Tags row */}
        <div className="flex flex-wrap gap-1.5 mb-2">
          {hasTopic ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700">
              <BookOpenIcon className="w-2.5 h-2.5" />
              Тема: {topic}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300 border border-teal-200 dark:border-teal-700">
              <AcademicCapIcon className="w-2.5 h-2.5" />
              Курс
            </span>
          )}
          {subject && (
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400">
              {subject}
            </span>
          )}
          {week && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-900/20 dark:text-violet-400">
              Нед. {week}
            </span>
          )}
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${act.color}`}>{act.label}</span>
        </div>

        {/* Title */}
        <h3 className={`mb-1 break-words text-sm font-semibold ${done ? 'line-through text-gray-400' : 'text-gray-900 dark:text-white'}`}>
          {step.title}
        </h3>
        <p className="mb-2 break-words text-xs leading-relaxed text-gray-500 dark:text-gray-400">{step.description}</p>

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-2">
          {step.duration_minutes > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] text-gray-400 bg-gray-50 dark:bg-white/5 px-2 py-0.5 rounded-full border border-gray-200 dark:border-white/10">
              <ClockIcon className="w-3 h-3" /> {fmtMins(step.duration_minutes)}
            </span>
          )}
          {step.deadline && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-orange-600 bg-orange-50 dark:bg-orange-900/20 px-2 py-0.5 rounded-full">
              <ExclamationTriangleIcon className="w-3 h-3" /> до {new Date(step.deadline).toLocaleDateString('ru-RU')}
            </span>
          )}
          {resource && (
            <a href={resource.url} target="_blank" rel="noopener noreferrer" title={resource.title}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-2 py-0.5 rounded-full hover:bg-blue-100 transition-colors">
              <LinkIcon className="w-3 h-3" /> {resource.label}
            </a>
          )}
        </div>
      </div>

      {/* WIP glow */}
      {wip && (
        <div className="absolute right-3 top-3">
          <span className="flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
          </span>
        </div>
      )}
    </motion.div>
  )
}

// Group steps by subject/topic cluster
function groupSteps(steps: PlanStep[]) {
  const groups: Record<string, PlanStep[]> = {}
  for (const s of steps) {
    const { subject, topic } = parseStep(s)
    const key = subject ?? (topic ? 'Темы силлабуса' : 'Общие шаги')
    if (!groups[key]) groups[key] = []
    groups[key].push(s)
  }
  return groups
}

type NextLevelIdea = {
  id: 'panic' | 'boss' | 'map' | 'debate' | 'twin' | 'sos'
  title: string
  tag: string
  description: string
  steps: string[]
  Icon: ComponentType<{ className?: string }>
  accent: string
}

const NEXT_LEVEL_IDEAS: NextLevelIdea[] = [
  {
    id: 'panic',
    title: 'Режим антипаники',
    tag: 'Поведенческий AI',
    Icon: CpuChipIcon,
    accent: 'from-violet-500 to-fuchsia-500',
    description: 'AI замечает паника-паттерн: частые возвраты к одному месту, резкий темп чтения, ночные сессии. Затем сжимает тему до ключевых точек и вопросов, которые точно нужно закрыть.',
    steps: [
      'AI замечает: студент 4-й раз перечитывает один абзац.',
      'Включается режим АНТИПАНИКА: только топ-5 вопросов экзамена.',
      'После сессии появляется отчет: что было критично и что уже выучено.',
    ],
  },
  {
    id: 'boss',
    title: 'Сразись с Боссом',
    tag: 'Геймификация',
    Icon: TrophyIcon,
    accent: 'from-purple-500 to-indigo-500',
    description: 'Тест превращается в бой: AI-Босс получает HP-бар, а каждый ответ студента меняет ход сражения. Ошибка сразу возвращается как контратака с объяснением.',
    steps: [
      'Студент выбирает тему, появляется Босс с 100 HP.',
      'Правильный ответ снимает 20 HP, неправильный открывает разбор ошибки.',
      'Победа засчитывает тему и сохраняет статистику боя.',
    ],
  },
  {
    id: 'map',
    title: 'Где ты падаешь',
    tag: 'Аналитика',
    Icon: MapIcon,
    accent: 'from-fuchsia-500 to-rose-500',
    description: 'Все ошибки собираются в карту: по темам, неделям и повторяемым ситуациям. AI показывает не просто низкий балл, а место, где студент стабильно теряет контроль.',
    steps: [
      'AI собирает все ошибки за месяц.',
      'Строит тепловую карту: где провалы концентрируются.',
      'Генерирует рецепт исправления под конкретный паттерн.',
    ],
  },
  {
    id: 'debate',
    title: 'Спорь с AI',
    tag: 'Диалоговый AI',
    Icon: MicrophoneIcon,
    accent: 'from-indigo-500 to-violet-500',
    description: 'Студент объясняет тему голосом или текстом, а AI играет роль скептика. Если тезис нельзя защитить под вопросами, значит тема еще не понята.',
    steps: [
      'Студент пишет или говорит объяснение темы.',
      'AI задает 3 каверзных вопроса-контраргумента.',
      'Система дает оценку понимания и список мест для доработки.',
    ],
  },
  {
    id: 'twin',
    title: 'Твой двойник',
    tag: 'Предиктивный AI',
    Icon: UserCircleIcon,
    accent: 'from-violet-500 to-sky-500',
    description: 'AI строит учебный профиль: сильные стороны, слабые зоны, темп и пики энергии. Затем показывает два прогноза: если продолжить так и если исправить маршрут.',
    steps: [
      'AI строит профиль за 2 недели наблюдения.',
      'Показывает два пути: текущий и исправленный.',
      'Каждую неделю обновляет прогноз и риск по темам.',
    ],
  },
  {
    id: 'sos',
    title: 'Тревога за 2 недели',
    tag: 'Ранняя интервенция',
    Icon: BellAlertIcon,
    accent: 'from-rose-500 to-violet-500',
    description: 'AI предсказывает провал до того, как он произошел: активность, время сессий, динамика ошибок и оценки превращаются в понятный сигнал студенту и преподавателю.',
    steps: [
      'AI мониторит 12 поведенческих сигналов.',
      'Порог риска превышен: уведомление студенту и куратору.',
      'Система выдает готовый план восстановления на 7 дней.',
    ],
  },
]

function NextLevelEduAISection() {
  const [openId, setOpenId] = useState<NextLevelIdea['id']>('map')
  const [focusId, setFocusId] = useState<NextLevelIdea['id'] | null>(null)
  const [overview, setOverview] = useState<NextLevelOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [panic, setPanic] = useState<PanicModeResponse | null>(null)
  const [boss, setBoss] = useState<BossBattleSession | null>(null)
  const [debate, setDebate] = useState<DebateSession | null>(null)
  const [sos, setSos] = useState<SOSResponse | null>(null)
  const [thesis, setThesis] = useState('')
  const [debateAnswer, setDebateAnswer] = useState('')
  const [panicAnswers, setPanicAnswers] = useState<string[]>(['', '', ''])
  const [bossText, setBossText] = useState('')
  const [activeBossNodeId, setActiveBossNodeId] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    nextLevelAIService.overview()
      .then(data => {
        if (mounted) setOverview(data)
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false)
      })

    nextLevelAIService.recordEvents([
      { event_type: 'plan_view', source: 'individual_plan', page_url: '/ai/plan' },
    ]).catch(() => {})

    return () => { mounted = false }
  }, [])

  const target = overview?.primary_topic
  const topic = target?.topic || 'слабая тема'
  const subject = target?.subject || 'предмет'

  function toggleIdea(id: NextLevelIdea['id']) {
    setOpenId(current => current === id ? id : id)
    nextLevelAIService.recordEvents([
      { event_type: 'next_level_card_open', source: 'individual_plan', page_url: '/ai/plan', metadata: { module: id } },
    ]).catch(() => {})
  }

  async function runAction<T>(key: string, action: () => Promise<T>, onSuccess: (data: T) => void) {
    setBusy(key)
    try {
      const data = await action()
      onSuccess(data)
    } catch {
      toast.error('Не удалось выполнить AI-действие')
    } finally {
      setBusy(null)
    }
  }

  const startPanic = () => runAction('panic', () => nextLevelAIService.panicCheck({ topic, subject }), data => {
    setPanic(data)
    setPanicAnswers((data.questions || []).slice(0, 3).map(() => ''))
  })
  const answerPanic = () => {
    if (!panic?.session_id) return
    runAction('panic', () => nextLevelAIService.answerPanic(panic.session_id!, panicAnswers), setPanic)
  }
  const startBoss = () => runAction('boss', () => nextLevelAIService.startBoss({ topic, subject }), data => {
    setBoss(data)
    setActiveBossNodeId(data.game_map?.current_node_id || data.game_map?.nodes?.[0]?.id || null)
  })
  const answerBoss = (answerIndex: number) => {
    if (!boss) return
    runAction('boss', () => nextLevelAIService.answerBoss(boss.id, answerIndex), setBoss)
  }
  const bossAction = (nodeId: string, answerIndex?: number | null) => {
    if (!boss) return
    const answer_text = answerIndex == null ? bossText : undefined
    runAction('boss', () => nextLevelAIService.bossAction(boss.id, { node_id: nodeId, answer_text, answer_index: answerIndex ?? null }), data => {
      setBoss(data)
      setActiveBossNodeId(data.game_map?.current_node_id || nodeId)
      setBossText('')
    })
  }
  const startDebate = () => runAction(
    'debate',
    () => nextLevelAIService.startDebate({ topic, subject, thesis: thesis || `Я объясняю тему: ${topic}` }),
    setDebate,
  )
  const sendDebateAnswer = () => {
    if (!debate || !debateAnswer.trim()) return
    const answer = debateAnswer
    setDebateAnswer('')
    runAction('debate', () => nextLevelAIService.answerDebate(debate.id, answer), setDebate)
  }
  const runSOS = () => runAction('sos', () => nextLevelAIService.evaluateSOS(), setSos)
  const riskPercent = Math.round((overview?.risk.score || 0) * 100)
  const riskLabel = overview?.risk.level === 'critical' ? 'критический риск' : overview?.risk.level === 'warning' ? 'зона риска' : 'стабильно'
  const focusedIdea = focusId ? NEXT_LEVEL_IDEAS.find(idea => idea.id === focusId) : null

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-violet-500/25 bg-[#100f18]/80 p-4 shadow-[0_24px_80px_rgba(124,58,237,0.12)] backdrop-blur-xl sm:p-5">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(139,92,246,0.16),transparent_32%),radial-gradient(circle_at_88%_18%,rgba(168,85,247,0.12),transparent_28%)]" />

      <div className="relative z-10 mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-3 py-1 text-xs font-black text-violet-200">
            <SparklesIcon className="h-4 w-4" />
            Next Level EduAI
          </div>
          <h2 className="mt-3 text-2xl font-black leading-tight text-white sm:text-3xl">
            AI-маршрут восстановления
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
            Система берет реальные оценки, активность и шаги плана: находит ошибки, запускает тренировку, проверяет понимание и предупреждает куратора до провала.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-2 text-center text-xs text-slate-300 sm:min-w-[360px]">
          <div className="rounded-xl bg-violet-500/10 px-3 py-2">
            <div className="text-lg font-black text-violet-200">{loading ? '...' : riskPercent}%</div>
            <div className="font-bold uppercase text-slate-400">риск</div>
          </div>
          <div className="rounded-xl bg-white/[0.04] px-3 py-2">
            <div className="text-lg font-black text-white">{overview?.error_map.weak_topics.length ?? 0}</div>
            <div className="font-bold uppercase text-slate-400">пробелов</div>
          </div>
          <div className="rounded-xl bg-white/[0.04] px-3 py-2">
            <div className="text-lg font-black text-emerald-300">+{overview?.digital_twin.gap ?? 0}</div>
            <div className="font-bold uppercase text-slate-400">прогноз</div>
          </div>
        </div>
      </div>

      <div className="relative z-10 mb-4 grid gap-2 md:grid-cols-3">
        <div className="rounded-2xl border border-violet-300/15 bg-black/20 p-3">
          <p className="text-xs font-black uppercase text-slate-400">Фокус</p>
          <p className="mt-1 truncate text-sm font-black text-white">{topic}</p>
          <p className="text-xs text-slate-400">{subject} · {target?.average ?? 0} баллов</p>
        </div>
        <div className="rounded-2xl border border-violet-300/15 bg-black/20 p-3">
          <p className="text-xs font-black uppercase text-slate-400">Predictive SOS</p>
          <p className="mt-1 text-sm font-black text-violet-200">{riskLabel}</p>
          <p className="truncate text-xs text-slate-400">{overview?.risk.recommendations?.[0] || 'данные собираются'}</p>
        </div>
        <div className="rounded-2xl border border-violet-300/15 bg-black/20 p-3">
          <p className="text-xs font-black uppercase text-slate-400">Двойник</p>
          <p className="mt-1 text-sm font-black text-white">{overview?.digital_twin.current_forecast ?? 0} → {overview?.digital_twin.improved_forecast ?? 0}</p>
          <p className="text-xs text-slate-400">{overview?.digital_twin.study_style || 'профиль строится'}</p>
        </div>
      </div>

      <div className="relative z-10 grid gap-3 lg:grid-cols-2">
        {NEXT_LEVEL_IDEAS.map((idea) => {
          const isOpen = openId === idea.id
          const Icon = idea.Icon

          return (
            <motion.div
              key={idea.id}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.16 }}
              className={`rounded-3xl border p-4 transition-all duration-300 ${
                isOpen
                  ? 'border-violet-300/45 bg-white/[0.075] shadow-[0_18px_50px_rgba(139,92,246,0.18)]'
                  : 'border-white/10 bg-white/[0.035] hover:border-violet-300/30 hover:bg-white/[0.055]'
              }`}
            >
              <button type="button" onClick={() => toggleIdea(idea.id)} className="flex w-full items-start gap-4 text-left">
                <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${idea.accent} shadow-lg shadow-violet-950/30`}>
                  <Icon className="h-6 w-6 text-white" />
                  {idea.id === 'panic' && <BoltIcon className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-[#100f18] p-0.5 text-violet-200" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="min-w-0 flex-1 text-lg font-black leading-tight text-white">{idea.title}</h3>
                    <span className="rounded-full border border-violet-300/20 bg-violet-300/10 px-2.5 py-1 text-[11px] font-bold text-violet-200">
                      {idea.tag}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{idea.description}</p>
                </div>
                <ChevronDownIcon className={`mt-1 h-5 w-5 shrink-0 text-violet-200 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setFocusId(idea.id)}
                className="mt-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-violet-300/25 bg-violet-300/10 text-violet-100 transition hover:border-violet-200/50 hover:bg-violet-300/20"
                aria-label="Открыть рабочий режим"
                title="Открыть рабочий режим"
              >
                <ArrowsPointingOutIcon className="h-4 w-4" />
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                    <div className="mt-4 border-t border-white/10 pt-4">
                      <NextLevelCardBody
                        id={idea.id}
                        loading={loading}
                        busy={busy}
                        overview={overview}
                        steps={idea.steps}
                        panic={panic}
                        boss={boss}
                        debate={debate}
                        sos={sos}
                        thesis={thesis}
                        debateAnswer={debateAnswer}
                        onThesis={setThesis}
                        onDebateAnswer={setDebateAnswer}
                        onPanicAnswerChange={(index, value) => setPanicAnswers(prev => prev.map((item, i) => i === index ? value : item))}
                        panicAnswers={panicAnswers}
                        onPanicSubmit={answerPanic}
                        bossText={bossText}
                        onBossText={setBossText}
                        activeBossNodeId={activeBossNodeId}
                        onBossNode={setActiveBossNodeId}
                        onBossAction={bossAction}
                        onPanic={startPanic}
                        onBoss={startBoss}
                        onBossAnswer={answerBoss}
                        onDebate={startDebate}
                        onDebateSend={sendDebateAnswer}
                        onSOS={runSOS}
                        focused={false}
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </div>
      <AnimatePresence>
        {focusedIdea && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-x-3 bottom-4 top-[6rem] z-[100] sm:inset-x-6 sm:bottom-6"
          >
            <motion.div
              initial={{ scale: 0.96, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 20 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-auto mx-auto flex h-full max-w-6xl flex-col overflow-hidden rounded-[2rem] border border-violet-300/25 bg-[#11101a]/95 shadow-[0_30px_100px_rgba(124,58,237,0.28)] backdrop-blur-xl"
            >
              <div className="flex items-center gap-3 border-b border-white/10 p-4">
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${focusedIdea.accent}`}>
                  <focusedIdea.Icon className="h-6 w-6 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-200">{focusedIdea.tag}</p>
                  <h3 className="truncate text-2xl font-black text-white">{focusedIdea.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFocusId(null)}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10"
                  aria-label="Закрыть рабочий режим"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
                <NextLevelCardBody
                  id={focusedIdea.id}
                  loading={loading}
                  busy={busy}
                  overview={overview}
                  steps={focusedIdea.steps}
                  panic={panic}
                  boss={boss}
                  debate={debate}
                  sos={sos}
                  thesis={thesis}
                  debateAnswer={debateAnswer}
                  onThesis={setThesis}
                  onDebateAnswer={setDebateAnswer}
                  onPanicAnswerChange={(index, value) => setPanicAnswers(prev => prev.map((item, i) => i === index ? value : item))}
                  panicAnswers={panicAnswers}
                  onPanicSubmit={answerPanic}
                  bossText={bossText}
                  onBossText={setBossText}
                  activeBossNodeId={activeBossNodeId}
                  onBossNode={setActiveBossNodeId}
                  onBossAction={bossAction}
                  onPanic={startPanic}
                  onBoss={startBoss}
                  onBossAnswer={answerBoss}
                  onDebate={startDebate}
                  onDebateSend={sendDebateAnswer}
                  onSOS={runSOS}
                  focused
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function StudentFigure({ className = '', active = false }: { className?: string; active?: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 90 120"
      className={className}
      animate={active ? { y: [0, -8, 0], rotate: [-2, 2, -2] } : { y: 0 }}
      transition={{ duration: 1.8, repeat: active ? Infinity : 0, ease: 'easeInOut' }}
      aria-hidden="true"
    >
      <circle cx="47" cy="16" r="12" fill="currentColor" opacity="0.95" />
      <path d="M42 30c-12 8-17 24-14 38 2 10 9 14 18 12 8-2 11-9 10-19l-2-21c-1-8-5-13-12-10Z" fill="currentColor" opacity="0.92" />
      <path d="M30 52 13 72M55 48l18 13M45 78 29 111M54 76l20 28" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
      <path d="M25 39c12 7 24 8 36 2" stroke="white" strokeOpacity=".45" strokeWidth="4" strokeLinecap="round" />
    </motion.svg>
  )
}

function FallMapScene({
  stepsVisual,
  focused,
}: {
  stepsVisual: NonNullable<NextLevelOverview['error_map']['visual_steps']>
  focused: boolean
}) {
  const steps = stepsVisual.length ? stepsVisual.slice(0, focused ? 8 : 5) : []
  const weakest = steps[0]

  return (
    <div className={`relative overflow-hidden rounded-3xl border border-fuchsia-300/20 bg-[#0c0b12] p-3 ${focused ? 'min-h-[560px]' : 'min-h-[320px]'}`}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_24%_16%,rgba(217,70,239,.16),transparent_32%),linear-gradient(180deg,rgba(255,255,255,.04),transparent)]" />
      <div className="relative z-10 grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_260px]">
        <div className={`relative ${focused ? 'min-h-[500px]' : 'min-h-[280px]'}`}>
          <div className="absolute bottom-6 left-4 right-4 h-1 rounded-full bg-white/10" />
          {steps.map((step, index) => {
            const width = focused ? 84 : 74
            const height = 34 + Math.max(0, 7 - index) * 12
            const left = 8 + index * (focused ? 10.5 : 16)
            const bottom = 20 + index * 28
            const isFall = index === 0
            return (
              <motion.div
                key={`${step.index}-${step.topic}`}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`absolute rounded-t-2xl border px-3 py-2 shadow-2xl ${
                  isFall
                    ? 'border-fuchsia-300/45 bg-fuchsia-500/18 shadow-fuchsia-950/30'
                    : 'border-white/10 bg-white/[0.055]'
                }`}
                style={{ left: `${left}%`, bottom, width: `${width}px`, height }}
              >
                <p className="truncate text-[9px] font-black uppercase text-slate-300">{step.subject}</p>
                <p className={`mt-0.5 text-xs font-black ${isFall ? 'text-fuchsia-100' : 'text-white'}`}>{Math.round(step.score)}</p>
              </motion.div>
            )
          })}
          {weakest && (
            <motion.div
              className="absolute text-fuchsia-200"
              initial={{ x: 0, y: -15, rotate: -12 }}
              animate={{ x: focused ? [0, 16, 0] : [0, 10, 0], y: [-15, -24, -15], rotate: [-12, -5, -12] }}
              transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ left: focused ? '9%' : '11%', bottom: focused ? 112 : 92 }}
            >
              <StudentFigure className={focused ? 'h-28 w-24' : 'h-20 w-16'} active />
            </motion.div>
          )}
        </div>
        <div className="relative z-10 rounded-3xl border border-white/10 bg-black/25 p-3">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-fuchsia-200">место падения</p>
          <h4 className="mt-2 text-xl font-black leading-tight text-white">{weakest?.topic || 'слабая тема'}</h4>
          <p className="mt-2 text-xs font-semibold leading-5 text-slate-300">
            {weakest ? `${weakest.fall_reason}. Балл ${Math.round(weakest.score)} показывает ступень, где теряется темп.` : 'AI построит карту после появления оценок и ошибок.'}
          </p>
          <div className="mt-3 space-y-2">
            {steps.slice(0, 4).map(step => (
              <div key={`reason-${step.index}-${step.topic}`} className="rounded-2xl border border-white/10 bg-white/[0.035] p-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-xs font-black text-white">{step.topic}</span>
                  <span className="text-xs font-black text-fuchsia-200">{Math.round(step.score)}</span>
                </div>
                <p className="mt-1 truncate text-[11px] font-semibold text-slate-400">{step.fall_reason}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function BossAvatar({ hp, topic }: { hp: number; topic: string }) {
  const danger = hp < 35
  return (
    <div className="relative flex min-h-[250px] items-center justify-center rounded-[2rem] border border-rose-300/20 bg-[radial-gradient(circle_at_50%_35%,rgba(244,63,94,.24),transparent_34%),linear-gradient(180deg,rgba(88,28,135,.22),rgba(0,0,0,.28))] p-5">
      <motion.div
        className="absolute inset-8 rounded-full border border-rose-200/10"
        animate={{ scale: [1, 1.08, 1], opacity: [.35, .65, .35] }}
        transition={{ duration: 2, repeat: Infinity }}
      />
      <motion.div
        className="relative w-44 text-rose-100"
        animate={{ y: [0, -6, 0], rotate: danger ? [-1, 2, -1] : [0, 1, 0] }}
        transition={{ duration: danger ? 0.9 : 2.1, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg viewBox="0 0 220 250" className="drop-shadow-[0_20px_40px_rgba(244,63,94,.25)]">
          <path d="M53 106c0-49 25-78 57-78s57 29 57 78v43c0 44-24 73-57 73s-57-29-57-73v-43Z" fill="currentColor" opacity=".22" />
          <path d="M66 99c8-40 27-59 44-59s36 19 44 59" stroke="currentColor" strokeWidth="14" strokeLinecap="round" fill="none" opacity=".72" />
          <path d="M44 112 19 82M176 112l25-30" stroke="currentColor" strokeWidth="13" strokeLinecap="round" opacity=".65" />
          <path d="M72 98l26 8M148 98l-26 8" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".8" />
          <circle cx="86" cy="116" r="10" fill="#fff" />
          <circle cx="134" cy="116" r="10" fill="#fff" />
          <path d="M82 172c18-10 38-10 56 0" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".85" />
          <path d="M76 77c21 10 46 10 68 0" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".34" />
        </svg>
      </motion.div>
      <div className="absolute bottom-4 left-4 right-4">
        <div className="flex items-center justify-between text-xs font-black uppercase text-rose-100">
          <span className="truncate">Босс: {topic}</span>
          <span>{hp}/100</span>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-black/35">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-400" animate={{ width: `${hp}%` }} />
        </div>
      </div>
    </div>
  )
}

function BossBattleStage({
  boss,
  busy,
  bossText,
  activeBossNodeId,
  focused,
  onBoss,
  onBossText,
  onBossNode,
  onBossAction,
  onBossAnswer,
}: {
  boss: BossBattleSession | null
  busy: string | null
  bossText: string
  activeBossNodeId: string | null
  focused: boolean
  onBoss: () => void
  onBossText: (value: string) => void
  onBossNode: (value: string) => void
  onBossAction: (nodeId: string, answerIndex?: number | null) => void
  onBossAnswer: (answerIndex: number) => void
}) {
  const gameMap = boss?.game_map
  const activeNode = gameMap?.nodes.find(node => node.id === activeBossNodeId) || gameMap?.nodes.find(node => node.id === gameMap.current_node_id) || gameMap?.nodes[0]
  const completedCount = gameMap?.nodes.filter(node => node.status === 'completed').length || 0

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBoss} disabled={busy === 'boss'} className="rounded-2xl bg-violet-500 px-5 py-3 text-sm font-black text-white transition hover:bg-violet-400 disabled:opacity-60">
          {boss ? 'Сгенерировать новую карту' : 'Создать карту босса'}
        </button>
        {boss && (
          <div className="flex flex-wrap items-center gap-2 text-sm font-black text-violet-100">
            <span className="rounded-full bg-white/10 px-3 py-1">HP {boss.hp}/100</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{completedCount}/{gameMap?.nodes.length || boss.total} узлов</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{boss.status}</span>
          </div>
        )}
      </div>

      {gameMap && (
        <div className={`grid gap-4 ${focused ? 'xl:grid-cols-[minmax(0,1.4fr)_380px]' : 'xl:grid-cols-[minmax(0,1.05fr)_minmax(320px,.95fr)]'}`}>
          <div className={`relative overflow-hidden rounded-[2rem] border border-violet-300/20 bg-[#090813] p-4 ${focused ? 'min-h-[620px]' : 'min-h-[360px]'}`}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_24%_18%,rgba(139,92,246,.24),transparent_30%),radial-gradient(circle_at_72%_74%,rgba(236,72,153,.18),transparent_26%)]" />
            <motion.div
              drag
              dragMomentum={false}
              dragConstraints={{ left: -180, right: 180, top: -120, bottom: 120 }}
              className="absolute -inset-16 cursor-grab active:cursor-grabbing"
            >
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                <polyline
                  points={gameMap.nodes.map(node => `${node.x} ${node.y}`).join(',')}
                  fill="none"
                  stroke="rgba(196,181,253,.45)"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                />
              </svg>
              <div className="absolute right-10 top-10 w-56 max-w-[38%]">
                <BossAvatar hp={boss.hp} topic={boss.topic} />
              </div>
              {gameMap.nodes.map((node, index) => {
                const isActive = activeNode?.id === node.id
                const done = node.status === 'completed'
                const locked = node.status === 'locked'
                return (
                  <motion.button
                    key={node.id}
                    type="button"
                    onClick={() => onBossNode(node.id)}
                    whileHover={{ scale: locked ? 1 : 1.04 }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border px-3 py-2 text-left shadow-lg transition ${
                      done
                        ? 'border-emerald-300/50 bg-emerald-500/20 text-emerald-100'
                        : isActive
                          ? 'border-violet-100/80 bg-violet-500/35 text-white ring-4 ring-violet-400/20'
                          : locked
                            ? 'border-white/10 bg-black/45 text-slate-500'
                            : 'border-white/15 bg-black/55 text-slate-200 hover:border-violet-300/40'
                    }`}
                    style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  >
                    <span className="mb-1 inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white/10 text-xs font-black">{index + 1}</span>
                    <p className="max-w-[130px] truncate text-[10px] font-black uppercase">{node.kind === 'fragment' ? 'фрагмент' : node.kind === 'draw' ? 'рисование' : 'мини-бой'}</p>
                    <p className="max-w-[150px] truncate text-xs font-black">{node.title}</p>
                  </motion.button>
                )
              })}
            </motion.div>
            <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-violet-200">
              двигайте карту
            </div>
          </div>

          <div className="grid gap-4">
            <BossAvatar hp={boss.hp} topic={boss.topic} />
            {activeNode && (
              <div className="rounded-[2rem] border border-white/10 bg-black/25 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-200">{activeNode.kind === 'fragment' ? 'недостающий фрагмент' : activeNode.kind === 'draw' ? 'визуальное задание' : 'мини-бой'}</p>
                    <h4 className="mt-1 text-xl font-black leading-tight text-white">{activeNode.prompt}</h4>
                  </div>
                  <span className="rounded-full bg-rose-500/15 px-3 py-1 text-sm font-black text-rose-100">-{activeNode.damage} HP</span>
                </div>
                {activeNode.options?.length ? (
                  <div className="grid gap-2">
                    {activeNode.options.map((option, index) => (
                      <button key={option} type="button" onClick={() => onBossAction(activeNode.id, index)} disabled={busy === 'boss' || activeNode.status === 'completed'} className="rounded-2xl border border-violet-300/20 bg-violet-300/10 p-3 text-left text-sm font-semibold text-slate-100 transition hover:border-violet-200/50 hover:bg-violet-300/20 disabled:opacity-50">
                        {option}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <textarea value={bossText} onChange={event => onBossText(event.target.value)} rows={focused ? 5 : 3} placeholder={activeNode.kind === 'draw' ? 'Опишите или разложите схему: причина → правило → пример...' : 'Напишите недостающий фрагмент ответа...'} className="w-full rounded-2xl border border-white/10 bg-black/25 p-3 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/50" />
                    <button type="button" onClick={() => onBossAction(activeNode.id, null)} disabled={busy === 'boss' || activeNode.status === 'completed'} className="rounded-2xl bg-violet-500 px-4 py-3 text-sm font-black text-white disabled:opacity-50">
                      Ударить босса
                    </button>
                  </div>
                )}
                {boss.last_result && (
                  <p className={`mt-3 rounded-2xl border p-3 text-sm font-semibold leading-6 ${boss.last_result.correct ? 'border-emerald-300/20 bg-emerald-500/10 text-emerald-200' : 'border-rose-300/20 bg-rose-500/10 text-rose-200'}`}>
                    {boss.last_result.correct ? 'Узел закрыт.' : 'Узел не закрыт.'} {boss.last_result.explanation}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {!gameMap && boss && (
        <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
          {boss.question ? (
            <div className="grid gap-2">
              <p className="text-sm font-black leading-6 text-white">{boss.question.prompt}</p>
              {boss.question.options.map((option, index) => (
                <button key={option} type="button" onClick={() => onBossAnswer(index)} disabled={busy === 'boss'} className="rounded-xl border border-violet-300/20 bg-violet-300/10 p-3 text-left text-sm font-semibold text-slate-100">
                  {option}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm font-black text-emerald-300">{boss.status === 'won' ? 'Тема засчитана. Босс побежден.' : 'Босс не побежден. Повторите микроурок и попробуйте снова.'}</p>
          )}
        </div>
      )}
    </div>
  )
}

function DigitalTwinRace({ twin, focused }: { twin?: NextLevelOverview['digital_twin']; focused: boolean }) {
  const student = twin?.student_progress ?? Math.max(0, Math.min(100, twin?.current_forecast ?? 0))
  const aiTwin = twin?.twin_progress ?? Math.max(student, Math.min(100, twin?.improved_forecast ?? student))
  const tracks = twin?.daily_tracks?.slice(0, focused ? 5 : 3) || []
  return (
    <div className="grid gap-4">
      <div className="relative overflow-hidden rounded-3xl border border-violet-300/20 bg-black/25 p-5">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-200">визуальный прогноз</p>
            <h4 className="mt-1 text-xl font-black text-white">Ты и твой AI-двойник</h4>
          </div>
          <span className="rounded-full border border-emerald-300/25 bg-emerald-500/10 px-3 py-1 text-sm font-black text-emerald-200">+{twin?.gap ?? 0} баллов</span>
        </div>
        {[
          { label: 'Студент', value: student, color: 'text-sky-200', bg: 'bg-sky-400' },
          { label: 'AI-двойник', value: aiTwin, color: 'text-violet-200', bg: 'bg-violet-400' },
        ].map((row, index) => (
          <div key={row.label} className="mb-6">
            <div className="mb-2 flex items-center justify-between text-sm font-black text-white">
              <span>{row.label}</span>
              <span>{Math.round(row.value)}%</span>
            </div>
            <div className="relative h-12 rounded-2xl bg-white/[0.06]">
              <div className={`absolute inset-y-0 left-0 rounded-2xl ${row.bg}/20`} style={{ width: `${row.value}%` }} />
              <motion.div
                className={`absolute top-1/2 -translate-y-1/2 ${row.color}`}
                animate={{ left: `${row.value}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
              >
                <StudentFigure className="h-14 w-11 -translate-x-1/2" active={index === 1} />
              </motion.div>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-2 md:grid-cols-3">
        {tracks.map(track => (
          <div key={track.day} className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
            <p className="text-xs font-black uppercase text-slate-400">{track.day}</p>
            <p className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-white">{track.task}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-black">
              <span className="rounded-lg bg-sky-500/10 px-2 py-1 text-sky-200">ты {track.student}%</span>
              <span className="rounded-lg bg-violet-500/10 px-2 py-1 text-violet-200">двойник {track.twin}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function stateLabel(state: ConnectionState) {
  if (state === 'connecting') return 'подключение'
  if (state === 'ready') return 'готов'
  if (state === 'listening') return 'слушаю'
  if (state === 'thinking') return 'думаю'
  if (state === 'speaking') return 'отвечаю'
  if (state === 'error') return 'ошибка'
  return 'выключен'
}

function DebateLivePanel({
  topic,
  subject,
  thesis,
  onThesis,
  focused,
}: {
  topic: string
  subject: string
  thesis: string
  onThesis: (value: string) => void
  focused: boolean
}) {
  const [liveTranscript, setLiveTranscript] = useState<TranscriptEntry[]>([])
  const tools = useMemo(() => [], [])
  const systemInstruction = useMemo(() => (
    `Ты AI-оппонент для учебного дебата EduAI. Тема: ${topic}. Предмет: ${subject}. ` +
    'Говори по-русски кратко и строго как преподаватель-скептик. ' +
    'Задавай один каверзный вопрос за раз, ищи логические пробелы, после ответа оцени понимание в процентах и дай следующий вопрос. ' +
    'Не уходи от темы индивидуального плана.'
  ), [subject, topic])
  const live = useGeminiLive({
    systemInstruction,
    model: DEFAULT_GEMINI_LIVE_MODEL,
    tools,
    onToolCall: async () => 'В этом режиме нет внешних инструментов.',
    onTranscript: entry => setLiveTranscript(prev => [...prev.slice(-8), entry]),
  })
  const connected = live.connectionState !== 'disconnected' && live.connectionState !== 'error'

  const start = async () => {
    if (!connected) await live.connect()
    const intro = thesis.trim()
      ? `Начинаем дебат. Мой тезис: ${thesis.trim()}`
      : `Начинаем голосовой дебат по теме ${topic}. Задай первый вопрос.`
    setTimeout(() => live.sendText(intro), 450)
  }

  const toggleMic = async () => {
    if (!connected) await live.connect()
    if (live.isListening) live.stopListening()
    else await live.startListening()
  }

  return (
    <div className={`rounded-3xl border border-violet-300/20 bg-black/25 p-4 ${focused ? 'min-h-[520px]' : ''}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-200">Gemini Live debate</p>
          <p className="text-sm font-semibold text-slate-300">Состояние: {stateLabel(live.connectionState)}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={start} className="rounded-2xl bg-violet-500 px-4 py-2 text-sm font-black text-white hover:bg-violet-400">
            Подключить Live
          </button>
          <button type="button" onClick={toggleMic} className={`rounded-2xl border px-4 py-2 text-sm font-black ${live.isListening ? 'border-emerald-300/40 bg-emerald-500/15 text-emerald-100' : 'border-violet-300/25 bg-violet-300/10 text-violet-100'}`}>
            <MicrophoneIcon className="mr-2 inline h-4 w-4" />
            {live.isListening ? 'Остановить' : 'Говорить'}
          </button>
        </div>
      </div>
      <textarea
        value={thesis}
        onChange={event => onThesis(event.target.value)}
        rows={focused ? 4 : 3}
        placeholder="Сформулируйте тезис. Например: Я могу объяснить, как защищать веб-приложение от XSS..."
        className="w-full rounded-2xl border border-white/10 bg-black/25 p-3 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/50"
      />
      {live.lastError && <p className="mt-2 rounded-xl border border-rose-300/25 bg-rose-500/10 p-3 text-sm font-semibold text-rose-200">{live.lastError}</p>}
      <div className="mt-3 max-h-[320px] space-y-2 overflow-auto pr-1">
        {(liveTranscript.length ? liveTranscript : live.transcript).slice(-8).map((entry, index) => (
          <div key={`${entry.timestamp.getTime()}-${index}`} className={`rounded-2xl border p-3 text-sm leading-6 ${entry.role === 'user' ? 'border-sky-300/20 bg-sky-500/10 text-sky-100' : 'border-violet-300/20 bg-violet-500/10 text-violet-100'}`}>
            <span className="font-black">{entry.role === 'user' ? 'Вы' : 'AI-оппонент'}: </span>{entry.text}
          </div>
        ))}
        {!live.transcript.length && !liveTranscript.length && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-sm font-semibold leading-6 text-slate-300">
            Нажмите “Подключить Live”, затем “Говорить”. AI будет задавать вопросы голосом и спорить по теме из вашего плана.
          </div>
        )}
      </div>
    </div>
  )
}

function NextLevelCardBody({
  id,
  loading,
  busy,
  overview,
  steps,
  panic,
  boss,
  debate,
  sos,
  thesis,
  debateAnswer,
  panicAnswers,
  bossText,
  activeBossNodeId,
  onThesis,
  onDebateAnswer,
  onPanicAnswerChange,
  onPanicSubmit,
  onBossText,
  onBossNode,
  onBossAction,
  onPanic,
  onBoss,
  onBossAnswer,
  onDebate,
  onDebateSend,
  onSOS,
  focused = false,
}: {
  id: NextLevelIdea['id']
  loading: boolean
  busy: string | null
  overview: NextLevelOverview | null
  steps: string[]
  panic: PanicModeResponse | null
  boss: BossBattleSession | null
  debate: DebateSession | null
  sos: SOSResponse | null
  thesis: string
  debateAnswer: string
  panicAnswers: string[]
  bossText: string
  activeBossNodeId: string | null
  onThesis: (value: string) => void
  onDebateAnswer: (value: string) => void
  onPanicAnswerChange: (index: number, value: string) => void
  onPanicSubmit: () => void
  onBossText: (value: string) => void
  onBossNode: (value: string) => void
  onBossAction: (nodeId: string, answerIndex?: number | null) => void
  onPanic: () => void
  onBoss: () => void
  onBossAnswer: (answerIndex: number) => void
  onDebate: () => void
  onDebateSend: () => void
  onSOS: () => void
  focused?: boolean
}) {
  if (loading) {
    return <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm font-semibold text-slate-300">AI собирает данные плана...</div>
  }

  if (id === 'map') {
    const stepsVisual = overview?.error_map.visual_steps || []
    return <FallMapScene stepsVisual={stepsVisual} focused={focused} />
  }

  if (id === 'panic') {
    return (
      <div className="grid gap-3">
        <button type="button" onClick={onPanic} disabled={busy === 'panic'} className="rounded-2xl bg-violet-500 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-400 disabled:opacity-60">
          {busy === 'panic' ? 'AI собирает 3 ключевых вопроса...' : 'Запустить AI-антипанику'}
        </button>
        {(panic?.questions || steps.slice(0, 3)).slice(0, 3).map((item, index) => (
          <div key={`${item}-${index}`} className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <p className="text-sm font-black leading-6 text-white">
              <span className="mr-2 text-violet-300">{index + 1}.</span>{item}
            </p>
            {panic?.session_id && (
              <textarea
                value={panicAnswers[index] || ''}
                onChange={event => onPanicAnswerChange(index, event.target.value)}
                rows={2}
                placeholder="Ответьте своими словами. AI запомнит и разберет пробел."
                className="mt-3 w-full rounded-xl border border-white/10 bg-black/25 p-3 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/50"
              />
            )}
          </div>
        ))}
        {panic?.session_id && panic.status !== 'completed' && (
          <button type="button" onClick={onPanicSubmit} disabled={busy === 'panic'} className="rounded-2xl border border-violet-300/30 bg-violet-300/10 px-4 py-3 text-sm font-black text-violet-100 transition hover:bg-violet-300/20">
            Отправить ответы AI
          </button>
        )}
        {panic?.feedback && (
          <div className="rounded-2xl border border-emerald-300/20 bg-emerald-500/10 p-3">
            <p className="text-sm font-black text-emerald-100">Понимание: {Math.round(panic.feedback.understanding || 0)}%</p>
            {(panic.feedback.action_plan || []).map(action => (
              <p key={action} className="mt-2 text-sm font-semibold leading-6 text-slate-200">• {action}</p>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (id === 'boss') {
    return (
      <BossBattleStage
        boss={boss}
        busy={busy}
        bossText={bossText}
        activeBossNodeId={activeBossNodeId}
        focused={focused}
        onBoss={onBoss}
        onBossText={onBossText}
        onBossNode={onBossNode}
        onBossAction={onBossAction}
        onBossAnswer={onBossAnswer}
      />
    )
    /*
    const gameMap = boss?.game_map
    const activeNode = gameMap?.nodes.find(node => node.id === activeBossNodeId) || gameMap?.nodes.find(node => node.id === gameMap.current_node_id) || gameMap?.nodes[0]
    return (
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={onBoss} disabled={busy === 'boss'} className="rounded-2xl bg-violet-500 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-400 disabled:opacity-60">
            {boss ? 'Новая карта босса' : 'Открыть игровую карту'}
          </button>
          {boss && <span className="text-sm font-black text-violet-200">HP босса: {boss.hp}/100 · {boss.status}</span>}
        </div>
        {gameMap && (
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
            <div className="relative min-h-[280px] overflow-hidden rounded-3xl border border-violet-300/20 bg-[radial-gradient(circle_at_50%_50%,rgba(139,92,246,0.22),rgba(0,0,0,0.2)_55%)] p-4">
              <div className="absolute right-4 top-4 w-40 rounded-2xl border border-rose-300/20 bg-rose-500/10 p-3">
                <p className="truncate text-xs font-black uppercase text-rose-100">{gameMap.boss.name}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-rose-400 transition-all" style={{ width: `${boss?.hp ?? 0}%` }} />
                </div>
                <p className="mt-1 text-right text-xs font-black text-white">{boss?.hp ?? 0}/100</p>
              </div>
              <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-60">
                <polyline
                  points={gameMap.nodes.map(node => `${node.x}% ${node.y}%`).join(',')}
                  fill="none"
                  stroke="rgba(196,181,253,.42)"
                  strokeWidth="2"
                  strokeDasharray="6 7"
                />
              </svg>
              {gameMap.nodes.map(node => {
                const isActive = activeNode?.id === node.id
                const done = node.status === 'completed'
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onBossNode(node.id)}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border px-3 py-2 text-left shadow-lg transition ${
                      done
                        ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                        : isActive
                          ? 'border-violet-200/70 bg-violet-500/30 text-white ring-4 ring-violet-400/15'
                          : 'border-white/10 bg-black/45 text-slate-300 hover:border-violet-300/40'
                    }`}
                    style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  >
                    <span className="block text-[10px] font-black uppercase opacity-70">{node.kind}</span>
                    <span className="block max-w-[130px] truncate text-xs font-black">{node.title}</span>
                  </button>
                )
              })}
            </div>
            {activeNode && (
              <div className="rounded-3xl border border-white/10 bg-black/25 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-sm font-black uppercase text-violet-200">{activeNode.kind === 'draw' ? 'Визуальная схема' : activeNode.kind === 'fragment' ? 'Недостающий фрагмент' : 'Боевой выбор'}</p>
                  <span className="rounded-full bg-violet-300/10 px-2 py-1 text-xs font-black text-violet-100">-{activeNode.damage} HP</span>
                </div>
                <p className="text-sm font-black leading-6 text-white">{activeNode.prompt}</p>
                {activeNode.kind === 'quiz' ? (
                  <div className="mt-3 grid gap-2">
                    {(activeNode.options || []).map((option, index) => (
                      <button key={option} type="button" onClick={() => onBossAction(activeNode.id, index)} disabled={busy === 'boss' || activeNode.status === 'completed'} className="rounded-xl border border-violet-300/20 bg-violet-300/10 p-3 text-left text-sm font-semibold text-slate-100 transition hover:border-violet-200/50 hover:bg-violet-300/20 disabled:opacity-50">
                        {option}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 grid gap-2">
                    <textarea value={bossText} onChange={event => onBossText(event.target.value)} rows={3} placeholder={activeNode.kind === 'draw' ? 'Опишите схему: вход → правило → результат...' : 'Напишите недостающий фрагмент...'} className="w-full rounded-xl border border-white/10 bg-black/25 p-3 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/50" />
                    <button type="button" onClick={() => onBossAction(activeNode.id, null)} disabled={busy === 'boss' || activeNode.status === 'completed'} className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-black text-white disabled:opacity-50">
                      Ударить босса
                    </button>
                  </div>
                )}
                {boss?.last_result && (
                  <p className={`mt-3 rounded-xl border p-3 text-sm font-semibold leading-6 ${boss.last_result.correct ? 'border-emerald-300/20 bg-emerald-500/10 text-emerald-200' : 'border-rose-300/20 bg-rose-500/10 text-rose-200'}`}>
                    {boss.last_result.correct ? 'Узел закрыт.' : 'Узел не закрыт.'} {boss.last_result.explanation}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
        {!gameMap && boss && (
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            {boss.question ? (
              <div className="grid gap-2">
                <p className="text-sm font-black leading-6 text-white">{boss.question.prompt}</p>
                {boss.question.options.map((option, index) => (
                  <button key={option} type="button" onClick={() => onBossAnswer(index)} disabled={busy === 'boss'} className="rounded-xl border border-violet-300/20 bg-violet-300/10 p-3 text-left text-sm font-semibold text-slate-100">
                    {option}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm font-black text-emerald-300">{boss.status === 'won' ? 'Тема засчитана. Босс побежден.' : 'Босс не побежден. Повторите микроурок и попробуйте снова.'}</p>
            )}
            {boss.last_result && (
              <p className={`mt-3 text-sm leading-6 ${boss.last_result.correct ? 'text-emerald-300' : 'text-rose-300'}`}>
                {boss.last_result.correct ? 'Верно.' : 'Неверно.'} {boss.last_result.explanation}
              </p>
            )}
          </div>
        )}
      </div>
    )
  }
  */
  }

  if (id === 'debate') {
    const debateTopic = overview?.primary_topic.topic || 'слабая тема'
    const debateSubject = overview?.primary_topic.subject || 'предмет'
    return (
      <div className="grid gap-4">
        <DebateLivePanel topic={debateTopic} subject={debateSubject} thesis={thesis} onThesis={onThesis} focused={focused} />
        <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-200">текстовый режим</p>
              <p className="text-sm font-semibold text-slate-300">Оставил fallback, если браузер не дал доступ к микрофону.</p>
            </div>
            <button type="button" onClick={onDebate} disabled={busy === 'debate'} className="rounded-2xl bg-violet-500 px-4 py-2 text-sm font-black text-white transition hover:bg-violet-400 disabled:opacity-60">
              {debate ? 'Новый текстовый дебат' : 'Запустить текстовый дебат'}
            </button>
          </div>
          {debate?.next_question && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
              <p className="mb-3 text-sm font-black leading-6 text-white">{debate.next_question}</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input value={debateAnswer} onChange={event => onDebateAnswer(event.target.value)} placeholder="Ваш ответ..." className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm font-semibold text-white outline-none focus:border-violet-300/50" />
                <button type="button" onClick={onDebateSend} disabled={busy === 'debate'} className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-black text-white">Ответить</button>
              </div>
            </div>
          )}
          {debate && !debate.next_question && (
            <p className="rounded-2xl border border-violet-300/20 bg-violet-500/10 p-3 text-sm font-semibold leading-6 text-slate-200">
              Понимание: <span className="font-black text-violet-200">{Math.round(debate.score * 100)}%</span>. {debate.feedback}
            </p>
          )}
        </div>
      </div>
    )
    /*
    return (
      <div className="grid gap-3">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <textarea value={thesis} onChange={event => onThesis(event.target.value)} rows={3} placeholder="Объясните тему своими словами. AI будет спорить как преподаватель-скептик." className="w-full rounded-2xl border border-white/10 bg-black/25 p-3 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/50" />
          <button type="button" onClick={onVoiceDebate} className={`rounded-2xl border px-4 py-3 text-sm font-black transition ${voiceOn ? 'border-emerald-300/40 bg-emerald-500/15 text-emerald-100' : 'border-violet-300/25 bg-violet-300/10 text-violet-100 hover:bg-violet-300/20'}`}>
            <MicrophoneIcon className="mx-auto h-6 w-6" />
            {voiceOn ? 'Слушаю' : 'Голос'}
          </button>
        </div>
        <button type="button" onClick={onDebate} disabled={busy === 'debate'} className="rounded-2xl bg-violet-500 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-400 disabled:opacity-60">
          {debate ? 'Начать новый дебат' : 'Запустить AI-дебат'}
        </button>
        {debate && (
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            {debate.next_question ? (
              <>
                <p className="mb-3 text-sm font-black leading-6 text-white">{debate.next_question}</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input value={debateAnswer} onChange={event => onDebateAnswer(event.target.value)} placeholder="Ваш ответ..." className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm font-semibold text-white outline-none focus:border-violet-300/50" />
                  <button type="button" onClick={onVoiceDebate} className="rounded-xl border border-violet-300/25 bg-violet-300/10 px-4 py-2 text-sm font-black text-violet-100">
                    <MicrophoneIcon className="h-5 w-5" />
                  </button>
                  <button type="button" onClick={onDebateSend} disabled={busy === 'debate'} className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-black text-white">Ответить</button>
                </div>
              </>
            ) : (
              <p className="text-sm font-semibold leading-6 text-slate-200">
                Понимание: <span className="font-black text-violet-200">{Math.round(debate.score * 100)}%</span>. {debate.feedback}
              </p>
            )}
          </div>
        )}
      </div>
    )
  }
  */
  }

  if (id === 'twin') {
    const twin = overview?.digital_twin
    return <DigitalTwinRace twin={twin} focused={focused} />
    /*
    return (
      <div className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <p className="text-xs font-black uppercase text-slate-400">Текущий прогноз</p>
            <p className="mt-2 text-3xl font-black text-white">{twin?.current_forecast ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3">
            <p className="text-xs font-black uppercase text-emerald-200">Двойник довёл бы до</p>
            <p className="mt-2 text-3xl font-black text-emerald-300">{twin?.improved_forecast ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-violet-300/20 bg-violet-300/10 p-3">
            <p className="text-xs font-black uppercase text-violet-200">Профиль</p>
            <p className="mt-2 text-sm font-bold leading-6 text-slate-200">{twin?.energy_peak} · {twin?.study_style}</p>
            <p className="text-xs text-slate-400">точность {twin?.confidence ?? 0}%</p>
          </div>
        </div>
        <div className="rounded-3xl border border-white/10 bg-black/25 p-4">
          {(twin?.daily_tracks || []).map(track => (
            <div key={track.day} className="mb-4 last:mb-0">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-black text-white">{track.day}</p>
                <p className="truncate text-xs font-semibold text-slate-400">{track.task}</p>
              </div>
              <div className="grid gap-2">
                <div className="grid grid-cols-[70px_minmax(0,1fr)_45px] items-center gap-2">
                  <span className="text-xs font-black text-slate-400">Я</span>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-sky-400" style={{ width: `${track.student}%` }} /></div>
                  <span className="text-right text-xs font-black text-sky-200">{track.student}%</span>
                </div>
                <div className="grid grid-cols-[70px_minmax(0,1fr)_45px] items-center gap-2">
                  <span className="text-xs font-black text-emerald-300">Двойник</span>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${track.twin}%` }} /></div>
                  <span className="text-right text-xs font-black text-emerald-200">{track.twin}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }
  */
  }

  return (
    <div className="grid gap-3">
      <button type="button" onClick={onSOS} disabled={busy === 'sos'} className="rounded-2xl bg-violet-500 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-400 disabled:opacity-60">
        {busy === 'sos' ? 'AI считает риск...' : 'Проверить Predictive SOS'}
      </button>
      {(sos?.recovery_plan || []).slice(0, 7).map(item => (
        <div key={`${item.day}-${item.stage}`} className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <p className="text-xs font-black uppercase text-violet-200">День {item.day} · {item.stage}</p>
          <p className="mt-1 text-sm font-semibold leading-6 text-slate-200">{item.task}</p>
        </div>
      ))}
      {!sos && steps.map((step, index) => (
        <div key={step} className="rounded-2xl border border-white/10 bg-black/20 p-3 text-sm font-semibold leading-6 text-slate-200">
          <span className="mr-2 text-violet-300">{index + 1}.</span>{step}
        </div>
      ))}
    </div>
  )
}

export default function IndividualPlanPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [active, setActive] = useState<Plan | null>(null)
  const [courses, setCourses] = useState<ExternalCourse[]>([])
  const [generating, setGenerating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set())

  useEffect(() => { load() }, [])

  useEffect(() => {
    if (!active) return
    const groups = groupSteps([...active.steps].sort((a, b) => a.order - b.order))
    const firstOpen = Object.entries(groups).find(([, steps]) => steps.some(s => s.status !== 'completed'))?.[0]
    setOpenGroups(firstOpen ? new Set([firstOpen]) : new Set())
  }, [active?.id])

  function toggleGroup(name: string) {
    setOpenGroups(prev => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  async function load() {
    try {
      setLoading(true)
      const [data, courseData] = await Promise.all([
        aiService.getPlans() as unknown as Promise<Plan[]>,
        api.get<ExternalCourse[]>('/courses/').catch(() => [] as ExternalCourse[]),
      ])
      const planData = Array.isArray(data) ? data : []
      setPlans(planData)
      setCourses(Array.isArray(courseData) ? courseData : [])
      setActive(planData.find(p => p.status === 'active') || planData[0] || null)
    } catch { /* no plans */ }
    finally { setLoading(false) }
  }

  async function generate() {
    setGenerating(true)
    try {
      const r = (await aiService.generatePlan({ student_id: 0, focus_areas: [], duration_weeks: 8 })) as unknown as { plan: Plan }
      if (r?.plan) {
        setActive(r.plan); setPlans(prev => [r.plan, ...prev])
        toast.success('План по темам силлабуса создан!')
      }
    } catch { toast.error('Ошибка генерации') }
    finally { setGenerating(false) }
  }

  async function toggle(stepId: number, cur: string) {
    if (!active) return
    if (cur === 'completed') return
    const next = cur === 'in_progress' ? 'completed' : 'in_progress'
    try {
      await aiService.updatePlanStep(active.id, stepId, next as 'pending' | 'in_progress' | 'completed' | 'skipped')
      setActive(prev => {
        if (!prev) return null
        const steps = prev.steps.map(s => s.id === stepId ? { ...s, status: next } : s)
        const done = steps.filter(s => s.status === 'completed').length
        return { ...prev, steps, progress: steps.length ? Math.round(done / steps.length * 100) : 0 }
      })
    } catch { toast.error('Ошибка обновления') }
  }

  if (loading) return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <EduAILoader label="AI строит индивидуальный план" />
    </div>
  )

  if (!active) return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      <PageHeader active={null} generating={generating} onGenerate={generate} />
      <EmptyState generating={generating} onGenerate={generate} />
    </motion.div>
  )

  const plan = active
  const done = plan.steps.filter(s => s.status === 'completed').length
  const wip  = plan.steps.filter(s => s.status === 'in_progress').length
  const pct  = Math.round(plan.progress)
  const topicCount = plan.steps.filter(s => parseStep(s).topic).length
  const groups = groupSteps([...plan.steps].sort((a, b) => a.order - b.order))

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <PageHeader active={plan} generating={generating} onGenerate={generate} />
      <TopicProgressSection />

      {/* Plan list */}
      {plans.length > 1 && (
        <div className="rounded-2xl border border-gray-200/80 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.025]">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <DocumentTextIcon className="h-4 w-4 text-primary-500" />
              <span className="text-xs font-black uppercase tracking-wide text-gray-500 dark:text-gray-400">Планы</span>
            </div>
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-500 dark:bg-white/10 dark:text-gray-400">
              {plans.length}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {plans.map(p => (
              <button key={p.id} onClick={() => setActive(p)}
                className={`min-w-0 rounded-xl border px-3 py-2 text-left transition-all ${
                  active?.id === p.id
                    ? 'border-primary-500/40 bg-primary-500/10 shadow-lg shadow-primary-500/10'
                    : 'border-gray-200 bg-white/60 text-gray-500 hover:bg-gray-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]'
                }`}>
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-xs font-black text-gray-900 dark:text-white">{p.title}</span>
                  <span className="text-xs font-black text-primary-500">{Math.round(p.progress)}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                  <div className="h-full rounded-full bg-primary-500" style={{ width: `${Math.round(p.progress)}%` }} />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <NextLevelEduAISection />

      {/* Route summary */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-center">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(148,163,184,0.25)" strokeWidth="6" />
                <circle cx="40" cy="40" r="32" fill="none" stroke="url(#pg)" strokeWidth="6" strokeLinecap="round"
                  strokeDasharray={`${pct * 2.01} 201`} />
                <defs>
                  <linearGradient id="pg" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38bdf8" /><stop offset="100%" stopColor="#a78bfa" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-black text-gray-900 dark:text-white">{pct}%</span>
              </div>
            </div>
            <div className="min-w-0">
              <p className="truncate text-lg font-black text-gray-900 dark:text-white">{plan.title}</p>
              <p className="mt-1 text-xs font-medium text-gray-500 dark:text-gray-400">{done} из {plan.steps.length} шагов завершено</p>
              {plan.end_date && <p className="text-xs text-gray-400">до {new Date(plan.end_date).toLocaleDateString('ru-RU')}</p>}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { val: done, label: 'Завершено', Icon: CheckCircleIcon, cls: 'text-emerald-500', bg: 'bg-emerald-500/10 border-emerald-500/20' },
              { val: wip, label: 'В работе', Icon: PlayIcon, cls: 'text-blue-500', bg: 'bg-blue-500/10 border-blue-500/20' },
              { val: topicCount, label: 'Темы', Icon: BookOpenIcon, cls: 'text-indigo-500', bg: 'bg-indigo-500/10 border-indigo-500/20' },
            ].map((item, i) => (
              <div key={i} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${item.bg}`}>
                <item.Icon className={`h-5 w-5 shrink-0 ${item.cls}`} />
                <div className="min-w-0">
                  <p className={`text-xl font-black leading-none ${item.cls}`}>{item.val}</p>
                  <p className="mt-1 truncate text-[10px] font-black uppercase text-gray-500 dark:text-gray-400">{item.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Steps grouped by subject */}
      <div className="space-y-6">
        {Object.entries(groups).map(([groupName, steps]) => {
          const groupDone = steps.filter(s => s.status === 'completed').length
          const groupPct = Math.round(groupDone / steps.length * 100)
          const hasWeakTopics = steps.some(s => parseStep(s).topic)
          const open = openGroups.has(groupName)

          return (
            <motion.div key={groupName} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border border-gray-200/80 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.025]">
              <button type="button" onClick={() => toggleGroup(groupName)} className="flex w-full items-center gap-3 text-left">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                  hasWeakTopics ? 'bg-indigo-100 dark:bg-indigo-900/30' : 'bg-teal-100 dark:bg-teal-900/30'
                }`}>
                  {hasWeakTopics ? <BookOpenIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> : <AcademicCapIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="min-w-0 truncate text-sm font-bold text-gray-900 dark:text-white">{groupName}</h3>
                    {hasWeakTopics && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 uppercase tracking-widest">
                        Темы силлабуса
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden max-w-[120px]">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${groupPct}%` }} transition={{ duration: 0.5 }}
                        className={`h-full rounded-full ${hasWeakTopics ? 'bg-indigo-500' : 'bg-teal-500'}`} />
                    </div>
                    <span className="text-[10px] text-gray-400">{groupDone}/{steps.length}</span>
                  </div>
                </div>
                <ChevronDownIcon className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>

              {open && (
                <div className="mt-3 space-y-2 border-l-2 border-gray-100 pl-2 dark:border-white/5">
                  <AnimatePresence>
                    {steps.map((step, i) => (
                      <StepRow key={step.id} step={step} idx={i} onToggle={toggle} courses={courses} />
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          )
        })}
      </div>
    </motion.div>
  )
}

function PageHeader({ active, generating, onGenerate }: { active: Plan | null; generating: boolean; onGenerate: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 flex-wrap">
      <div>
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <h1 className="text-2xl font-display font-black text-gray-900 dark:text-white">Индивидуальный план</h1>
          {active?.is_ai_generated && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-gradient-to-r from-purple-500 to-blue-500 text-white flex items-center gap-1">
              <SparklesIcon className="w-3 h-3" /> AI
            </span>
          )}
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 flex items-center gap-1">
            <BookOpenIcon className="w-3 h-3" /> По темам силлабуса
          </span>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          AI анализирует каждую тему из 15 недель — находит где отставание и строит план подтягивания
        </p>
      </div>
      <Button icon={generating ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <FireIcon className="w-4 h-4" />}
        onClick={onGenerate} loading={generating}>
        {generating ? 'Генерирую...' : 'Новый план (AI)'}
      </Button>
    </div>
  )
}

function EmptyState({ generating, onGenerate }: { generating: boolean; onGenerate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-6">
      <div className="relative">
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-2xl shadow-indigo-500/30">
          <DocumentTextIcon className="w-12 h-12 text-white" />
        </div>
        <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg">
          <SparklesIcon className="w-4 h-4 text-white" />
        </div>
      </div>
      <div className="text-center max-w-lg">
        <h2 className="text-xl font-black text-gray-900 dark:text-white mb-3">Умный план по темам силлабуса</h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed">
          AI анализирует ваши оценки по каждой из <span className="font-semibold text-indigo-600 dark:text-indigo-400">15 тем</span> каждого предмета.
          Находит темы где вы отстаёте и составляет персональный план с конкретными шагами:
          повторить теорию → практические задания → самопроверка.
        </p>
        <div className="flex flex-wrap gap-2 justify-center mt-4">
          {['Тема 3: Массивы', 'Тема 7: SQL-запросы', 'Тема 11: Алгоритмы'].map(t => (
            <span key={t} className="px-2 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
              📚 {t}
            </span>
          ))}
        </div>
      </div>
      <Button onClick={onGenerate} loading={generating}
        icon={<FireIcon className="w-5 h-5" />}
        className="text-base px-6 py-3">
        {generating ? 'Анализирую темы...' : 'Сгенерировать план по темам'}
      </Button>
    </div>
  )
}
