import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  BookOpenIcon,
  CheckCircleIcon,
  ClockIcon,
  CpuChipIcon,
  SparklesIcon,
  StarIcon,
} from '@heroicons/react/24/outline'
import api from '@/services/api'

interface Course {
  id: number
  title: string
  description: string | null
  platform: string | null
  url: string | null
  category: string | null
  level: string | null
  duration_hours: number | null
  rating: number | null
}

interface PlanStepPreview {
  title?: string
  description?: string
  status?: string
  duration_minutes?: number
}

interface PlanPreview {
  id: number
  title?: string
  description?: string | null
  progress?: number
  steps?: PlanStepPreview[]
}

const LEVEL_LABELS: Record<string, string> = {
  beginner: 'Начинающий',
  intermediate: 'Средний',
  advanced: 'Продвинутый',
}

const DEMO_COURSES: Course[] = [
  {
    id: -301,
    title: 'Python: слабые темы силлабуса',
    description: 'Практика по файлам, словарям, функциям и небольшим задачам с автопроверкой.',
    platform: 'EduAI Lab',
    url: '#',
    category: 'programming',
    level: 'beginner',
    duration_hours: 12,
    rating: 4.8,
  },
  {
    id: -302,
    title: 'SQL и базы данных для проекта',
    description: 'Запросы, связи таблиц, фильтрация, агрегаты и подготовка данных для FastAPI.',
    platform: 'MKTU Digital Lab',
    url: '#',
    category: 'database',
    level: 'intermediate',
    duration_hours: 10,
    rating: 4.7,
  },
  {
    id: -303,
    title: 'Web-разработка: React + API',
    description: 'Компоненты, формы, роутинг, работа с API и аккуратная сборка учебного интерфейса.',
    platform: 'Yassawi Digital Hub',
    url: '#',
    category: 'frontend',
    level: 'intermediate',
    duration_hours: 16,
    rating: 4.9,
  },
  {
    id: -304,
    title: 'Информационная безопасность: основы',
    description: 'Политики безопасности, учетные записи, сетевые риски и практические чек-листы.',
    platform: 'Cisco NetAcad',
    url: 'https://www.netacad.com/',
    category: 'security',
    level: 'beginner',
    duration_hours: 8,
    rating: 4.6,
  },
]

function extractFocus(plan?: PlanPreview | null) {
  const text = [
    plan?.title,
    plan?.description,
    ...(plan?.steps || []).flatMap((step) => [step.title, step.description]),
  ].filter(Boolean).join(' ')

  const candidates = [
    'Python',
    'SQL',
    'React',
    'API',
    'Web',
    'безопасность',
    'функции',
    'словари',
    'файлы',
    'базы данных',
  ]

  const found = candidates.filter((item) => text.toLowerCase().includes(item.toLowerCase()))
  return found.length ? found.slice(0, 5) : ['Python', 'SQL', 'Web', 'безопасность']
}

function courseMatches(course: Course, focus: string[]) {
  const haystack = `${course.title} ${course.description || ''} ${course.category || ''}`.toLowerCase()
  return focus.some((item) => haystack.includes(item.toLowerCase()))
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [plans, setPlans] = useState<PlanPreview[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get<Course[]>('/courses').catch(() => [] as Course[]),
      api.get<PlanPreview[]>('/ai/plans').catch(() => [] as PlanPreview[]),
    ])
      .then(([courseData, planData]) => {
        setCourses(courseData.length ? courseData : DEMO_COURSES)
        setPlans(Array.isArray(planData) ? planData : [])
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
    </div>
  )

  const activePlan = plans[0] || null
  const focus = extractFocus(activePlan)
  const recommended = courses.filter((course) => courseMatches(course, focus))
  const otherCourses = courses.filter((course) => !courseMatches(course, focus))
  const orderedCourses = [...recommended, ...otherCourses]

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-display font-bold text-black dark:text-white">Курсы</h1>
          <p className="text-black dark:text-gray-400 mt-1">AI-подбор материалов по темам из вашего учебного маршрута</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-2xl border border-primary-300/50 bg-primary-50 px-3 py-2 text-sm font-semibold text-primary-700 dark:border-primary-700/50 dark:bg-primary-900/20 dark:text-primary-300">
          <CpuChipIcon className="w-5 h-5" />
          {recommended.length} рекомендовано
        </div>
      </div>

      <Card variant="gradient" padding="lg" className="overflow-hidden relative">
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary-500/20 blur-3xl" />
        <div className="relative grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6 items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white/70">
              <SparklesIcon className="w-4 h-4 text-cyan-300" />
              AI course map
            </div>
            <h2 className="mt-4 text-2xl font-black text-white">
              {activePlan?.title || 'Подборка по индивидуальному плану'}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
              Курсы сгруппированы по темам, которые чаще всего встречаются в плане: практика, повторение и проектные навыки.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-xl">
            <p className="text-sm font-bold text-white">Фокус на ближайшее обучение</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {focus.map((item) => (
                <span key={item} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-100">{item}</span>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-white/60">
              <ArrowPathIcon className="w-4 h-4" />
              Обновится после изменения AI-плана
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {orderedCourses.map((course) => {
          const matched = courseMatches(course, focus)
          return (
            <Card key={course.id} hover className={`h-full ${matched ? 'border-primary-300/70 dark:border-primary-700/70' : ''}`}>
              <div className="flex h-full flex-col">
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${matched ? 'bg-primary-100 dark:bg-primary-900/30' : 'bg-blue-100 dark:bg-blue-900/30'}`}>
                    <BookOpenIcon className={`w-6 h-6 ${matched ? 'text-primary-500' : 'text-blue-500'}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-black dark:text-white leading-snug">{course.title}</h3>
                      {matched && <CheckCircleIcon className="w-5 h-5 text-emerald-500 shrink-0" />}
                    </div>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      {course.platform && <span className="text-sm text-gray-500">{course.platform}</span>}
                      {course.duration_hours != null && <span className="inline-flex items-center gap-1 text-sm text-gray-400"><ClockIcon className="w-4 h-4" /> {course.duration_hours} ч.</span>}
                      {course.rating != null && <span className="inline-flex items-center gap-1 text-sm text-amber-500"><StarIcon className="w-4 h-4" /> {course.rating}</span>}
                    </div>
                  </div>
                </div>

                {course.description && (
                  <p className="mt-4 text-sm text-black dark:text-gray-300 leading-relaxed line-clamp-3">{course.description}</p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {course.level && (
                    <span className="text-xs px-2 py-1 rounded-full bg-white dark:bg-gray-800 text-black dark:text-gray-300 border border-gray-200 dark:border-white/10">
                      {LEVEL_LABELS[course.level] ?? course.level}
                    </span>
                  )}
                  {course.category && (
                    <span className="text-xs px-2 py-1 rounded-full bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300">
                      {course.category}
                    </span>
                  )}
                </div>

                <div className="mt-auto pt-5">
                  {course.url && course.url !== '#' ? (
                    <a href={course.url} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-500 hover:text-primary-600">
                      Перейти <ArrowTopRightOnSquareIcon className="w-4 h-4" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-400">
                      Демо-материал
                    </span>
                  )}
                </div>
              </div>
            </Card>
          )
        })}
      </div>
    </motion.div>
  )
}
