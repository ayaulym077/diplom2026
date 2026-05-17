import { useState, useEffect, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Card } from '@/components/ui'
import { toast } from 'react-hot-toast'
import {
  UsersIcon,
  AcademicCapIcon,
  ServerIcon,
  ChartBarIcon,
  ExclamationTriangleIcon,
  ShieldExclamationIcon,
  ChatBubbleLeftRightIcon,
  DocumentTextIcon,
  UserGroupIcon,
  BugAntIcon,
  EyeIcon,
  ArrowPathIcon,
  ClipboardDocumentListIcon,
  BuildingLibraryIcon,
  CpuChipIcon,
  ArrowRightIcon,
  ExclamationCircleIcon,
  InformationCircleIcon,
  SignalIcon,
  TrophyIcon,
  BoltIcon,
  GiftIcon,
  StarIcon,
  ClockIcon,
  FireIcon,
  CheckCircleIcon,
  CircleStackIcon,

} from '@heroicons/react/24/outline'
import api from '@/services/api'

/* ── Types ──────────────────────────────────── */

interface FullDashboard {
  stats: {
    users: number; active_users: number; students: number
    teachers: number; groups: number; faculties: number
    grades: number; messages: number
  }
  roles: Record<string, number>
  reports: {
    total: number; open: number
    latest: { id: number; title: string; category: string; priority: string; status: string; user_name: string; created_at: string }[]
  }
  security: {
    total: number; unresolved: number
    latest: { id: number; event_type: string; severity: string; details: string; ip_address: string; user_name: string; is_resolved: boolean; created_at: string }[]
  }
  messages_latest: { id: number; content: string; sender_name: string; chat_name: string; created_at: string }[]
  anomalies: {
    total: number; unreviewed: number
    latest: { id: number; title: string; anomaly_type: string; severity: string; confidence: number; created_at: string }[]
  }
  ai?: Record<string, { available: boolean; total_requests: number; total_tokens: number; errors: number }>
  tokens?: { total_30d: number; requests_30d: number }
  gamification?: { bonuses: number; achievements: number }
}

interface TokenSummary {
  total_tokens: number
  total_requests: number
  top_users: { user: { id: number; first_name: string; last_name: string }; total_tokens: number; request_count: number }[]
  by_provider: Record<string, { total_tokens: number; requests: number }>
  period_days: number
}

/* ── Tabs ──────────────────────────────────── */
type Tab = 'overview' | 'tokens' | 'gamification' | 'structure' | 'reports' | 'security' | 'messages' | 'anomalies'

const tabs: { key: Tab; label: string; icon: typeof ExclamationTriangleIcon }[] = [
  { key: 'overview', label: 'Обзор', icon: ChartBarIcon },
  { key: 'tokens', label: 'AI Токены', icon: BoltIcon },
  { key: 'gamification', label: 'Геймификация', icon: TrophyIcon },
  { key: 'structure', label: 'Структура', icon: BuildingLibraryIcon },
  { key: 'reports', label: 'Репорты', icon: BugAntIcon },
  { key: 'security', label: 'Безопасность', icon: ShieldExclamationIcon },
  { key: 'messages', label: 'Сообщения', icon: ChatBubbleLeftRightIcon },
  { key: 'anomalies', label: 'AI Аномалии', icon: CpuChipIcon },
]

