import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardHeader, Button } from '@/components/ui'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  CpuChipIcon,
  EyeIcon,
  ClockIcon,
  CursorArrowRaysIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

const stateLabels: Record<string, string> = {
  focused: 'Сфокусирован', distracted: 'Отвлечён', tired: 'Устал', exploring: 'Исследует', unknown: 'Определяется…',
}
const stateEmoji: Record<string, string> = {
  focused: '🧠', distracted: '👀', tired: '😴', exploring: '🔍', unknown: '⏳',
}
const stateColors: Record<string, string> = {
  focused: 'from-green-400 to-emerald-600', distracted: 'from-yellow-400 to-amber-600',
  tired: 'from-red-400 to-rose-600', exploring: 'from-blue-400 to-sky-600', unknown: 'from-gray-400 to-gray-600',
}
const stateAdvice: Record<string, string> = {
  focused: 'Отличный момент для сложных задач и нового материала!',
  distracted: 'Попробуйте сменить обстановку или сделать короткую зарядку.',
  tired: 'Рекомендуем сделать перерыв 15-20 минут.',
  exploring: 'Хорошее время для обзорного изучения новых тем.',
  unknown: 'Продолжайте работу — система анализирует ваше поведение.',
}

interface CogState {
  state: string; confidence: number; recommendation: string; metrics: Record<string, any>
}

export default function CognitivePage() {
  const [data, setData] = useState<CogState | null>(null)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await smartService.getCognitiveState()
      setData(res as any)
    } catch { toast.error('Ошибка загрузки') } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  // Auto-track page view
  useEffect(() => {
    smartService.recordEvent({ event_type: 'page_view', page_url: '/smart/cognitive' }).catch(() => {})
  }, [])

  const state = data?.state || 'unknown'

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center shadow-glow">
              <CpuChipIcon className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-black dark:text-white">
                Когнитивное состояние
              </h1>
              <p className="text-black dark:text-gray-400 mt-1">
                Система анализирует ваше поведение для оптимизации обучения
              </p>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* State hero */}
      <motion.div variants={itemVariants}>
        <Card padding="none">
          <div className={`relative p-8 rounded-2xl bg-gradient-to-br ${stateColors[state]} overflow-hidden`}>
            <div className="absolute inset-0 bg-black/10" />
            <div className="relative flex flex-col items-center text-center text-white">
              <span className="text-6xl mb-4">{stateEmoji[state]}</span>
              <h2 className="text-3xl font-display font-bold">{stateLabels[state]}</h2>
              {data && (
                <div className="mt-3 px-4 py-1.5 rounded-full bg-white/20 dark:bg-white/10 backdrop-blur-sm text-sm font-medium text-white">
                  Уверенность: {Math.round(data.confidence * 100)}%
                </div>
              )}
              <p className="mt-4 text-white/90 max-w-md">{stateAdvice[state]}</p>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Metrics */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <CursorArrowRaysIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-black dark:text-gray-400">Скорость кликов</p>
              <p className="text-lg font-bold text-black dark:text-white">
                {data?.metrics?.click_speed != null ? `${data.metrics.click_speed.toFixed(1)}/мин` : '—'}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
              <ClockIcon className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
            </div>
            <div>
              <p className="text-xs text-black dark:text-gray-400">Уровень простоя</p>
              <p className="text-lg font-bold text-black dark:text-white">
                {data?.metrics?.idle_ratio != null ? `${Math.round(data.metrics.idle_ratio * 100)}%` : '—'}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <EyeIcon className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-xs text-black dark:text-gray-400">Завершение задач</p>
              <p className="text-lg font-bold text-black dark:text-white">
                {data?.metrics?.completion_rate != null ? `${Math.round(data.metrics.completion_rate * 100)}%` : '—'}
              </p>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Recommendation */}
      {data?.recommendation && (
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader title="Рекомендация системы" />
            <p className="text-black dark:text-gray-300">{data.recommendation}</p>
          </Card>
        </motion.div>
      )}

      <motion.div variants={itemVariants} className="flex justify-center">
        <Button onClick={load} loading={loading} icon={<CpuChipIcon className="w-5 h-5" />}>
          Обновить анализ
        </Button>
      </motion.div>
    </motion.div>
  )
}
