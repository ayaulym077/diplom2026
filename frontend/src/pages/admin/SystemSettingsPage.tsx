import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import {
  Cog6ToothIcon,
  ServerIcon,
  ShieldCheckIcon,
  CpuChipIcon,
  CheckIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline'
import api from '@/services/api'

interface SystemSettings {
  app_name: string
  app_version: string
  debug: boolean
  active_ai_provider: string
  groq_model: string
  openrouter_model: string
  cors_origins: string[]
  database_url: string
  jwt_algorithm: string
  access_token_expire: number
}

interface StatsOverview {
  faculties: number
  departments: number
  individual_plans: number
  ai_analyses: number
  ai_chats: number
}

export default function SystemSettingsPage() {
  const [settings, setSettings] = useState<SystemSettings | null>(null)
  const [stats, setStats] = useState<StatsOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Editable fields
  const [editProvider, setEditProvider] = useState('')
  const [editDebug, setEditDebug] = useState(false)
  const [editCors, setEditCors] = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const [s, st] = await Promise.all([
          api.get<SystemSettings>('/admin/settings'),
          api.get<StatsOverview>('/admin/stats/overview'),
        ])
        setSettings(s)
        setStats(st)
        setEditProvider(s.active_ai_provider || 'groq')
        setEditDebug(s.debug)
        setEditCors(s.cors_origins?.join(', ') || '')
      } catch {
        toast.error('Ошибка загрузки настроек')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const corsArr = editCors.split(',').map(s => s.trim()).filter(Boolean)
      await api.patch('/admin/settings', {
        ai_provider: editProvider,
        debug: editDebug,
        cors_origins: corsArr,
      })
      toast.success('Настройки сохранены')
      setSettings(prev => prev ? {
        ...prev,
        active_ai_provider: editProvider,
        debug: editDebug,
        cors_origins: corsArr,
      } : prev)
    } catch {
      toast.error('Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  const testAI = async (provider: string) => {
    try {
      toast.loading(`Тестирование ${provider}...`, { id: 'ai-test' })
      const res: any = await api.post(`/admin/ai/test/${provider}`)
      if (res.success) toast.success(`${provider}: OK`, { id: 'ai-test' })
      else toast.error(`${provider}: ошибка — ${res.error || 'неизвестно'}`, { id: 'ai-test' })
    } catch {
      toast.error(`${provider}: недоступен`, { id: 'ai-test' })
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full" />
    </div>
  )

  const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
    <div className={`bg-white dark:bg-dark-200/60 dark:backdrop-blur-xl rounded-2xl p-6 border border-black dark:border-white/5 ${className}`}>
      {children}
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white">Системные настройки</h1>
          <p className="text-black dark:text-gray-400 mt-1">Конфигурация платформы EduAI</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
        >
          {saving ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <CheckIcon className="w-4 h-4" />}
          Сохранить
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* General */}
        <Card>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-900/20 flex items-center justify-center">
              <Cog6ToothIcon className="w-5 h-5 text-primary-500" />
            </div>
            <h2 className="text-xl font-semibold text-black dark:text-white">Общие</h2>
          </div>
          <div className="space-y-4">
            <Row label="Название" value={settings?.app_name} />
            <Row label="Версия" value={settings?.app_version} />
            <div className="flex items-center justify-between py-3 border-b border-black dark:border-gray-800">
              <span className="text-black dark:text-gray-400">Режим отладки</span>
              <button
                onClick={() => setEditDebug(!editDebug)}
                className={`relative w-12 h-6 rounded-full transition-colors ${editDebug ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${editDebug ? 'translate-x-6' : ''}`} />
              </button>
            </div>
            <Row label="База данных" value={settings?.database_url} />
          </div>
        </Card>

        {/* AI Config */}
        <Card>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
              <CpuChipIcon className="w-5 h-5 text-green-500" />
            </div>
            <h2 className="text-xl font-semibold text-black dark:text-white">AI Конфигурация</h2>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-black dark:border-gray-800">
              <span className="text-black dark:text-gray-400">Активный провайдер</span>
              <select
                value={editProvider}
                onChange={e => setEditProvider(e.target.value)}
                className="bg-white dark:bg-dark-300 border-0 rounded-lg px-3 py-1.5 text-sm font-medium text-black dark:text-white focus:ring-2 focus:ring-primary-500"
              >
                <option value="groq">Groq</option>
                <option value="openrouter">OpenRouter</option>
              </select>
            </div>
            <Row label="Groq модель" value={settings?.groq_model} />
            <Row label="OpenRouter модель" value={settings?.openrouter_model} />
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={() => testAI('groq')} className="flex-1 py-2 px-3 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 text-sm font-medium hover:bg-blue-500/20 transition-colors">
              Тест Groq
            </button>
            <button onClick={() => testAI('openrouter')} className="flex-1 py-2 px-3 rounded-xl bg-green-500/10 text-green-600 dark:text-green-400 text-sm font-medium hover:bg-green-500/20 transition-colors">
              Тест OpenRouter
            </button>
          </div>
          <div className="mt-3 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 text-sm text-green-700 dark:text-green-300">
            Fallback цепочка: Groq (maverick) → Groq (llama-3.3) → OpenRouter (free)
          </div>
        </Card>

        {/* Security */}
        <Card>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-900/20 flex items-center justify-center">
              <ShieldCheckIcon className="w-5 h-5 text-orange-500" />
            </div>
            <h2 className="text-xl font-semibold text-black dark:text-white">Безопасность</h2>
          </div>
          <div className="space-y-4">
            <Row label="JWT Алгоритм" value={settings?.jwt_algorithm} />
            <Row label="Expire Access Token" value={`${settings?.access_token_expire} мин`} />
            <div className="py-3">
              <label className="block text-sm text-black dark:text-gray-400 mb-2">CORS Origins (через запятую)</label>
              <input
                value={editCors}
                onChange={e => setEditCors(e.target.value)}
                className="w-full bg-white dark:bg-dark-300 border-0 rounded-xl px-4 py-2.5 text-sm text-black dark:text-white focus:ring-2 focus:ring-primary-500"
                placeholder="http://localhost:3000, https://example.com"
              />
            </div>
          </div>
        </Card>

        {/* Extended stats */}
        <Card>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/20 flex items-center justify-center">
              <ServerIcon className="w-5 h-5 text-purple-500" />
            </div>
            <h2 className="text-xl font-semibold text-black dark:text-white">Расширенная статистика</h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Факультетов', value: stats?.faculties, color: 'blue' },
              { label: 'Кафедр', value: stats?.departments, color: 'green' },
              { label: 'Индивид. планов', value: stats?.individual_plans, color: 'purple' },
              { label: 'AI Анализов', value: stats?.ai_analyses, color: 'orange' },
              { label: 'AI Чатов', value: stats?.ai_chats, color: 'cyan' },
            ].map((row) => (
              <div key={row.label} className="p-4 rounded-xl bg-white dark:bg-dark-300/40 text-center">
                <div className="text-2xl font-bold text-black dark:text-white">{row.value ?? 0}</div>
                <div className="text-xs text-black dark:text-gray-400 mt-1">{row.label}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </motion.div>
  )
}

function Row({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-black dark:border-gray-800 last:border-0">
      <span className="text-black dark:text-gray-400">{label}</span>
      <span className="font-medium text-black dark:text-white text-sm">{value ?? '—'}</span>
    </div>
  )
}