/* ── Severity Badge ──────────────────────────── */
function SeverityBadge({ severity }: { severity: string }) {
  const cls: Record<string, string> = {
    critical: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
    high: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
    warning: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
    info: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  }
  return (
    <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${cls[severity] || cls.info}`}>
      {severity}
    </span>
  )
}

function PriorityBadge({ priority }: { priority: string }) {
  const cls: Record<string, string> = {
    critical: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
    high: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
    medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
    low: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  }
  const labels: Record<string, string> = { critical: 'Критический', high: 'Высокий', medium: 'Средний', low: 'Низкий' }
  return (
    <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${cls[priority] || cls.low}`}>
      {labels[priority] || priority}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    open: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    in_progress: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
    resolved: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
    closed: 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
  }
  const labels: Record<string, string> = { open: 'Открыт', in_progress: 'В работе', resolved: 'Решён', closed: 'Закрыт' }
  return (
    <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${cls[status] || cls.open}`}>
      {labels[status] || status}
    </span>
  )
}

/* ── Helpers ──────────────────────────────────── */
const roleLabels: Record<string, string> = {
  student: 'Студент', teacher: 'Преподаватель', curator: 'Куратор',
  dean: 'Декан', department_head: 'Зав. кафедрой', admin: 'Админ',
  super_admin: 'Супер-админ', it_specialist: 'IT-специалист', media_specialist: 'Медиа',
}

const categoryIcons: Record<string, typeof BugAntIcon> = {
  bug: BugAntIcon, ui_issue: EyeIcon, security: ShieldExclamationIcon,
  performance: SignalIcon, ai_error: CpuChipIcon, grade_dispute: ClipboardDocumentListIcon,
  feature_request: DocumentTextIcon, data_error: ExclamationCircleIcon, other: InformationCircleIcon,
}

const fmtDate = (iso: string) => {
  const d = new Date(iso)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'только что'
  if (diffMin < 60) return `${diffMin} мин назад`
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return `${diffH} ч назад`
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

/* ══════════════════════════════════════════════ */
/*  COMPONENT                                    */
/* ══════════════════════════════════════════════ */

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const [data, setData] = useState<FullDashboard | null>(null)
  const [tokenSummary, setTokenSummary] = useState<TokenSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('overview')

  const load = useCallback(() => {
    setLoading(true)
    api.get<FullDashboard>('/admin/dashboard/full')
      .then(setData)
      .catch(() => toast.error('Не удалось загрузить панель'))
      .finally(() => setLoading(false))
  }, [])

  const loadTokens = useCallback(() => {
    api.get<TokenSummary>('/admin/tokens/summary')
      .then(setTokenSummary)
      .catch(() => {})
  }, [])

  useEffect(() => { load(); loadTokens() }, [load, loadTokens])

  const refresh = () => { load(); loadTokens(); toast.success('Обновление...') }

  const s = data?.stats
  const v = (n: number | undefined) => loading ? '...' : (n?.toLocaleString() ?? '—')

  /* Clickable stat cards */
  const statCards = [
    { label: 'Пользователей', value: v(s?.users), sub: `Активных: ${v(s?.active_users)}`, icon: UsersIcon, color: 'primary' as const, href: '/admin/users' },
    { label: 'Студентов', value: v(s?.students), icon: AcademicCapIcon, color: 'secondary' as const, href: '/admin/users?role=student' },
    { label: 'Преподавателей', value: v(s?.teachers), icon: UserGroupIcon, color: 'accent' as const, href: '/admin/users?role=teacher' },
    { label: 'Факультетов', value: v(s?.faculties), icon: BuildingLibraryIcon, color: 'warning' as const, href: '/admin/faculties' },
    { label: 'Групп', value: v(s?.groups), icon: ChartBarIcon, color: 'success' as const, href: '/groups' },
    { label: 'Оценок', value: v(s?.grades), icon: ClipboardDocumentListIcon, color: 'danger' as const, href: '/admin/grades' },
    { label: 'Сообщений', value: v(s?.messages), icon: ChatBubbleLeftRightIcon, color: 'primary' as const, href: '/social/chat' },
    { label: 'AI Токенов (30д)', value: v(data?.tokens?.total_30d), icon: BoltIcon, color: 'danger' as const },
  ]

  const iconColors: Record<string, string> = {
    primary: 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400',
    secondary: 'bg-secondary-100 dark:bg-secondary-900/30 text-secondary-600 dark:text-secondary-400',
    accent: 'bg-accent-100 dark:bg-accent-900/30 text-accent-600 dark:text-accent-400',
    success: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400',
    warning: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400',
    danger: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-gray-900 dark:text-white">Панель администратора</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Мониторинг, безопасность и управление системой EduAI</p>
        </div>
        <button onClick={refresh} disabled={loading}
          className="px-4 py-2 rounded-xl bg-primary-500 text-white hover:bg-primary-600 transition-colors text-sm font-medium flex items-center gap-2 disabled:opacity-50">
          <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Обновить
        </button>
      </div>

      {/* ── Clickable Stats Grid ──────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {statCards.map((c) => (
          <motion.button key={c.label} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}
            onClick={() => c.href ? navigate(c.href) : setActiveTab('tokens')}
            className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl p-3 flex items-center gap-3 text-left hover:shadow-glow transition-all border border-gray-200 dark:border-white/5 rounded-2xl">
            <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center shadow-inner ${iconColors[c.color]}`}>
              <c.icon className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xl font-display font-bold text-gray-900 dark:text-white leading-tight">{c.value}</p>
              <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 truncate">{c.label}</p>
              {c.sub && <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate mt-0.5">{c.sub}</p>}
            </div>
          </motion.button>
        ))}
      </div>

      {/* ── Tab Nav ───────────────────────────── */}
      <div className="flex overflow-x-auto gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-2xl">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all
              ${activeTab === t.key
                ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-primary-400 shadow-sm'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
              }`}>
            <t.icon className="w-4 h-4" />
            {t.label}
            {t.key === 'reports' && data && data.reports.open > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold bg-red-500 text-white rounded-full">{data.reports.open}</span>
            )}
            {t.key === 'security' && data && data.security.unresolved > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold bg-orange-500 text-white rounded-full">{data.security.unresolved}</span>
            )}
            {t.key === 'anomalies' && data && data.anomalies.unreviewed > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold bg-yellow-600 text-white rounded-full">{data.anomalies.unreviewed}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Tab Content ───────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15 }}>

          {activeTab === 'overview' && <OverviewTab data={data} navigate={navigate} setActiveTab={setActiveTab} />}
          {activeTab === 'tokens' && <TokensTab summary={tokenSummary} />}
          {activeTab === 'gamification' && <GamificationTab />}
          {activeTab === 'structure' && <StructureTab />}
          {activeTab === 'reports' && <ReportsTab data={data} navigate={navigate} />}
          {activeTab === 'security' && <SecurityTab data={data} />}
          {activeTab === 'messages' && <MessagesTab data={data} navigate={navigate} />}
          {activeTab === 'anomalies' && <AnomaliesTab data={data} />}

        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

/* ═══════════════════════════════════════════
   OVERVIEW TAB
   ═══════════════════════════════════════════ */
function OverviewTab({ data, navigate, setActiveTab }: {
  data: FullDashboard | null; navigate: (p: string) => void
  setActiveTab: (t: Tab) => void
}) {
  if (!data) return null
  const s = data.stats
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Roles distribution */}
      <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl p-5">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <UserGroupIcon className="w-5 h-5 text-primary-500" /> Распределение по ролям
        </h3>
        <div className="space-y-2">
          {Object.entries(data.roles).map(([role, count]) => {
            const pct = s.users ? Math.round((count / s.users) * 100) : 0
            return (
              <div key={role} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                onClick={() => navigate(`/admin/users?role=${role}`)}>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{roleLabels[role] || role}</span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">{count}</span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-black/20 rounded-full h-1.5 overflow-hidden">
                    <div className="bg-primary-500 h-1.5 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Quick summary cards */}
      <div className="space-y-4">
        <Card className="cursor-pointer hover:shadow-glow transition-all" onClick={() => setActiveTab('reports')}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <BugAntIcon className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">Репорты от пользователей</p>
                <p className="text-sm text-gray-500">{data.reports.open || 0} открытых из {data.reports.total || 0}</p>
              </div>
            </div>
            <ArrowRightIcon className="w-5 h-5 text-gray-400" />
          </div>
        </Card>

        <Card className="cursor-pointer hover:shadow-glow transition-all" onClick={() => setActiveTab('security')}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                <ShieldExclamationIcon className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">Подозрительная активность</p>
                <p className="text-sm text-gray-500">{data.security.unresolved || 0} нерешённых из {data.security.total || 0}</p>
              </div>
            </div>
            <ArrowRightIcon className="w-5 h-5 text-gray-400" />
          </div>
        </Card>

        <Card className="cursor-pointer hover:shadow-glow transition-all" onClick={() => setActiveTab('tokens')}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                <BoltIcon className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">AI Токены</p>
                <p className="text-sm text-gray-500">{data.tokens?.total_30d?.toLocaleString() ?? 0} за 30 дней • {data.tokens?.requests_30d ?? 0} запросов</p>
              </div>
            </div>
            <ArrowRightIcon className="w-5 h-5 text-gray-400" />
          </div>
        </Card>

        <Card className="cursor-pointer hover:shadow-glow transition-all" onClick={() => setActiveTab('gamification')}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                <TrophyIcon className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">Геймификация</p>
                <p className="text-sm text-gray-500">{data.gamification?.bonuses ?? 0} бонусов • {data.gamification?.achievements ?? 0} достижений</p>
              </div>
            </div>
            <ArrowRightIcon className="w-5 h-5 text-gray-400" />
          </div>
        </Card>
      </div>

      {/* AI Provider Status */}
      {data.ai && (
        <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl p-5">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <CpuChipIcon className="w-5 h-5 text-purple-500" /> AI Провайдеры
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Object.entries(data.ai).map(([name, h]) => (
              <div key={name} className="flex items-center justify-between p-3 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${h.available ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]'}`} />
                  <div>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 capitalize">{name}</span>
                    <p className="text-xs text-gray-500">{h.total_tokens?.toLocaleString() ?? 0} токенов</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{h.total_requests} запросов</span>
                  {h.errors > 0 && <p className="text-xs text-red-500">{h.errors} ошибок</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl p-5 lg:col-span-2">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Быстрые действия</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {[
            { label: 'Пользователи', icon: UsersIcon, color: 'bg-blue-500', href: '/admin/users' },
            { label: 'Факультеты', icon: BuildingLibraryIcon, color: 'bg-indigo-500', href: '/admin/faculties' },
            { label: 'Репорты', icon: BugAntIcon, color: 'bg-red-500', href: '/admin/reports' },
            { label: 'AI Мониторинг', icon: BoltIcon, color: 'bg-orange-500', tab: 'tokens' as Tab },
            { label: 'База данных', icon: CircleStackIcon, color: 'bg-cyan-500', href: '/admin/database' },
            { label: 'Настройки', icon: ServerIcon, color: 'bg-purple-500', href: '/admin/settings' },
          ].map((a) => (
            <button key={a.label} onClick={() => a.href ? navigate(a.href) : a.tab && setActiveTab(a.tab)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 border border-transparent hover:border-gray-300 dark:hover:border-white/10 transition-all">
              <div className={`w-10 h-10 rounded-full ${a.color} flex items-center justify-center`}>
                <a.icon className="w-5 h-5 text-white" />
              </div>
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300 text-center">{a.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════
   TOKENS TAB
   ═══════════════════════════════════════════ */
function TokensTab({ summary }: { summary: TokenSummary | null }) {
  if (!summary) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" /></div>

  return (
    <div className="space-y-6">
      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <div className="text-center p-4">
            <BoltIcon className="w-8 h-8 mx-auto text-orange-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{summary.total_tokens.toLocaleString()}</p>
            <p className="text-sm text-gray-500">Токенов за {summary.period_days} дней</p>
          </div>
        </Card>
        <Card>
          <div className="text-center p-4">
            <FireIcon className="w-8 h-8 mx-auto text-red-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{summary.total_requests.toLocaleString()}</p>
            <p className="text-sm text-gray-500">AI Запросов</p>
          </div>
        </Card>
        <Card>
          <div className="text-center p-4">
            <ClockIcon className="w-8 h-8 mx-auto text-blue-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900 dark:text-white">
              {summary.total_requests > 0 ? Math.round(summary.total_tokens / summary.total_requests).toLocaleString() : 0}
            </p>
            <p className="text-sm text-gray-500">Средний расход / запрос</p>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Users by Tokens */}
        <Card>
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Топ пользователей по токенам</h3>
          <div className="space-y-3">
            {summary.top_users.map((u, i) => (
              <div key={u.user.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800">
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-200 text-gray-600' : i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'
                }`}>{i + 1}</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{u.user.first_name} {u.user.last_name}</p>
                  <p className="text-xs text-gray-500">{u.request_count} запросов</p>
                </div>
                <span className="text-sm font-bold text-orange-500">{u.total_tokens.toLocaleString()}</span>
              </div>
            ))}
            {summary.top_users.length === 0 && <p className="text-sm text-gray-500 text-center py-4">Нет данных</p>}
          </div>
        </Card>

        {/* Usage by Provider */}
        <Card>
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Расход по провайдерам</h3>
          <div className="space-y-3">
            {Object.entries(summary.by_provider).map(([provider, stats]) => (
              <div key={provider} className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-medium text-gray-900 dark:text-white capitalize">{provider}</span>
                  <span className="text-sm text-gray-500">{stats.requests} запросов</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-primary-500">{stats.total_tokens.toLocaleString()}</span>
                  <span className="text-sm text-gray-500">токенов</span>
                </div>
              </div>
            ))}
            {Object.keys(summary.by_provider).length === 0 && <p className="text-sm text-gray-500 text-center py-4">Нет данных</p>}
          </div>
        </Card>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════
   GAMIFICATION TAB — with user profile links
   ═══════════════════════════════════════════ */
function GamificationTab() {
  const navigate = useNavigate()
  const [bonuses, setBonuses] = useState<any[]>([])
  const [achievements, setAchievements] = useState<any[]>([])
  const [leaderboard, setLeaderboard] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get<any>('/admin/bonuses').catch(() => ({ items: [] })),
      api.get<any>('/admin/achievements').catch(() => ({ items: [] })),
      api.get<any[]>('/admin/points/leaderboard').catch(() => []),
    ]).then(([b, a, l]) => {
      setBonuses(b.items ?? b ?? [])
      setAchievements(a.items ?? a ?? [])
      setLeaderboard(Array.isArray(l) ? l : [])
    }).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" /></div>

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Leaderboard */}
      <Card>
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <TrophyIcon className="w-5 h-5 text-yellow-500" /> Таблица лидеров
        </h3>
        <div className="space-y-2">
          {leaderboard.map((p: any, i: number) => (
            <div key={p.student_profile_id ?? i}
              onClick={() => p.user?.id && navigate(`/admin/users/${p.user.id}/profile`)}
              className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800 cursor-pointer hover:bg-primary-50 dark:hover:bg-primary-900/20 hover:shadow-md transition-all group">
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                i === 0 ? 'bg-yellow-100 text-yellow-700' : i === 1 ? 'bg-gray-200 text-gray-600' : i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'
              }`}>{i + 1}</span>
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                  {p.user?.first_name ?? '—'} {p.user?.last_name ?? ''}
                </p>
                <p className="text-xs text-gray-500">Уровень {p.level ?? 1} • Стрик {p.streak ?? 0} дн</p>
              </div>
              <div className="text-right">
                <span className="font-bold text-primary-500">{p.total_points ?? 0}</span>
                <p className="text-[10px] text-gray-400 group-hover:text-primary-400">Профиль →</p>
              </div>
            </div>
          ))}
          {leaderboard.length === 0 && <p className="text-sm text-gray-500 text-center py-4">Нет данных</p>}
        </div>
      </Card>

      {/* Bonuses */}
      <Card>
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <GiftIcon className="w-5 h-5 text-green-500" /> Бонусы ({bonuses.length})
        </h3>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {bonuses.map((b: any) => (
            <div key={b.id} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800">
              <div className="flex justify-between items-start">
                <p className="text-sm font-medium text-gray-900 dark:text-white">{b.name}</p>
                <span className={`text-xs px-2 py-0.5 rounded-full ${b.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                  {b.is_active ? 'Активен' : 'Неактивен'}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">{b.points} баллов • {b.category}</p>
              {b.description && <p className="text-xs text-gray-400 mt-1">{b.description}</p>}
            </div>
          ))}
          {bonuses.length === 0 && <p className="text-sm text-gray-500 text-center py-4">Нет бонусов</p>}
        </div>
      </Card>

      {/* Achievements */}
      <Card>
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <StarIcon className="w-5 h-5 text-purple-500" /> Достижения ({achievements.length})
        </h3>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {achievements.map((a: any) => (
            <div key={a.id} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800">
              <div className="flex justify-between items-start">
                <p className="text-sm font-medium text-gray-900 dark:text-white">{a.name}</p>
                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                  {a.rarity ?? a.category}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">{a.points} баллов</p>
              {a.description && <p className="text-xs text-gray-400 mt-1">{a.description}</p>}
            </div>
          ))}
          {achievements.length === 0 && <p className="text-sm text-gray-500 text-center py-4">Нет достижений</p>}
        </div>
      </Card>
    </div>
  )
}

/* ═══════════════════════════════════════════
   STRUCTURE TAB — Expandable Faculty → Department → Group hierarchy
   ═══════════════════════════════════════════ */
function StructureTab() {
  const [faculties, setFaculties] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  useEffect(() => {
    api.get<any[]>('/admin/faculties')
      .then(f => setFaculties(Array.isArray(f) ? f : []))
      .catch(() => setFaculties([]))
      .finally(() => setLoading(false))
  }, [])

  const toggle = (key: string) => setExpanded(prev => ({ ...prev, [key]: !prev[key] }))

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" /></div>

  const totalDepts = faculties.reduce((s, f) => s + (f.departments?.length ?? 0), 0)
  const totalSpecs = faculties.reduce((s, f) => s + (f.specializations?.length ?? 0), 0)
  const totalGroups = faculties.reduce((s, f) => s + (f.group_count ?? 0), 0)
  const totalStudents = faculties.reduce((s, f) => s + (f.student_count ?? 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Структура университета</h3>
        <Link to="/admin/faculties" className="px-4 py-2 bg-primary-500 text-white rounded-xl text-sm hover:bg-primary-600 transition">
          Управление →
        </Link>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Факультетов', value: faculties.length, color: 'text-primary-500' },
          { label: 'Кафедр', value: totalDepts, color: 'text-blue-500' },
          { label: 'Специальностей', value: totalSpecs, color: 'text-purple-500' },
          { label: 'Групп / Студентов', value: `${totalGroups} / ${totalStudents}`, color: 'text-green-500' },
        ].map((s, i) => (
          <div key={i} className="bg-white/50 dark:bg-dark-200/30 border border-gray-200 dark:border-white/5 rounded-xl p-3 text-center">
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Faculty hierarchy */}
      {faculties.map((f: any) => {
        const fKey = `fac-${f.id}`
        const isExp = expanded[fKey] !== false // open by default
        return (
          <div key={f.id} className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl overflow-hidden">
            {/* Faculty header */}
            <button onClick={() => toggle(fKey)}
              className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left">
              <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center shrink-0">
                <BuildingLibraryIcon className="w-5 h-5 text-primary-500" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-gray-900 dark:text-white">{f.name}</h4>
                <p className="text-xs text-gray-500">
                  Код: {f.code} • {f.departments?.length ?? 0} кафедр • {f.specializations?.length ?? 0} специальностей • {f.group_count ?? 0} групп • {f.student_count ?? 0} студентов
                </p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${f.is_active !== false ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {f.is_active !== false ? 'Активен' : 'Неактивен'}
              </span>
              <svg className={`w-5 h-5 text-gray-400 transition-transform ${isExp ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isExp && (
              <div className="border-t border-gray-200 dark:border-white/5 px-4 pb-4">
                {/* Departments */}
                {f.departments && f.departments.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                      <span className="w-4 h-px bg-blue-400 inline-block" /> Кафедры ({f.departments.length})
                    </p>
                    <div className="space-y-2 ml-4 border-l-2 border-blue-200 dark:border-blue-800 pl-4">
                      {f.departments.map((d: any) => (
                        <div key={d.id} className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/30">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-blue-400" />
                            <span className="text-sm font-medium text-gray-900 dark:text-white">{d.name}</span>
                            {d.code && <span className="text-xs text-gray-400">({d.code})</span>}
                          </div>
                          {d.head_name && <p className="text-xs text-gray-500 ml-4 mt-0.5">Зав. кафедрой: {d.head_name}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Specializations → Groups */}
                {f.specializations && f.specializations.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                      <span className="w-4 h-px bg-purple-400 inline-block" /> Специальности ({f.specializations.length})
                    </p>
                    <div className="space-y-2 ml-4 border-l-2 border-purple-200 dark:border-purple-800 pl-4">
                      {f.specializations.map((sp: any) => {
                        const spKey = `sp-${sp.id}`
                        const spExp = expanded[spKey]
                        return (
                          <div key={sp.id}>
                            <button onClick={() => toggle(spKey)}
                              className="w-full p-3 rounded-xl bg-purple-50/50 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-800/30 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition text-left flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-purple-400" />
                              <span className="text-sm font-medium text-gray-900 dark:text-white flex-1">{sp.name}</span>
                              <span className="text-xs text-gray-400">{sp.code}</span>
                              {sp.groups && sp.groups.length > 0 && (
                                <span className="text-xs px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                                  {sp.groups.length} групп
                                </span>
                              )}
                              <svg className={`w-4 h-4 text-gray-400 transition-transform ${spExp ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                            {spExp && sp.groups && sp.groups.length > 0 && (
                              <div className="ml-6 mt-2 space-y-1 border-l-2 border-green-200 dark:border-green-800 pl-3">
                                {sp.groups.map((g: any) => (
                                  <div key={g.id} className="flex items-center gap-2 p-2 rounded-lg bg-green-50/50 dark:bg-green-900/10 border border-green-100 dark:border-green-800/30">
                                    <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
                                    <span className="text-sm text-gray-900 dark:text-white">{g.name}</span>
                                    {g.student_count !== undefined && (
                                      <span className="text-xs text-gray-500 ml-auto">{g.student_count} студентов</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {(!f.departments || f.departments.length === 0) && (!f.specializations || f.specializations.length === 0) && (
                  <p className="text-sm text-gray-500 text-center py-4 mt-3">Нет подразделений</p>
                )}
              </div>
            )}
          </div>
        )
      })}
      {faculties.length === 0 && <Card><p className="text-gray-500 text-center py-8">Нет факультетов</p></Card>}
    </div>
  )
}

/* ═══════════════════════════════════════════
   REPORTS TAB — compact card grid
   ═══════════════════════════════════════════ */
function ReportsTab({ data, navigate }: { data: FullDashboard | null; navigate: (p: string) => void }) {
  if (!data) return null
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <p className="text-sm text-gray-500">Всего: {data.reports.total || 0}</p>
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${data.reports.open > 0 ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'bg-green-100 text-green-700'}`}>
            {data.reports.open || 0} открытых
          </span>
        </div>
        <button onClick={() => navigate('/admin/reports')}
          className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
          Все репорты <ArrowRightIcon className="w-4 h-4" />
        </button>
      </div>
      {data.reports.latest.length === 0 ? (
        <Card><p className="text-center text-gray-500 py-8">Нет открытых репортов</p></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {data.reports.latest.map((r) => {
            const CatIcon = categoryIcons[r.category] || BugAntIcon
            return (
              <div key={r.id}
                className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 rounded-xl p-4 hover:shadow-md transition-shadow cursor-pointer group"
                onClick={() => navigate('/admin/reports')}>
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0">
                    <CatIcon className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate group-hover:text-primary-500 transition-colors">{r.title}</h4>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <PriorityBadge priority={r.priority} />
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="text-xs text-gray-400 mt-1.5">
                      {r.user_name} · {fmtDate(r.created_at)}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════
   SECURITY TAB — with expandable details
   ═══════════════════════════════════════════ */
function SecurityTab({ data }: { data: FullDashboard | null }) {
  const [auditLogs, setAuditLogs] = useState<{ id: number; user: { name: string } | null; action: string; target_type: string | null; details: string | null; created_at: string }[]>([])
  const [auditTotal, setAuditTotal] = useState(0)
  const [expandedEvent, setExpandedEvent] = useState<number | null>(null)
  const [expandedAudit, setExpandedAudit] = useState<number | null>(null)
  const [filter, setFilter] = useState<'all' | 'unresolved' | 'critical' | 'audit'>('all')

  useEffect(() => {
    api.get<{ items: typeof auditLogs; total: number }>('/admin/audit?limit=20')
      .then(r => { setAuditLogs(r.items); setAuditTotal(r.total) })
      .catch(() => {})
  }, [])

  if (!data) return null

  const severityOrder: Record<string, number> = { critical: 0, high: 1, warning: 2, info: 3 }
  const sortedEvents = [...data.security.latest].sort((a, b) => (severityOrder[a.severity] ?? 9) - (severityOrder[b.severity] ?? 9))
  const criticalCount = sortedEvents.filter(e => e.severity === 'critical' || e.severity === 'high').length

  const filteredEvents = filter === 'unresolved'
    ? sortedEvents.filter(e => !e.is_resolved)
    : filter === 'critical'
    ? sortedEvents.filter(e => e.severity === 'critical' || e.severity === 'high')
    : sortedEvents

  const showEvents = filter !== 'audit'
  const showAudit = filter === 'all' || filter === 'audit'

  const statCards: { key: typeof filter; label: string; count: number; color: string; activeRing: string }[] = [
    { key: 'all', label: 'Всего событий', count: data.security.total || 0, color: 'text-gray-900 dark:text-white', activeRing: 'ring-primary-500' },
    { key: 'unresolved', label: 'Нерешённых', count: data.security.unresolved || 0, color: data.security.unresolved > 0 ? 'text-red-500' : 'text-green-500', activeRing: 'ring-red-500' },
    { key: 'critical', label: 'Критичных', count: criticalCount, color: 'text-orange-500', activeRing: 'ring-orange-500' },
    { key: 'audit', label: 'Записей аудита', count: auditTotal, color: 'text-indigo-500', activeRing: 'ring-indigo-500' },
  ]

  return (
    <div className="space-y-4">
      {/* Clickable filter cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {statCards.map(c => (
          <button key={c.key} onClick={() => setFilter(f => f === c.key ? 'all' : c.key)}
            className={`rounded-xl p-2.5 text-center transition-all border cursor-pointer
              ${filter === c.key
                ? `ring-2 ${c.activeRing} bg-white dark:bg-dark-200/50 border-transparent shadow-sm`
                : 'bg-white/50 dark:bg-dark-200/30 border-gray-200 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/5'}`}>
            <p className={`text-lg font-bold ${c.color}`}>{c.count}</p>
            <p className="text-[11px] text-gray-500">{c.label}</p>
          </button>
        ))}
      </div>

      {/* Security Events – compact rows */}
      {showEvents && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-1.5 mb-1">
            <ShieldExclamationIcon className="w-4 h-4 text-red-500" />
            События{(filter === 'unresolved' || filter === 'critical') ? ` (${filteredEvents.length})` : ''}
          </h3>
          {filteredEvents.length === 0 ? (
            <p className="text-center text-gray-500 py-4 text-sm">Нет событий</p>
          ) : (
            filteredEvents.map((e) => {
              const isExp = expandedEvent === e.id
              const sevColor = e.severity === 'critical' ? 'bg-red-500' : e.severity === 'high' ? 'bg-orange-500' : e.severity === 'warning' ? 'bg-yellow-500' : 'bg-blue-400'
              return (
                <div key={e.id} className="bg-white/70 dark:bg-dark-200/40 border border-gray-200 dark:border-white/5 rounded-lg overflow-hidden">
                  <button onClick={() => setExpandedEvent(isExp ? null : e.id)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${sevColor}`} />
                    <span className="font-medium text-xs text-gray-900 dark:text-white truncate">{e.event_type.replace(/_/g, ' ')}</span>
                    <SeverityBadge severity={e.severity} />
                    {e.user_name !== '—' && <span className="text-[11px] text-gray-400 truncate hidden sm:inline">{e.user_name}</span>}
                    <span className="ml-auto text-[11px] text-gray-400 whitespace-nowrap">{fmtDate(e.created_at)}</span>
                    <svg className={`w-3 h-3 text-gray-400 shrink-0 transition-transform ${isExp ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {isExp && (
                    <div className="border-t border-gray-200 dark:border-white/5 px-3 py-2 bg-gray-50/50 dark:bg-black/10 text-xs space-y-1">
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        <span><span className="text-gray-500">IP:</span> <span className="font-mono">{e.ip_address}</span></span>
                        <span><span className="text-gray-500">Пользователь:</span> {e.user_name}</span>
                        <span><span className="text-gray-500">Дата:</span> {new Date(e.created_at).toLocaleString('ru-RU')}</span>
                      </div>
                      {e.details && <p className="text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800 rounded p-2">{e.details}</p>}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Audit Logs – compact */}
      {showAudit && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-1.5 mb-1">
            <ClipboardDocumentListIcon className="w-4 h-4 text-indigo-500" /> Журнал ({auditTotal})
          </h3>
          {auditLogs.length === 0 ? (
            <p className="text-center text-gray-500 py-4 text-sm">Нет записей</p>
          ) : (
            auditLogs.map((a) => {
              const isExp = expandedAudit === a.id
              return (
                <div key={a.id} className="bg-white/70 dark:bg-dark-200/40 border border-gray-200 dark:border-white/5 rounded-lg overflow-hidden">
                  <button onClick={() => setExpandedAudit(isExp ? null : a.id)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                    <ClipboardDocumentListIcon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span className="text-xs font-medium text-gray-900 dark:text-white truncate">{a.user?.name || 'Система'}</span>
                    <span className="text-[11px] text-gray-500 font-mono truncate">{a.action}</span>
                    <span className="ml-auto text-[11px] text-gray-400 whitespace-nowrap">{fmtDate(a.created_at)}</span>
                    <svg className={`w-3 h-3 text-gray-400 shrink-0 transition-transform ${isExp ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {isExp && a.details && (
                    <div className="border-t border-gray-200 dark:border-white/5 px-3 py-2 bg-gray-50/50 dark:bg-black/10 text-xs">
                      <p className="text-gray-600 dark:text-gray-300">{a.details}</p>
                      {a.target_type && <p className="text-gray-500 mt-1">Объект: <span className="font-mono">{a.target_type}</span></p>}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
function MessagesTab({ data, navigate }: { data: FullDashboard | null; navigate: (p: string) => void }) {
  if (!data) return null
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Последние сообщения в системе</p>
        <button onClick={() => navigate('/social/chat')}
          className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
          Открыть чаты <ArrowRightIcon className="w-4 h-4" />
        </button>
      </div>
      {data.messages_latest.length === 0 && (
        <Card><p className="text-center text-gray-500 py-8">Нет сообщений</p></Card>
      )}
      {data.messages_latest.map((m) => (
        <Card key={m.id} className="hover:shadow-md transition-shadow">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center shrink-0">
              <ChatBubbleLeftRightIcon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-900 dark:text-white text-sm">{m.sender_name}</span>
                <span className="text-xs text-gray-400">→</span>
                <span className="text-xs text-gray-500 truncate">{m.chat_name}</span>
                <span className="text-xs text-gray-400 ml-auto whitespace-nowrap">{fmtDate(m.created_at)}</span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5 truncate">{m.content}</p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════
   ANOMALIES TAB — with notification & review system
   ═══════════════════════════════════════════ */
function AnomaliesTab({ data }: { data: FullDashboard | null }) {
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [reviewed, setReviewed] = useState<Set<number>>(new Set())

  const markReviewed = (id: number) => {
    api.patch(`/admin/anomalies/${id}/review`, {}).then(() => {
      setReviewed(prev => new Set(prev).add(id))
      toast.success('Аномалия отмечена как рассмотренная')
    }).catch(() => {
      // Still mark visually even if endpoint doesn't exist yet
      setReviewed(prev => new Set(prev).add(id))
      toast.success('Отмечено')
    })
  }

  if (!data) return null

  const unreviewed = data.anomalies.latest.filter(a => !reviewed.has(a.id))
  const reviewedList = data.anomalies.latest.filter(a => reviewed.has(a.id))

  return (
    <div className="space-y-4">
      {/* Notification Banner */}
      {data.anomalies.unreviewed > 0 && unreviewed.length > 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-800/30 rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center shrink-0 animate-pulse">
            <ExclamationTriangleIcon className="w-5 h-5 text-yellow-600" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-yellow-800 dark:text-yellow-200">
              {unreviewed.length} новых аномалий требуют внимания
            </p>
            <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-0.5">
              {unreviewed.filter(a => a.severity === 'critical').length > 0 && '⚠ Есть критические! '}
              Всего на рассмотрении: {data.anomalies.unreviewed}
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white/50 dark:bg-dark-200/30 border border-gray-200 dark:border-white/5 rounded-xl p-3 text-center">
          <p className="text-xl font-bold text-gray-900 dark:text-white">{data.anomalies.total || 0}</p>
          <p className="text-xs text-gray-500">Всего</p>
        </div>
        <div className={`border rounded-xl p-3 text-center ${data.anomalies.unreviewed > 0 ? 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800/30' : 'bg-white/50 dark:bg-dark-200/30 border-gray-200 dark:border-white/5'}`}>
          <p className={`text-xl font-bold ${data.anomalies.unreviewed > 0 ? 'text-yellow-600' : 'text-green-500'}`}>{data.anomalies.unreviewed || 0}</p>
          <p className="text-xs text-gray-500">Непроверенных</p>
        </div>
        <div className="bg-white/50 dark:bg-dark-200/30 border border-gray-200 dark:border-white/5 rounded-xl p-3 text-center">
          <p className="text-xl font-bold text-red-500">{data.anomalies.latest.filter(a => a.severity === 'critical').length}</p>
          <p className="text-xs text-gray-500">Критических</p>
        </div>
        <div className="bg-white/50 dark:bg-dark-200/30 border border-gray-200 dark:border-white/5 rounded-xl p-3 text-center">
          <p className="text-xl font-bold text-green-500">{reviewed.size}</p>
          <p className="text-xs text-gray-500">Рассмотрено</p>
        </div>
      </div>

      {/* Anomaly list */}
      {data.anomalies.latest.length === 0 ? (
        <Card><p className="text-center text-gray-500 py-8">Аномалий не обнаружено ✓</p></Card>
      ) : (
        <div className="space-y-3">
          {[...unreviewed, ...reviewedList].map((a) => {
            const isExp = expandedId === a.id
            const isRev = reviewed.has(a.id)
            return (
              <div key={a.id} className={`bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border rounded-xl overflow-hidden transition-all ${
                isRev ? 'border-green-200 dark:border-green-800/30 opacity-70' : 'border-gray-200 dark:border-white/5'
              }`}>
                <button onClick={() => setExpandedId(isExp ? null : a.id)}
                  className="w-full flex items-start gap-3 p-4 text-left hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    isRev ? 'bg-green-100 dark:bg-green-900/30' : 'bg-yellow-100 dark:bg-yellow-900/30'
                  }`}>
                    {isRev ? (
                      <CheckCircleIcon className="w-4 h-4 text-green-600" />
                    ) : (
                      <CpuChipIcon className="w-4 h-4 text-yellow-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className={`text-sm font-semibold truncate ${isRev ? 'text-gray-500 line-through' : 'text-gray-900 dark:text-white'}`}>{a.title}</h4>
                      <SeverityBadge severity={a.severity} />
                      {isRev && <span className="text-xs px-1.5 py-0.5 rounded-full bg-green-100 text-green-700">Рассмотрено</span>}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {a.anomaly_type} · Уверенность: {(a.confidence * 100).toFixed(0)}% · {fmtDate(a.created_at)}
                    </p>
                  </div>
                  <svg className={`w-4 h-4 text-gray-400 shrink-0 transition-transform mt-1 ${isExp ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {isExp && (
                  <div className="border-t border-gray-200 dark:border-white/5 p-4 bg-gray-50/50 dark:bg-black/10">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-xs text-gray-500 uppercase mb-1">Тип аномалии</p>
                        <p className="text-gray-900 dark:text-white">{a.anomaly_type}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase mb-1">Уверенность AI</p>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${a.confidence >= 0.8 ? 'bg-red-500' : a.confidence >= 0.5 ? 'bg-yellow-500' : 'bg-blue-500'}`}
                              style={{ width: `${a.confidence * 100}%` }} />
                          </div>
                          <span className="text-sm font-bold text-gray-900 dark:text-white">{(a.confidence * 100).toFixed(0)}%</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase mb-1">Серьёзность</p>
                        <SeverityBadge severity={a.severity} />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase mb-1">Обнаружено</p>
                        <p className="text-gray-900 dark:text-white">{new Date(a.created_at).toLocaleString('ru-RU')}</p>
                      </div>
                    </div>
                    {!isRev && (
                      <button onClick={(e) => { e.stopPropagation(); markReviewed(a.id) }}
                        className="mt-4 px-4 py-2 rounded-xl bg-green-500 text-white text-sm font-medium hover:bg-green-600 transition-colors flex items-center gap-2">
                        <CheckCircleIcon className="w-4 h-4" /> Отметить как рассмотренное
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
