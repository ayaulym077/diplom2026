import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { motion, Variants } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { Card, CardHeader, StatsCard, MiniStatsCard } from '@/components/ui'
import api from '@/services/api'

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

// ─── DashboardPage ──────────────────────────────
export default function DashboardPage() {
  const { user, isLoading } = useAuthStore()
  const { t } = useTranslation()
  const [now, setNow] = useState(() => new Date())
  const [randomGif, setRandomGif] = useState('')

  const ANIMGIFS = [
    'Davsan.gif', 'laughing cat.gif', 
    'Loader cat.gif', 'STUDENT (1).gif', 'STUDENT.gif', 'Studentw.gif'
  ]

  useEffect(() => {
    setRandomGif(ANIMGIFS[Math.floor(Math.random() * ANIMGIFS.length)])
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  // Wait for user data to load
  if (isLoading || !user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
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
        <div className="relative overflow-hidden rounded-[2rem] bg-white/80 dark:bg-transparent border border-gray-200 dark:border-white/10 shadow-2xl p-6 sm:p-10 z-10 w-full group transition-all duration-500 backdrop-blur-sm">
          
          {/* Animated GIF Background using object-contain - No Blur */}
          {randomGif && (
            <img 
              src={`/animgifs/${encodeURIComponent(randomGif)}`} 
              alt="background animation" 
              className="absolute top-0 bottom-0 right-20 sm:right-28 md:right-36 lg:right-44 w-[52%] max-w-[620px] h-full object-contain object-center opacity-90 z-0 pointer-events-none mix-blend-darken dark:mix-blend-screen"
            />
          )}

          {/* Smooth side gradient so the text is fully readable */}
          <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/70 to-transparent dark:from-black/45 dark:via-black/20 dark:to-transparent z-[5]" />

          <div className="flex flex-col sm:flex-row items-center justify-between relative z-20 gap-4 sm:gap-6">
            <div className="flex-1 w-full flex flex-col justify-center">
              <p className="text-gray-500 dark:text-gray-400 font-semibold tracking-wider uppercase text-xs sm:text-sm mb-1">{greeting}</p>
              <h1 className="text-3xl sm:text-5xl font-display font-black text-transparent bg-clip-text bg-gradient-to-r from-primary-600 to-indigo-500 dark:from-primary-400 dark:to-indigo-300 drop-shadow-sm leading-tight">
                {user?.first_name} {user?.last_name}
              </h1>
              
              <div className="mt-5 flex items-center">
                <div className="relative group/badge flex items-center justify-center">
                  <div className="absolute -inset-1 bg-gradient-to-r from-primary-500 to-accent-500 rounded-full blur opacity-25 group-hover/badge:opacity-50 transition duration-500"></div>
                  <div className="relative flex items-center px-5 py-2 bg-white dark:bg-slate-800 rounded-full border border-gray-100 dark:border-slate-700 shadow-sm">
                    <SparklesIcon className="w-5 h-5 mt-[-1px] mr-2 text-primary-500" />
                    <span className="text-sm font-bold text-gray-800 dark:text-gray-100 capitalize tracking-wide">{currentRoleLabel}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="hidden sm:block relative mr-4 md:mr-10 xl:mr-16">
              {/* Circular Avatar background glow */}
              <div className="absolute -inset-3 bg-gradient-to-bl from-accent-400 via-primary-500 to-indigo-500 rounded-full blur-lg opacity-40 animate-pulse shadow-2xl"></div>
              
              <div className="relative w-28 h-28 rounded-full bg-gradient-to-tr from-primary-500 to-accent-500 p-[3px] shadow-xl hover:scale-105 transition-transform duration-300">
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
                <MiniStatsCard label="Мои группы" value="" icon={<UserGroupIcon className="w-5 h-5" />} color="primary" />
              </Link>
              <Link to="/teacher/grades">
                <MiniStatsCard label="Журнал оценок" value="" icon={<PencilSquareIcon className="w-5 h-5" />} color="accent" />
              </Link>
              <Link to="/teacher/attendance">
                <MiniStatsCard label="Посещаемость" value="" icon={<ClipboardDocumentCheckIcon className="w-5 h-5" />} color="secondary" />
              </Link>
              <Link to="/ai/analysis">
                <MiniStatsCard label="Анализ студентов" value="" icon={<ChartBarIcon className="w-5 h-5" />} color="warning" />
              </Link>
              <Link to="/ai/chat">
                <MiniStatsCard label="AI Ассистент" value="" icon={<ChatBubbleLeftRightIcon className="w-5 h-5" />} color="success" />
              </Link>
              <Link to="/education/schedule">
                <MiniStatsCard label="Расписание" value="" icon={<CalendarIcon className="w-5 h-5" />} color="danger" />
              </Link>
            </>) : (<>
              <Link to="/ai/chat">
                <MiniStatsCard label="AI Чат" value="" icon={<ChatBubbleLeftRightIcon className="w-5 h-5" />} color="primary" />
              </Link>
              <Link to="/smart">
                <MiniStatsCard label="Smart Learning" value="" icon={<CpuChipIcon className="w-5 h-5" />} color="accent" />
              </Link>
              <Link to="/smart/graph">
                <MiniStatsCard label="Граф знаний" value="" icon={<MapIcon className="w-5 h-5" />} color="secondary" />
              </Link>
              <Link to="/smart/repetition">
                <MiniStatsCard label="Повторение" value="" icon={<ArrowPathIcon className="w-5 h-5" />} color="warning" />
              </Link>
              <Link to="/smart/streaks">
                <MiniStatsCard label="Стрики" value="" icon={<FireIcon className="w-5 h-5" />} color="danger" />
              </Link>
              <Link to="/education/grades">
                <MiniStatsCard label="Оценки" value="" icon={<ChartBarIcon className="w-5 h-5" />} color="success" />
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
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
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

  const sp = dash?.student_profile
  const gpa = sp?.gpa
  const pts = dash?.points
  const subjectAvg = dash?.subject_averages ?? []
  const group = dash?.group

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <>
      {/* Stats */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link to="/education/grades" className="block transition-transform hover:-translate-y-1">
          <StatsCard title="GPA" value={gpa != null ? Number(gpa).toFixed(2) : '—'}
            subtitle={gpa != null ? (gpa >= 3.5 ? 'Отлично' : gpa >= 3.0 ? 'Хорошо' : gpa >= 2.5 ? 'Удовлетв.' : 'Нужно улучшить') : undefined}
            icon={<AcademicCapIcon className="w-6 h-6" />} iconColor="primary" />
        </Link>
        <Link to="/bonuses" className="block transition-transform hover:-translate-y-1">
          <StatsCard title="Баллы" value={pts?.total_points?.toLocaleString() ?? '0'}
            subtitle={pts?.available_points != null ? `Доступно: ${pts.available_points}` : undefined}
            icon={<TrophyIcon className="w-6 h-6" />} iconColor="warning" />
        </Link>
        <Link to="/smart/streaks" className="block transition-transform hover:-translate-y-1">
          <StatsCard title="Уровень" value={pts?.level ?? '1'}
            subtitle={pts?.streak ? `Стрик: ${pts.streak} дн.` : undefined}
            icon={<ArrowTrendingUpIcon className="w-6 h-6" />} iconColor="secondary" />
        </Link>
        <Link to={group?.id ? `/groups/${group.id}` : '/groups'} className="block transition-transform hover:-translate-y-1">
          <StatsCard title="Группа" value={group?.name ?? '—'}
            subtitle={sp?.current_course ? `${sp.current_course} курс` : undefined}
            icon={<UserGroupIcon className="w-6 h-6" />} iconColor="accent" />
        </Link>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subject averages + Schedule */}
        <motion.div variants={itemVariants} className="lg:col-span-2 space-y-6">
          {/* Weekly Focus & Achievements */}
          <Card>
            <CardHeader title="Фокус недели" action={<Link to="/smart" className="text-sm text-primary-500 hover:text-primary-600 font-medium">Мой план →</Link>} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-primary-50 to-secondary-50 dark:from-primary-900/10 dark:to-secondary-900/10 border border-primary-100 dark:border-primary-500/20 relative overflow-hidden group">
                <div className="absolute -right-4 -bottom-4 bg-primary-500/10 w-24 h-24 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-white dark:bg-dark-100 flex items-center justify-center shadow-sm">
                    <FireIcon className="w-5 h-5 text-orange-500" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Держи темп!</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Стрик: {pts?.streak || 0} дней</p>
                  </div>
                </div>
                <div className="w-full bg-white/50 dark:bg-dark-200/50 rounded-full h-2 mt-2 overflow-hidden">
                  <div className="bg-gradient-to-r from-orange-400 to-red-500 h-2 rounded-full" style={{ width: `${pts?.xp && pts?.xp > 0 ? Math.min(Math.round((pts.xp / (pts.xp + 100)) * 100), 100) : 0}%` }} />
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-2">Уровень {pts?.level || 1} · {pts?.xp || 0} XP</p>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/10 dark:to-teal-900/10 border border-emerald-100 dark:border-emerald-500/20 relative overflow-hidden group">
                <div className="absolute -right-4 -bottom-4 bg-emerald-500/10 w-24 h-24 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500" />
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-white dark:bg-dark-100 flex items-center justify-center shadow-sm">
                    <CheckCircleIcon className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Задания</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">На этой неделе</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm font-medium mt-3">
                  <span className="text-emerald-700 dark:text-emerald-400">{pts?.total_points || 0} баллов</span>
                  <span className="text-gray-500">{pts?.available_points || 0} доступно</span>
                </div>
              </div>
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

          {/* AI Insights */}
          <Card>
            <CardHeader title="AI Рекомендации"
              action={<Link to="/ai/analysis" className="text-sm text-primary-500 hover:text-primary-600">Подробнее →</Link>} />
            <div className="space-y-3">
              {gpa != null && gpa < 3.0 && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800/30">
                  <div className="flex gap-3">
                    <SparklesIcon className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-700 dark:text-red-300">Ваш GPA ниже 3.0. AI может помочь составить план улучшения!</p>
                  </div>
                </div>
              )}
              {gpa != null && gpa >= 3.5 && (
                <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800/30">
                  <div className="flex gap-3">
                    <CheckCircleIcon className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-green-700 dark:text-green-300">Отличная успеваемость! Продолжайте в том же духе</p>
                  </div>
                </div>
              )}
              {subjectAvg.some((s: any) => Number(s.average) < 60) && (
                <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-100 dark:border-yellow-800/30">
                  <div className="flex gap-3">
                    <SparklesIcon className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-yellow-700 dark:text-yellow-300">
                      Есть слабые предметы. Попросите AI составить план подтягивания!
                    </p>
                  </div>
                </div>
              )}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-primary-500/10 to-secondary-500/10 backdrop-blur-md border border-primary-500/20 shadow-sm transition-all hover:shadow-lg mt-2">
                <div className="flex gap-3">
                  <SparklesIcon className="w-5 h-5 text-primary-600 dark:text-primary-400 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-black dark:text-gray-300">Задайте AI любой вопрос по учебе!</p>
                </div>
              </div>
            </div>
            <Link to="/ai/chat" className="mt-4 block">
              <button className="w-full py-3 rounded-xl bg-gradient-to-r from-primary-500 to-secondary-500 text-white font-medium hover:from-primary-600 hover:to-secondary-600 transition-all flex items-center justify-center gap-2">
                <ChatBubbleLeftRightIcon className="w-5 h-5" />
                Спросить AI
              </button>
            </Link>
          </Card>
        </motion.div>
      </div>
    </>
  )
}


