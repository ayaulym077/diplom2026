import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ComponentType, SVGProps } from 'react'
import { motion } from 'framer-motion'
import {
  AcademicCapIcon,
  ArrowPathIcon,
  ChartBarIcon,
  CheckCircleIcon,
  CpuChipIcon,
  ExclamationTriangleIcon,
  LightBulbIcon,
  ShieldExclamationIcon,
  SparklesIcon,
  UserGroupIcon,
  UsersIcon,
} from '@heroicons/react/24/outline'
import StudentAnalysisView from '@/pages/ai/StudentAnalysisView'
import { Card, CardHeader, Button } from '@/components/ui'
import AILoadingAnimation from '@/components/ui/AILoadingAnimation'
import api from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { ADMIN_ROLES, TEACHER_ROLES } from '@/types'
import { localizeRuntimeText } from '@/runtimeLocalization'

interface FullDashboard {
  stats: {
    users: number
    active_users: number
    students: number
    teachers: number
    groups: number
    faculties: number
    grades: number
    messages: number
  }
  reports: {
    total: number
    open: number
    latest: Array<{ id: number; title: string; status: string; user_name: string; created_at: string }>
  }
  security: {
    total: number
    unresolved: number
    latest: Array<{ id: number; event_type: string; severity: string; details: string; user_name: string; created_at: string }>
  }
  anomalies: {
    total: number
    unreviewed: number
    latest: Array<{ id: number; title: string; severity: string; confidence: number; created_at: string }>
  }
}

interface TeacherTopicStat {
  topic: string
  subject: string
  average: number
  students_struggling: number
  total_students: number
}

interface TeacherWeakStudent {
  name: string
  group: string
  average: number
  weak_subjects?: Array<{ topic: string; subject: string; average: number }>
  weak_topics?: Array<{ topic: string; subject: string; average: number }>
}

interface TeacherAnalysisResult {
  weak_students: TeacherWeakStudent[]
  topic_stats: TeacherTopicStat[]
  subject_stats?: TeacherTopicStat[]
  recommendations: string[]
  summary: string
  total_students: number
  students_needing_help: number
}

const tx = (value?: string | number | null) => localizeRuntimeText(String(value ?? ''))

function formatDateTime(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(document.documentElement.lang || 'ru', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="w-full min-h-[60vh] flex flex-col items-center justify-center gap-6">
      <AILoadingAnimation />
      <p className="text-lg font-semibold text-gray-900 dark:text-gray-200 animate-pulse text-center">{label}</p>
    </div>
  )
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="min-h-[50vh] flex flex-col items-center justify-center gap-4 text-center"
    >
      <ExclamationTriangleIcon className="w-16 h-16 text-amber-400" />
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">Не удалось получить аналитику</h2>
      <p className="max-w-md text-sm text-gray-500 dark:text-gray-400">{tx(message)}</p>
      <Button onClick={onRetry} icon={<ArrowPathIcon className="w-5 h-5" />}>Повторить</Button>
    </motion.div>
  )
}

function MetricCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string
  value: string | number
  icon: ComponentType<SVGProps<SVGSVGElement>>
  color: string
}) {
  return (
    <Card padding="sm" className="h-full">
      <div className="flex items-center gap-3">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-black text-gray-900 dark:text-white">{value}</p>
          <p className="text-xs font-bold uppercase text-gray-500 dark:text-gray-400">{label}</p>
        </div>
      </div>
    </Card>
  )
}

function healthScore(data: FullDashboard) {
  const users = data.stats.users || 1
  const activeRatio = data.stats.active_users / users
  const reportRatio = data.reports.total ? data.reports.open / data.reports.total : 0
  const securityRatio = data.security.total ? data.security.unresolved / data.security.total : 0
  const anomalyRatio = data.anomalies.total ? data.anomalies.unreviewed / data.anomalies.total : 0
  const score = 100 - Math.round((1 - activeRatio) * 20) - Math.round(reportRatio * 20) - Math.round(securityRatio * 25) - Math.round(anomalyRatio * 15)
  return Math.max(10, Math.min(100, score))
}

