import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { motion, Variants } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { Card, CardHeader, StatsCard, EduAILoader } from '@/components/ui'
import api from '@/services/api'
import { aiService } from '@/services/aiService'
import { nextLevelAIService, type NextLevelOverview } from '@/services/nextLevelAIService'

import {
  AcademicCapIcon,
  ChartBarIcon,
  CalendarIcon,
  TrophyIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  ArrowTrendingUpIcon,
  SparklesIcon,
  CheckCircleIcon,
  BookOpenIcon,
  CpuChipIcon,
  MapIcon,
  ArrowPathIcon,
  FireIcon,
  UsersIcon,
  UserGroupIcon,
  PencilSquareIcon,
  ClipboardDocumentCheckIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline'

// ─── helpers ────────────────────────────────────
const ADMIN_ROLES = ['admin', 'super_admin', 'it_specialist']
const TEACHER_ROLES = ['teacher', 'curator', 'dean', 'department_head']

function isAdmin(role?: string) { return ADMIN_ROLES.includes(role ?? '') }
function isTeacher(role?: string) { return TEACHER_ROLES.includes(role ?? '') }
function roleLabel(role: string | undefined, t: (key: string, options?: Record<string, unknown>) => string) {
  const key = role ? `roles.${role}` : 'roles.student'
  return t(key, { defaultValue: role?.replace('_', ' ') || t('roles.student') })
}
function greetingKey(date: Date) {
  const hour = date.getHours()
  if (hour < 5) return 'greeting.night'
  if (hour < 12) return 'greeting.morning'
  if (hour < 18) return 'greeting.day'
  return 'greeting.evening'
}
function formatRoom(room?: string | null) {
  if (!room) return '—'
  const value = String(room).trim()
  const roomNumber = value.match(/\d+[A-Za-zА-Яа-я-]*/)?.[0]
  if (/^(\?{1,}|кб|каб|ауд)\.?\s*/i.test(value) && roomNumber) return `Ауд. ${roomNumber}`
  return value
}
function formatScheduleTime(value?: string | null) {
  return value ? value.slice(0, 5) : ''
}

function TimeOfDayIcon({ date }: { date: Date }) {
  const hour = date.getHours()
  const isDay = hour >= 6 && hour < 18
  if (isDay) {
    return (
      <svg viewBox="0 0 32 32" className="h-7 w-7 text-amber-300" aria-hidden="true">
        <circle cx="16" cy="16" r="6" fill="currentColor" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
          <path key={deg} d="M16 2.5v4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" transform={`rotate(${deg} 16 16)`} />
        ))}
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 text-sky-200" aria-hidden="true">
      <path d="M22.8 22.4c-7.3.9-13.2-5-12.3-12.3A9.4 9.4 0 1 0 22.8 22.4Z" fill="currentColor" />
      <circle cx="23.8" cy="9.4" r="1.5" fill="currentColor" opacity=".75" />
      <circle cx="26.2" cy="15.6" r="1" fill="currentColor" opacity=".55" />
    </svg>
  )
}

const metricAccents = {
  sky: {
    border: 'border-sky-200/70 dark:border-sky-400/20',
    bg: 'bg-sky-50/80 dark:bg-sky-400/10',
    icon: 'text-sky-600 dark:text-sky-300',
    value: 'text-sky-600 dark:text-sky-300',
  },
  amber: {
    border: 'border-amber-200/80 dark:border-amber-400/20',
    bg: 'bg-amber-50/80 dark:bg-amber-400/10',
    icon: 'text-amber-600 dark:text-amber-300',
    value: 'text-amber-600 dark:text-amber-300',
  },
  violet: {
    border: 'border-violet-200/80 dark:border-violet-400/20',
    bg: 'bg-violet-50/80 dark:bg-violet-400/10',
    icon: 'text-violet-600 dark:text-violet-300',
    value: 'text-violet-600 dark:text-violet-300',
  },
  emerald: {
    border: 'border-emerald-200/80 dark:border-emerald-400/20',
    bg: 'bg-emerald-50/80 dark:bg-emerald-400/10',
    icon: 'text-emerald-600 dark:text-emerald-300',
    value: 'text-emerald-600 dark:text-emerald-300',
  },
}

type MetricAccent = keyof typeof metricAccents

