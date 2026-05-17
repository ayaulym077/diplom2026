import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card, Button } from '@/components/ui'
import { toast } from 'react-hot-toast'
import {
  KeyIcon,
  CheckCircleIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline'
import api from '@/services/api'

interface ProviderHealth {
  available: boolean
  total_requests: number
  total_tokens: number
  errors: number
  last_success: string | null
  last_error: string | null
  rate_limited: boolean
}

interface SettingsData {
  active_ai_provider: string
  groq_model: string
  openrouter_model: string
}

export default function APIKeysPage() {
  const [health, setHealth] = useState<Record<string, ProviderHealth>>({})
  const [settings, setSettings] = useState<SettingsData | null>(null)
  const [testing, setTesting] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const [h, s] = await Promise.all([
        api.get<Record<string, ProviderHealth>>('/admin/ai/health'),
        api.get<SettingsData>('/admin/settings'),
      ])
      setHealth(h)
      setSettings(s)
    } catch {
      toast.error('Ошибка загрузки')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const testProvider = async (provider: string) => {
    setTesting(provider)
    try {
      const result = await api.post<{
        provider: string; model: string; success: boolean;
        response?: string; latency_ms: number; error?: string
      }>(`/admin/ai/test/${provider}`)
      if (result.success) {
        toast.success(`${provider} OK! Ответ: "${result.response}" (${result.latency_ms}мс)`)
      } else {
        toast.error(`${provider}: ${result.error}`)
      }
      load()
    } catch {
      toast.error(`Не удалось протестировать ${provider}`)
    } finally {
      setTesting(null)
    }
  }

  const providers = [
    {
      key: 'groq',
      name: 'Groq',
      description: 'Высокоскоростной инференс. Модели: llama-4-maverick, llama-3.3-70b-versatile',
      model: settings?.groq_model ?? '—',
      keyMasked: 'gsk_RGBg••••••••••••••••••••••••erRX0V',
    },
    {
      key: 'openrouter',
      name: 'OpenRouter',
      description: 'Fallback провайдер. Бесплатная модель llama-3.3-70b-instruct',
      model: settings?.openrouter_model ?? '—',
      keyMasked: 'sk-or-v1-c1c2••••••••••••••••••••a44b5',
    },
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-black dark:text-white">AI Провайдеры</h1>
          <p className="text-black dark:text-gray-400 mt-1">
            Активный провайдер: <span className="font-medium text-primary-500">{settings?.active_ai_provider ?? '—'}</span>
          </p>
        </div>
        <Button onClick={load}>
          <ArrowPathIcon className="w-5 h-5 mr-2" />
          Обновить
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-gradient-to-br from-primary-500 to-primary-600 text-white border-0">
          <p className="text-white/80 text-sm">Всего запросов</p>
          <p className="text-3xl font-bold mt-1">
            {Object.values(health).reduce((s, h) => s + h.total_requests, 0).toLocaleString()}
          </p>
          <p className="text-white/80 text-sm mt-2">через все провайдеры</p>
        </Card>
        <Card className="bg-gradient-to-br from-secondary-500 to-secondary-600 text-white border-0">
          <p className="text-white/80 text-sm">Всего токенов</p>
          <p className="text-3xl font-bold mt-1">
            {Object.values(health).reduce((s, h) => s + h.total_tokens, 0).toLocaleString()}
          </p>
          <p className="text-white/80 text-sm mt-2">использовано</p>
        </Card>
        <Card className="bg-gradient-to-br from-accent-500 to-accent-600 text-white border-0">
          <p className="text-white/80 text-sm">Активных провайдеров</p>
          <p className="text-3xl font-bold mt-1">
            {Object.values(health).filter(h => h.available).length}
          </p>
          <p className="text-white/80 text-sm mt-2">из {Object.keys(health).length} всего</p>
        </Card>
      </div>

      {/* Provider cards */}
      <div className="space-y-4">
        {providers.map((provider) => {
          const h = health[provider.key]
          return (
            <Card key={provider.key}>
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    h?.available ? 'bg-green-100 text-green-600' : 'bg-white text-gray-400'
                  }`}>
                    <KeyIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-black dark:text-white">{provider.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        h?.available ? 'bg-green-100 text-green-700' : 'bg-white text-gray-500'
                      }`}>
                        {h?.available ? 'Доступен' : loading ? '...' : 'Недоступен'}
                      </span>
                      {settings?.active_ai_provider === provider.key && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-700">Primary</span>
                      )}
                    </div>
                    <p className="text-sm text-black mt-1">{provider.description}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <code className="text-sm bg-white dark:bg-gray-800 px-3 py-1.5 rounded-lg font-mono text-black dark:text-gray-400">
                        {provider.keyMasked}
                      </code>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => testProvider(provider.key)}
                    disabled={testing === provider.key}
                    className="px-4 py-2 rounded-lg bg-primary-100 text-primary-700 hover:bg-primary-200 disabled:opacity-50 text-sm font-medium"
                  >
                    {testing === provider.key ? 'Тестирование...' : 'Тестировать'}
                  </button>
                </div>
              </div>

              {h && (
                <div className="mt-4 pt-4 border-t border-black dark:border-gray-800">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Запросов</span>
                      <p className="font-medium text-black dark:text-white">{h.total_requests.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Токенов</span>
                      <p className="font-medium text-black dark:text-white">{h.total_tokens.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Ошибок</span>
                      <p className={`font-medium ${h.errors > 0 ? 'text-red-500' : 'text-green-600'}`}>{h.errors}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Rate-limit</span>
                      <p className={`font-medium ${h.rate_limited ? 'text-red-500' : 'text-green-600'}`}>
                        {h.rate_limited ? 'Активен' : 'Нет'}
                      </p>
                    </div>
                  </div>
                  {h.last_success && (
                    <p className="text-xs text-black mt-3">Последний успех: {new Date(h.last_success).toLocaleString('ru-RU')}</p>
                  )}
                  {h.last_error && (
                    <p className="text-xs text-red-500 mt-1">Последняя ошибка: {new Date(h.last_error).toLocaleString('ru-RU')}</p>
                  )}
                </div>
              )}
            </Card>
          )
        })}
      </div>

      {/* Info */}
      <Card className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
        <div className="flex items-start gap-3">
          <CheckCircleIcon className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-medium text-blue-900 dark:text-blue-100">Автоматический fallback</h4>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
              Система автоматически переключается между провайдерами: Groq (llama-4-maverick) → Groq (llama-3.3-70b) → OpenRouter (llama-3.3-70b free).
              При rate-limit или 5 ошибках подряд провайдер временно отключается.
            </p>
          </div>
        </div>
      </Card>
    </motion.div>
  )
}