function AdminPlatformAnalysis() {
  const [data, setData] = useState<FullDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api.get<FullDashboard>('/admin/dashboard/full')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Не удалось загрузить данные платформы'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const insights = useMemo(() => {
    if (!data) return []
    const score = healthScore(data)
    const items = [
      score >= 80
        ? 'Платформа работает стабильно: активность пользователей и системные показатели в норме.'
        : 'Платформа требует внимания: проверьте активность пользователей, отчеты и события безопасности.',
      data.reports.open > 0
        ? `Открытые обращения: ${data.reports.open} из ${data.reports.total}.`
        : 'Открытых обращений нет.',
      data.security.unresolved > 0
        ? `Неразрешенные события безопасности: ${data.security.unresolved} из ${data.security.total}.`
        : 'Критичных событий безопасности не обнаружено.',
      data.anomalies.unreviewed > 0
        ? `Непроверенные AI-аномалии: ${data.anomalies.unreviewed} из ${data.anomalies.total}.`
        : 'AI-аномалии проверены или отсутствуют.',
    ]
    return items
  }, [data])

  if (loading) return <LoadingState label="AI анализирует данные платформы..." />
  if (error || !data) return <ErrorState message={error || 'Нет данных'} onRetry={load} />

  const score = healthScore(data)
  const scoreColor = score >= 80 ? 'text-emerald-500' : score >= 60 ? 'text-amber-500' : 'text-red-500'

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-display font-black text-gray-900 dark:text-white">AI аналитика платформы</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-3 py-1 text-xs font-bold text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
              <CpuChipIcon className="w-4 h-4" /> Реальные данные
            </span>
          </div>
          <p className="mt-1 text-gray-500 dark:text-gray-400">Сводка по пользователям, безопасности, обращениям и AI-аномалиям</p>
        </div>
        <Button onClick={load} icon={<ArrowPathIcon className="w-5 h-5" />} variant="outline">Обновить</Button>
      </div>

      <Card variant="gradient" padding="lg">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="relative w-32 h-32 shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="8" className="text-white/15" />
              <circle cx="50" cy="50" r="40" fill="none" stroke="#38bdf8" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${score * 2.51} 251`} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-4xl font-black ${scoreColor}`}>{score}</span>
              <span className="text-xs text-gray-300">/100</span>
            </div>
          </div>
          <div>
            <h2 className="text-2xl font-black">Индекс здоровья платформы</h2>
            <p className="mt-2 max-w-2xl text-gray-300">Расчет строится на активности пользователей, обращениях, событиях безопасности и AI-аномалиях. Значение обновляется из текущих данных API.</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Пользователи" value={data.stats.users.toLocaleString()} icon={UsersIcon} color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300" />
        <MetricCard label="Студенты" value={data.stats.students.toLocaleString()} icon={AcademicCapIcon} color="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300" />
        <MetricCard label="Преподаватели" value={data.stats.teachers.toLocaleString()} icon={UserGroupIcon} color="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300" />
        <MetricCard label="Оценки" value={data.stats.grades.toLocaleString()} icon={ChartBarIcon} color="bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="AI выводы" action={<SparklesIcon className="w-5 h-5 text-primary-500" />} />
          <div className="space-y-3">
            {insights.map((item) => (
              <div key={item} className="flex items-start gap-3 rounded-xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                <CheckCircleIcon className="w-5 h-5 text-emerald-500 shrink-0" />
                <p className="text-sm text-gray-700 dark:text-gray-300">{item}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Активные риски" action={<ShieldExclamationIcon className="w-5 h-5 text-amber-500" />} />
          <div className="space-y-4">
            {[
              { label: 'Открытые обращения', value: data.reports.open, total: data.reports.total },
              { label: 'События безопасности', value: data.security.unresolved, total: data.security.total },
              { label: 'AI-аномалии', value: data.anomalies.unreviewed, total: data.anomalies.total },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-xl bg-gray-50 p-3 dark:bg-white/[0.03]">
                <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{item.label}</span>
                <span className={item.value > 0 ? 'text-sm font-black text-amber-500' : 'text-sm font-black text-emerald-500'}>
                  {item.value} / {item.total}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <RecentList title="Последние обращения" items={data.reports.latest} empty="Обращений нет" getMain={(item) => tx(item.title)} getMeta={(item) => `${tx(item.status)} · ${item.user_name} · ${formatDateTime(item.created_at)}`} />
        <RecentList title="Безопасность" items={data.security.latest} empty="Событий нет" getMain={(item) => tx(item.event_type)} getMeta={(item) => `${tx(item.severity)} · ${item.user_name} · ${formatDateTime(item.created_at)}`} />
        <RecentList title="AI-аномалии" items={data.anomalies.latest} empty="Аномалий нет" getMain={(item) => tx(item.title)} getMeta={(item) => `${tx(item.severity)} · ${Math.round(item.confidence * 100)}% · ${formatDateTime(item.created_at)}`} />
      </div>
    </motion.div>
  )
}

function RecentList<T>({
  title,
  items,
  empty,
  getMain,
  getMeta,
}: {
  title: string
  items: T[]
  empty: string
  getMain: (item: T) => string
  getMeta: (item: T) => string
}) {
  return (
    <Card>
      <CardHeader title={title} />
      {items.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{empty}</p>
      ) : (
        <div className="space-y-2">
          {items.slice(0, 5).map((item, index) => (
            <div key={index} className="rounded-xl bg-gray-50 p-3 dark:bg-white/[0.03]">
              <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{getMain(item)}</p>
              <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">{getMeta(item)}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function TeacherStudentAnalysis() {
  const [data, setData] = useState<TeacherAnalysisResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    api.post<TeacherAnalysisResult>('/ai/analyze/my-students', {})
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Не удалось загрузить аналитику студентов'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <LoadingState label="AI анализирует студентов..." />
  if (error || !data) return <ErrorState message={error || 'Нет данных'} onRetry={load} />

  const topicStats = data.topic_stats || data.subject_stats || []

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-display font-black text-gray-900 dark:text-white">AI аналитика студентов</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
              <UserGroupIcon className="w-4 h-4" /> Реальные данные
            </span>
          </div>
          <p className="mt-1 text-gray-500 dark:text-gray-400">Анализ по группам, слабым темам и студентам, которым нужна поддержка</p>
        </div>
        <Button onClick={load} icon={<ArrowPathIcon className="w-5 h-5" />} variant="outline">Обновить</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Студенты" value={data.total_students ?? 0} icon={UsersIcon} color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300" />
        <MetricCard label="Нужна поддержка" value={data.students_needing_help ?? 0} icon={ExclamationTriangleIcon} color="bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300" />
        <MetricCard label="Темы" value={topicStats.length} icon={AcademicCapIcon} color="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-300" />
        <MetricCard label="Рекомендации" value={data.recommendations?.length ?? 0} icon={LightBulbIcon} color="bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300" />
      </div>

      <Card variant="gradient" padding="lg">
        <div className="flex items-start gap-4">
          <SparklesIcon className="w-7 h-7 text-primary-300 shrink-0" />
          <div>
            <h2 className="text-xl font-black">AI қорытынды</h2>
            <p className="mt-2 text-gray-300 leading-relaxed">{tx(data.summary || 'Данных для анализа пока недостаточно.')}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Студенты в зоне риска" action={<ExclamationTriangleIcon className="w-5 h-5 text-red-500" />} />
          {data.weak_students.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">Студентов с критическими рисками нет.</p>
          ) : (
            <div className="space-y-3">
              {data.weak_students.slice(0, 8).map((student) => (
                <div key={`${student.name}-${student.group}`} className="rounded-xl border border-red-200 bg-red-50/70 p-4 dark:border-red-900/40 dark:bg-red-900/10">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-gray-900 dark:text-white">{student.name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{student.group}</p>
                    </div>
                    <span className="text-xl font-black text-red-500">{student.average}</span>
                  </div>
                  {(student.weak_topics || student.weak_subjects || []).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(student.weak_topics || student.weak_subjects || []).slice(0, 4).map((topic) => (
                        <span key={`${topic.subject}-${topic.topic}`} className="rounded-full border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-600 dark:border-red-800 dark:text-red-300">
                          {tx(topic.subject)} / {tx(topic.topic)}: {topic.average}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Рекомендации" action={<LightBulbIcon className="w-5 h-5 text-amber-500" />} />
          {data.recommendations.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">Рекомендаций пока нет.</p>
          ) : (
            <div className="space-y-3">
              {data.recommendations.slice(0, 8).map((item) => (
                <div key={item} className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 dark:bg-amber-900/10">
                  <LightBulbIcon className="w-5 h-5 text-amber-500 shrink-0" />
                  <p className="text-sm text-gray-700 dark:text-gray-300">{tx(item)}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Анализ по темам" action={<ChartBarIcon className="w-5 h-5 text-primary-500" />} />
        {topicStats.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">Темы для анализа пока не найдены.</p>
        ) : (
          <div className="space-y-3">
            {topicStats.slice(0, 12).map((topic) => {
              const isWeak = topic.average < 60
              return (
                <div key={`${topic.subject}-${topic.topic}`} className="rounded-xl border border-gray-200 p-4 dark:border-white/10">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-gray-900 dark:text-white">{tx(topic.topic)}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{tx(topic.subject)}</p>
                    </div>
                    <span className={isWeak ? 'text-lg font-black text-red-500' : 'text-lg font-black text-emerald-500'}>{topic.average}</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
                    <div className={isWeak ? 'h-full rounded-full bg-red-500' : 'h-full rounded-full bg-emerald-500'} style={{ width: `${Math.max(4, Math.min(100, topic.average))}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    Студентов с трудностями: {topic.students_struggling} / {topic.total_students}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </motion.div>
  )
}

export default function AIAnalysisPage() {
  const { user } = useAuthStore()
  const role = user?.role

  if (role && ADMIN_ROLES.includes(role)) {
    return <AdminPlatformAnalysis />
  }

  if (role && TEACHER_ROLES.includes(role)) {
    return <TeacherStudentAnalysis />
  }

  return <StudentAnalysisView />
}