function OutlineMetricCard({
  title,
  value,
  subtitle,
  icon,
  accent = 'sky',
}: {
  title: string
  value: string | number
  subtitle?: string
  icon: any
  accent?: MetricAccent
}) {
  const styles = metricAccents[accent]
  return (
    <div className={`relative h-full overflow-hidden rounded-3xl border bg-white/80 p-5 shadow-sm backdrop-blur-sm transition hover:-translate-y-1 hover:shadow-lg dark:bg-white/[0.025] ${styles.border}`}>
      <div className={`pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full blur-3xl ${styles.bg}`} />
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">{title}</p>
          <p className={`mt-3 text-3xl font-black leading-none ${styles.value}`}>{value}</p>
          {subtitle && <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-400">{subtitle}</p>}
        </div>
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border bg-white/75 dark:bg-white/[0.035] ${styles.border} ${styles.icon}`}>
          {icon}
        </div>
      </div>
    </div>
  )
}

function TwinLine({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
        <span>{label}</span>
        <span>{Math.round(value)}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

function WavingStudentIcon() {
  return (
    <motion.svg viewBox="0 0 80 80" className="h-16 w-16 text-primary-300" aria-hidden="true">
      <circle cx="40" cy="18" r="9" fill="currentColor" opacity=".9" />
      <path d="M28 34c3-8 21-8 24 0l3 26H25l3-26Z" fill="currentColor" opacity=".35" />
      <path d="M30 36 18 48M50 36l9-10" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
      <motion.path
        d="M60 25 70 18"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        animate={{ rotate: [0, 16, -10, 0] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '60px 25px' }}
      />
      <path d="M32 60 25 73M48 60l8 13" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
      <path d="M35 20c3 2 7 2 10 0" stroke="white" strokeOpacity=".65" strokeWidth="2.5" strokeLinecap="round" />
    </motion.svg>
  )
}

function RecoveryRouteCard() {
  return (
    <Link
      to="/ai/plan"
      className="group block overflow-hidden rounded-3xl border border-violet-200/80 bg-white/85 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg dark:border-violet-300/20 dark:bg-white/[0.025] dark:hover:border-violet-200/45 dark:hover:bg-white/[0.05]"
    >
      <div className="flex items-center gap-4">
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl border border-violet-200 bg-violet-50 text-sky-500 dark:border-violet-300/20 dark:bg-violet-400/10">
          <WavingStudentIcon />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black uppercase tracking-[0.14em] text-violet-500 dark:text-violet-200">Next Level AI</p>
          <h3 className="mt-1 text-xl font-black leading-tight text-slate-950 dark:text-white">AI-маршрут восстановления</h3>
          <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-600 dark:text-slate-400">Открыть режим с боссом, картой ошибок, дебатом и прогнозом двойника.</p>
        </div>
        <ArrowRightIcon className="h-5 w-5 text-violet-500 transition group-hover:translate-x-1 dark:text-violet-200" />
      </div>
    </Link>
  )
}

function QuickAction({ label, icon }: { label: string; icon: any }) {
  return (
    <div className="flex min-h-[88px] items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/80 p-4 text-slate-900 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md dark:border-white/10 dark:bg-white/[0.025] dark:text-white dark:hover:border-primary-300/35 dark:hover:bg-white/[0.045]">
      <span className="text-sm font-black">{label}</span>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-500 dark:border-white/10 dark:bg-white/[0.035] dark:text-primary-300">
        {icon}
      </span>
    </div>
  )
}

interface DashboardPlanStep {
  id: number
  order: number
  title: string
  status: string
}

interface DashboardPlan {
  id: number
  title: string
  status: string
  progress: number
  end_date?: string | null
  steps?: DashboardPlanStep[]
}

// ─── DashboardPage ──────────────────────────────
export default function DashboardPage() {
  const { user, isLoading } = useAuthStore()
  const { t } = useTranslation()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  // Wait for user data to load
  if (isLoading || !user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <EduAILoader label="EduAI открывает платформу" />
      </div>
    )
  }

  // ── Admins go straight to /admin ──
  if (isAdmin(user?.role)) {
    return <Navigate to="/admin" replace />
  }

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
  }
  const itemVariants: Variants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }
  const greeting = t(greetingKey(now))
  const currentRoleLabel = roleLabel(user?.role, t)

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      {/* Welcome */}
      <motion.div variants={itemVariants}>
        <div className="relative overflow-hidden rounded-[2rem] bg-white/[0.02] border border-white/10 shadow-2xl p-6 sm:p-10 z-10 w-full group transition-all duration-500 backdrop-blur-sm">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(14,165,233,0.10),transparent_28%),radial-gradient(circle_at_92%_22%,rgba(139,92,246,0.10),transparent_26%)] z-[5]" />

          <div className="flex flex-col sm:flex-row items-center justify-between relative z-20 gap-4 sm:gap-6">
            <div className="flex-1 w-full flex flex-col justify-center">
              <div className="mb-2 flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <p className="font-semibold tracking-wider uppercase text-xs sm:text-sm">{greeting}</p>
                <TimeOfDayIcon date={now} />
              </div>
              <h1 className="text-3xl sm:text-5xl font-display font-black text-transparent bg-clip-text bg-gradient-to-r from-primary-600 to-indigo-500 dark:from-primary-400 dark:to-indigo-300 drop-shadow-sm leading-tight">
                {user?.first_name} {user?.last_name}
              </h1>
              
              <div className="mt-6 flex items-center">
                <div className="relative group/badge flex items-center justify-center">
                  <div className="relative flex items-center px-5 py-2 bg-transparent rounded-full border border-primary-300/25 shadow-sm">
                    <SparklesIcon className="w-5 h-5 mt-[-1px] mr-2 text-primary-500" />
                    <span className="text-sm font-bold text-gray-800 dark:text-gray-100 capitalize tracking-wide">{currentRoleLabel}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="hidden sm:block relative mr-4 md:mr-10 xl:mr-16">
              <div className="relative w-28 h-28 rounded-full border border-primary-300/30 bg-white/[0.03] p-[3px] shadow-xl hover:scale-105 transition-transform duration-300">
                <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt={user.first_name} className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-br from-primary-500 to-accent-500">
                      {user?.first_name?.[0]}{user?.last_name?.[0]}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Role-specific content */}
      {isAdmin(user?.role) ? (
        <AdminDashboard itemVariants={itemVariants} />
      ) : isTeacher(user?.role) ? (
        <TeacherDashboard itemVariants={itemVariants} />
      ) : (
        <StudentDashboard itemVariants={itemVariants} />
      )}

      {/* Quick Actions – role-aware */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader title="Быстрые действия" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {isTeacher(user?.role) ? (<>
              <Link to="/teacher/groups">
                <QuickAction label="Мои группы" icon={<UserGroupIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/teacher/grades">
                <QuickAction label="Журнал оценок" icon={<PencilSquareIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/teacher/attendance">
                <QuickAction label="Посещаемость" icon={<ClipboardDocumentCheckIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/ai/analysis">
                <QuickAction label="Анализ студентов" icon={<ChartBarIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/ai/chat">
                <QuickAction label="AI Ассистент" icon={<ChatBubbleLeftRightIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/education/schedule">
                <QuickAction label="Расписание" icon={<CalendarIcon className="w-5 h-5" />} />
              </Link>
            </>) : (<>
              <Link to="/ai/chat">
                <QuickAction label="AI Чат" icon={<ChatBubbleLeftRightIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/smart">
                <QuickAction label="Smart Learning" icon={<CpuChipIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/smart/graph">
                <QuickAction label="Граф знаний" icon={<MapIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/smart/repetition">
                <QuickAction label="Повторение" icon={<ArrowPathIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/smart/streaks">
                <QuickAction label="Стрики" icon={<FireIcon className="w-5 h-5" />} />
              </Link>
              <Link to="/education/grades">
                <QuickAction label="Оценки" icon={<ChartBarIcon className="w-5 h-5" />} />
              </Link>
            </>)}
          </div>
        </Card>
      </motion.div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════
// ADMIN DASHBOARD
// ═══════════════════════════════════════════
function AdminDashboard({ itemVariants }: { itemVariants: Variants }) {
  const [stats, setStats] = useState<Record<string, any> | null>(null)

  useEffect(() => {
    api.get<Record<string, any>>('/admin/dashboard')
      .then(setStats)
      .catch(() => { })
  }, [])

  return (
    <>
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Пользователей" value={stats?.users?.total?.toLocaleString() ?? '—'}
          icon={<UsersIcon className="w-6 h-6" />} iconColor="primary" />
        <StatsCard title="Студентов" value={stats?.students?.total?.toLocaleString() ?? '—'}
          icon={<AcademicCapIcon className="w-6 h-6" />} iconColor="accent" />
        <StatsCard title="Преподавателей" value={stats?.teachers?.total?.toLocaleString() ?? '—'}
          icon={<UserGroupIcon className="w-6 h-6" />} iconColor="secondary" />
        <StatsCard title="Групп" value={stats?.groups?.total?.toLocaleString() ?? '—'}
          icon={<BookOpenIcon className="w-6 h-6" />} iconColor="warning" />
      </motion.div>

      <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="AI Провайдеры" action={<Link to="/admin/api-keys" className="text-sm text-primary-500">Подробнее →</Link>} />
          {stats?.ai && Object.entries(stats.ai as Record<string, any>).map(([name, h]: [string, any]) => (
            <div key={name} className="flex items-center justify-between p-3 mb-2 bg-white dark:bg-gray-800 rounded-xl">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${h.available ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="font-medium capitalize">{name}</span>
              </div>
              <span className="text-sm text-gray-500">{h.total_requests} запросов</span>
            </div>
          ))}
        </Card>
        <Card>
          <CardHeader title="Последние пользователи" action={<Link to="/admin/users" className="text-sm text-primary-500">Все →</Link>} />
          <div className="space-y-3">
            {stats?.recent_users?.map((u: any) => (
              <div key={u.id} className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-gray-800">
                <div>
                  <p className="text-sm font-medium text-black dark:text-white">{u.name}</p>
                <p className="text-xs text-black dark:text-gray-400 capitalize">{u.role?.replace('_', ' ')}</p>
                </div>
                <span className="text-xs text-gray-500">{new Date(u.created_at).toLocaleDateString('ru-RU')}</span>
              </div>
            ))}
          </div>
        </Card>
      </motion.div>
    </>
  )
}

// ═══════════════════════════════════════════
// TEACHER DASHBOARD
// ═══════════════════════════════════════════
function TeacherDashboard({ itemVariants }: { itemVariants: Variants }) {
  const [dash, setDash] = useState<Record<string, any> | null>(null)
  const [schedule, setSchedule] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get<Record<string, any>>('/users/me/dashboard').catch(() => null),
      api.get<any[]>('/schedule', { params: { today: true } }).catch(() => []),
    ]).then(([d, s]) => {
      setDash(d)
      setSchedule(Array.isArray(s) ? s : [])
    }).finally(() => setLoading(false))
  }, [])

  const tp = dash?.teacher_profile
  const groups = dash?.curated_groups ?? []
  const subjects = dash?.my_subjects ?? []
  const studentCount = dash?.curated_student_count ?? 0

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <EduAILoader label="EduAI загружает данные" />
    </div>
  )

  return (
    <>
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Мои студенты" value={String(studentCount)}
          icon={<AcademicCapIcon className="w-6 h-6" />} iconColor="primary" />
        <StatsCard title="Предметов" value={String(subjects.length)}
          icon={<BookOpenIcon className="w-6 h-6" />} iconColor="accent" />
        <StatsCard title="Курируемых групп" value={String(groups.length)}
          icon={<UserGroupIcon className="w-6 h-6" />} iconColor="secondary" />
        <StatsCard title="Занятий сегодня" value={String(schedule.length)}
          icon={<CalendarIcon className="w-6 h-6" />} iconColor="warning" />
      </motion.div>

      <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Teacher profile & subjects */}
        <Card>
          <CardHeader title="Мой профиль" />
          {tp && (
            <div className="space-y-3 mb-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-gray-800">
                <span className="text-sm text-gray-500">Должность</span>
                <span className="text-sm font-medium text-black dark:text-white">{tp.position || '—'}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-gray-800">
                <span className="text-sm text-gray-500">Степень</span>
                <span className="text-sm font-medium text-black dark:text-white">{tp.academic_degree || '—'}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-gray-800">
                <span className="text-sm text-gray-500">Стаж</span>
                <span className="text-sm font-medium text-black dark:text-white">{tp.experience_years ? `${tp.experience_years} лет` : '—'}</span>
              </div>
            </div>
          )}
          <CardHeader title="Мои предметы" />
          <div className="space-y-2">
            {subjects.length === 0 && <p className="text-black dark:text-gray-400 text-sm">Предметы не назначены</p>}
            {subjects.map((s: any) => (
              <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-gray-800">
                <BookOpenIcon className="w-5 h-5 text-accent-500" />
                <div>
                  <p className="font-medium text-black dark:text-white text-sm">{s.name}</p>
                  <p className="text-xs text-gray-500">{s.credits} кр. • {s.semester}-й семестр</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Curated groups + schedule */}
        <div className="space-y-6">
          <Card>
            <CardHeader title="Курируемые группы" action={<Link to="/teacher/students" className="text-sm text-primary-500">Студенты →</Link>} />
            <div className="space-y-2">
              {groups.length === 0 && <p className="text-black dark:text-gray-400 text-sm">Нет курируемых групп</p>}
              {groups.map((g: any) => (
                <div key={g.id} className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-gray-800">
                  <div className="flex items-center gap-2">
                    <UserGroupIcon className="w-5 h-5 text-secondary-500" />
                    <span className="font-medium text-black dark:text-white text-sm">{g.name}</span>
                  </div>
                  <span className="text-xs text-gray-500">{g.student_count} студ.</span>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader title="Расписание" subtitle={new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}
              action={<Link to="/education/schedule" className="text-sm text-primary-500">Всё →</Link>} />
            <div className="space-y-2">
              {schedule.length === 0 && <p className="text-black dark:text-gray-400 text-sm">Нет занятий</p>}
              {schedule.slice(0, 5).map((s: any) => (
                <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-gray-800">
                  <ClockIcon className="w-5 h-5 text-primary-500" />
                  <div className="flex-1">
                    <p className="font-medium text-black dark:text-white text-sm">{s.subject?.name ?? 'Предмет'}</p>
                    <p className="text-xs text-gray-500">{formatScheduleTime(s.start_time)} — {formatScheduleTime(s.end_time)} • {formatRoom(s.room)}</p>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">{
                    s.lesson_type === 'lecture' ? 'Лекция' : s.lesson_type === 'lab' ? 'Лаб.' : 'Семинар'
                  }</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader title="AI Инструменты" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Link to="/ai/chat" className="p-4 rounded-xl bg-gradient-to-r from-primary-50 to-secondary-50 dark:from-primary-900/20 dark:to-secondary-900/20 border border-primary-100 dark:border-primary-800/30 hover:shadow-sm transition-shadow">
              <div className="flex gap-3 items-center">
                <ChatBubbleLeftRightIcon className="w-6 h-6 text-primary-500" />
                <div>
                  <p className="font-medium text-black dark:text-white text-sm">AI Ассистент</p>
                  <p className="text-xs text-gray-500">Анализ успеваемости, генерация тестов</p>
                </div>
              </div>
            </Link>
            <Link to="/smart" className="p-4 rounded-xl bg-gradient-to-r from-accent-50 to-warning-50 dark:from-accent-900/20 dark:to-warning-900/20 border border-accent-100 dark:border-accent-800/30 hover:shadow-sm transition-shadow">
              <div className="flex gap-3 items-center">
                <SparklesIcon className="w-6 h-6 text-accent-500" />
                <div>
                  <p className="font-medium text-black dark:text-white text-sm">Индив. планы</p>
                  <p className="text-xs text-gray-500">Создание планов обучения для студентов</p>
                </div>
              </div>
            </Link>
          </div>
        </Card>
      </motion.div>
    </>
  )
}

// ═══════════════════════════════════════════
// STUDENT DASHBOARD
// ═══════════════════════════════════════════
function StudentDashboard({ itemVariants }: { itemVariants: Variants }) {
  const [dash, setDash] = useState<Record<string, any> | null>(null)
  const [schedule, setSchedule] = useState<any[]>([])
  const [plans, setPlans] = useState<DashboardPlan[]>([])
  const [nextLevel, setNextLevel] = useState<NextLevelOverview | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get<Record<string, any>>('/users/me/dashboard').catch(() => null),
      api.get<any[]>('/schedule', { params: { today: true } }).catch(() => []),
      aiService.getPlans().catch(() => []),
      nextLevelAIService.overview().catch(() => null),
    ]).then(([d, s, p, nl]) => {
      setDash(d)
      setSchedule(Array.isArray(s) ? s : [])
      setPlans(Array.isArray(p) ? p as DashboardPlan[] : [])
      setNextLevel(nl)
    }).finally(() => setLoading(false))
  }, [])

  const sp = dash?.student_profile
  const gpa = sp?.gpa
  const pts = dash?.points
  const subjectAvg = dash?.subject_averages ?? []
  const grades = Array.isArray(dash?.grades) ? dash.grades : []
  const group = dash?.group
  const activePlan = plans.find(plan => plan.status === 'active') ?? plans[0] ?? null
  const planSteps = [...(activePlan?.steps ?? [])].sort((a, b) => a.order - b.order)
  const planDone = planSteps.filter(step => step.status === 'completed').length
  const nextPlanStep = planSteps.find(step => step.status !== 'completed') ?? null
  const planProgress = activePlan
    ? Math.round(activePlan.progress ?? (planSteps.length ? (planDone / planSteps.length) * 100 : 0))
    : 0
  const weakSubjects = [...subjectAvg]
    .map((item: any) => ({ ...item, average: Number(item.average ?? 0) }))
    .sort((a: any, b: any) => a.average - b.average)
    .slice(0, 3)
  const weakestSubject = weakSubjects[0] ?? null
  const latestGrade = grades[0] ?? null
  const latestGradeScore = latestGrade ? Math.round(Number(latestGrade.score ?? 0)) : null
  const latestGradePercent = latestGrade ? Math.round((Number(latestGrade.score ?? 0) / Math.max(1, Number(latestGrade.max_score ?? 100))) * 100) : 0
  const twinStudent = Math.round(nextLevel?.digital_twin.current_forecast ?? (gpa ? Math.min(100, Number(gpa) * 25) : 0))
  const twinImproved = Math.round(nextLevel?.digital_twin.improved_forecast ?? Math.min(100, twinStudent + 12))
  const recommendedSubject = weakestSubject?.subject_name ?? latestGrade?.subject ?? 'учебе'
  const recommendationAction = weakestSubject && Number(weakestSubject.average) < 70
    ? `Разберите слабое место по предмету «${recommendedSubject}» и запустите маршрут восстановления.`
    : latestGradeScore != null && latestGradeScore < 75
      ? `Последняя оценка ${latestGradeScore}. Закройте пробел по предмету «${recommendedSubject}» до следующей недели.`
      : activePlan && nextPlanStep
        ? `Следующий шаг плана: ${nextPlanStep.title}.`
        : 'Спросите AI по текущей теме или откройте рекомендации Smart для точного действия.'
  const recommendationReason = weakestSubject && Number(weakestSubject.average) < 70
    ? `Средний балл ${Math.round(Number(weakestSubject.average))}. Это сейчас сильнее всего влияет на общий прогресс.`
    : latestGradeScore != null
      ? `Последняя оценка по предмету «${latestGrade?.subject ?? '—'}» уже учтена в аналитике.`
      : 'Рекомендация обновится после появления оценок или шагов индивидуального плана.'

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <EduAILoader label="EduAI загружает данные" />
    </div>
  )

  return (
    <>
      {/* Stats */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link to="/education/grades" className="block transition-transform hover:-translate-y-1">
          <OutlineMetricCard title="GPA" value={gpa != null ? Number(gpa).toFixed(2) : '—'}
            subtitle={gpa != null ? (gpa >= 3.5 ? 'Отлично' : gpa >= 3.0 ? 'Хорошо' : gpa >= 2.5 ? 'Удовлетв.' : 'Нужно улучшить') : undefined}
            icon={<AcademicCapIcon className="w-6 h-6" />} accent="sky" />
        </Link>
        <Link to="/bonuses" className="block transition-transform hover:-translate-y-1">
          <OutlineMetricCard title="Баллы" value={pts?.total_points?.toLocaleString() ?? '0'}
            subtitle={pts?.available_points != null ? `Доступно: ${pts.available_points}` : undefined}
            icon={<TrophyIcon className="w-6 h-6" />} accent="amber" />
        </Link>
        <Link to="/smart/streaks" className="block transition-transform hover:-translate-y-1">
          <OutlineMetricCard title="Уровень" value={pts?.level ?? '1'}
            subtitle={pts?.streak ? `Стрик: ${pts.streak} дн.` : undefined}
            icon={<ArrowTrendingUpIcon className="w-6 h-6" />} accent="violet" />
        </Link>
        <Link to={group?.id ? `/groups/${group.id}` : '/groups'} className="block transition-transform hover:-translate-y-1">
          <OutlineMetricCard title="Группа" value={group?.name ?? '—'}
            subtitle={sp?.current_course ? `${sp.current_course} курс` : undefined}
            icon={<UserGroupIcon className="w-6 h-6" />} accent="emerald" />
        </Link>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subject averages + Schedule */}
        <motion.div variants={itemVariants} className="lg:col-span-2 space-y-6">
          {/* Weekly Focus & Achievements */}
          <Card>
            <CardHeader title="Фокус недели" action={<Link to="/ai/plan" className="text-sm text-primary-500 hover:text-primary-600 font-medium">Мой план →</Link>} />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link to="/ai/plan" className="block rounded-2xl border border-sky-200 bg-sky-50/70 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md dark:border-primary-300/25 dark:bg-primary-400/10 dark:hover:border-primary-200/45">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200 bg-white/70 dark:border-primary-300/25 dark:bg-primary-400/10">
                    <BookOpenIcon className="w-5 h-5 text-sky-600 dark:text-primary-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-slate-950 dark:text-white">Индивидуальный план</p>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">{activePlan ? `${planDone} из ${planSteps.length} шагов` : 'маршрут еще не создан'}</p>
                  </div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div className="h-full rounded-full bg-sky-400" style={{ width: `${planProgress}%` }} />
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-semibold text-slate-600 dark:text-slate-400">{nextPlanStep?.title ?? 'Перейти к маршруту восстановления'}</p>
              </Link>

              <Link to="/ai/plan" className="block rounded-2xl border border-violet-200 bg-violet-50/70 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md dark:border-violet-300/25 dark:bg-violet-400/10 dark:hover:border-violet-200/45">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-black text-slate-950 dark:text-white">Цифровой двойник</p>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">прогноз Next Level AI</p>
                  </div>
                  <span className="text-sm font-black text-emerald-500 dark:text-emerald-300">+{Math.max(0, twinImproved - twinStudent)}</span>
                </div>
                <div className="mt-4 space-y-3">
                  <TwinLine label="я" value={twinStudent} color="#38bdf8" />
                  <TwinLine label="двойник" value={twinImproved} color="#a78bfa" />
                </div>
              </Link>

              <Link to="/education/grades" className="block rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md dark:border-amber-300/25 dark:bg-amber-400/10">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200 bg-white/70 dark:border-amber-300/25 dark:bg-amber-400/10">
                      <ChartBarIcon className="h-5 w-5 text-amber-600 dark:text-amber-300" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-slate-950 dark:text-white">Оценки</p>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">{latestGrade ? latestGrade.subject : 'последних оценок нет'}</p>
                    </div>
                  </div>
                  <span className={`text-xl font-black ${latestGradeScore == null ? 'text-slate-400' : latestGradeScore < 60 ? 'text-rose-500 dark:text-rose-300' : 'text-amber-600 dark:text-amber-300'}`}>
                    {latestGradeScore ?? '—'}
                  </span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div className={`h-full rounded-full ${latestGradeScore != null && latestGradeScore < 60 ? 'bg-rose-400' : 'bg-amber-400'}`} style={{ width: `${latestGrade ? Math.min(100, latestGradePercent) : 0}%` }} />
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {latestGrade ? `Последняя оценка: ${new Date(latestGrade.graded_at).toLocaleDateString('ru-RU')}` : 'Когда появится новая оценка, она будет здесь.'}
                </p>
              </Link>
            </div>
          </Card>

          {/* Schedule */}
          <Card>
            <CardHeader title="Расписание"
              subtitle={new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}
              action={<Link to="/education/schedule" className="text-sm text-primary-500 hover:text-primary-600">Всё расписание →</Link>} />
            <div className="space-y-3">
              {schedule.length === 0 && <p className="text-black dark:text-gray-400 text-sm">Нет занятий</p>}
              {schedule.slice(0, 5).map((item: any, index: number) => (
                <motion.div key={item.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.1 }}
                  className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50/50 dark:bg-dark-200/50 backdrop-blur-sm border border-gray-100 dark:border-white/5 hover:shadow-md transition-all group hover:-translate-y-0.5">
                  <div className="w-12 h-12 rounded-xl bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center">
                    <ClockIcon className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-black dark:text-white truncate">{item.subject?.name ?? 'Предмет'}</p>
                    <p className="text-sm text-black dark:text-gray-400">{formatScheduleTime(item.start_time)} — {formatScheduleTime(item.end_time)} • {formatRoom(item.room)}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${item.lesson_type === 'lecture' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                      item.lesson_type === 'lab' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                        'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300'
                    }`}>
                    {item.lesson_type === 'lecture' ? 'Лекция' : item.lesson_type === 'lab' ? 'Лаб.' : 'Семинар'}
                  </span>
                </motion.div>
              ))}
            </div>
          </Card>
        </motion.div>

        {/* Right sidebar: Profile + AI */}
        <motion.div variants={itemVariants} className="space-y-6">
          {/* Student profile summary */}
          <Card>
            <CardHeader title="Мой профиль" />
            <div className="space-y-2">
              {sp && (
                <>
                  <div className="flex justify-between p-2 rounded-lg bg-white dark:bg-gray-800">
                    <span className="text-xs text-gray-500">Студ. ID</span>
                    <span className="text-xs font-medium text-black dark:text-white">{sp.student_id}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-white dark:bg-gray-800">
                    <span className="text-xs text-gray-500">Кредиты</span>
                    <span className="text-xs font-medium text-black dark:text-white">{sp.total_credits ?? 0}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-white dark:bg-gray-800">
                    <span className="text-xs text-gray-500">Форма</span>
                    <span className="text-xs font-medium text-black dark:text-white">{
                      sp.education_type === 'full_time' ? 'Очная' : sp.education_type === 'part_time' ? 'Заочная' : sp.education_type ?? '—'
                    }</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-white dark:bg-gray-800">
                    <span className="text-xs text-gray-500">Оплата</span>
                    <span className="text-xs font-medium text-black dark:text-white">{
                      sp.payment_type === 'grant' ? 'Грант' : sp.payment_type === 'contract' ? 'Контракт' : sp.payment_type ?? '—'
                    }</span>
                  </div>
                  {sp.scholarship_status && (
                    <div className="flex justify-between p-2 rounded-lg bg-green-50 dark:bg-green-900/20">
                      <span className="text-xs text-green-600">Стипендия</span>
                      <CheckCircleIcon className="w-4 h-4 text-green-500" />
                    </div>
                  )}
                </>
              )}
            </div>
          </Card>

          <RecoveryRouteCard />

          {/* AI Insights */}
          <Card>
            <CardHeader title="AI Рекомендации"
              action={<Link to="/smart/recommendations" className="text-sm text-primary-500 hover:text-primary-600">Подробнее →</Link>} />
            <div className="space-y-3">
              <div className="rounded-2xl border border-violet-200 bg-violet-50/80 p-4 shadow-sm dark:border-violet-300/20 dark:bg-violet-400/10">
                <div className="flex gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-400/15 dark:text-violet-200">
                    <SparklesIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-950 dark:text-white">Что сделать сейчас</p>
                    <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-700 dark:text-slate-300">{recommendationAction}</p>
                  </div>
                </div>
                <div className="mt-3 rounded-xl border border-white/70 bg-white/70 p-3 text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-black/15 dark:text-slate-400">
                  {recommendationReason}
                </div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link to="/smart/recommendations" className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-center text-sm font-black text-sky-700 transition hover:border-sky-300 hover:bg-sky-100 dark:border-sky-300/20 dark:bg-sky-400/10 dark:text-sky-200">
                Открыть советы
              </Link>
              <Link to="/ai/chat" className="rounded-xl bg-gradient-to-r from-primary-500 to-secondary-500 px-4 py-3 text-center text-sm font-black text-white transition hover:from-primary-600 hover:to-secondary-600">
                Спросить AI
              </Link>
            </div>
          </Card>
        </motion.div>
      </div>
    </>
  )
}


