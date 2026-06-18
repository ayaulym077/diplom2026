import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardHeader, Button } from '@/components/ui'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  ExclamationTriangleIcon,
  ShieldCheckIcon,
  ArrowPathIcon,
  BellAlertIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }
const riskPercent = (value?: number) => {
  const raw = Number(value || 0)
  const normalized = raw <= 1 ? raw * 100 : raw
  return Math.max(0, Math.min(100, Math.round(normalized)))
}

interface RiskAnalysis {
  overall_risk: number; risk_level: string; alerts: any[]; total_alerts: number; analyzed_at: string
}
interface Alert {
  id: number; type: string; severity: string; title: string; description: string
  recommendation?: string; risk_score: number; is_read: boolean; created_at: string
}

const riskColors: Record<string, string> = {
  low: 'from-green-400 to-emerald-600',
  medium: 'from-yellow-400 to-amber-600',
  high: 'from-orange-400 to-red-500',
  critical: 'from-red-500 to-rose-700',
}
const riskLabels: Record<string, string> = {
  low: 'Низкий', medium: 'Средний', high: 'Высокий', critical: 'Критический',
}
const severityColors: Record<string, string> = {
  low: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  critical: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
}

export default function EarlyWarningPage() {
  const [risk, setRisk] = useState<RiskAnalysis | null>(null)
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)

  const loadAlerts = async () => {
    try {
      const res = await smartService.getAlerts()
      setAlerts((res as any) || [])
    } catch {}
  }

  const analyze = async () => {
    setAnalyzing(true)
    try {
      const res = await smartService.analyzeRisk()
      setRisk(res as any)
      toast.success('Анализ завершён')
      await loadAlerts()
    } catch { toast.error('Ошибка анализа') } finally { setAnalyzing(false) }
  }

  useEffect(() => {
    setLoading(true)
    Promise.all([smartService.analyzeRisk(), smartService.getAlerts()])
      .then(([r, a]) => {
        setRisk(r as any)
        setAlerts((a as any) || [])
      })
      .catch(() => toast.error('Ошибка загрузки'))
      .finally(() => setLoading(false))
  }, [])

  const riskLevel = risk?.risk_level || 'low'

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shadow-glow">
                <ExclamationTriangleIcon className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-display font-bold text-black dark:text-white">Раннее оповещение</h1>
                <p className="text-black dark:text-gray-400 mt-1">Система раннего предупреждения об академических рисках</p>
              </div>
            </div>
            <Button onClick={analyze} loading={analyzing} variant="outline" size="sm" icon={<ArrowPathIcon className="w-4 h-4" />}>
              Обновить анализ
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Risk gauge */}
      {risk && (
        <motion.div variants={itemVariants}>
          <Card padding="none">
            <div className={`relative p-8 rounded-2xl bg-gradient-to-br ${riskColors[riskLevel]} overflow-hidden`}>
              <div className="absolute inset-0 bg-black/10" />
              <div className="relative flex flex-col sm:flex-row items-center gap-6 text-white">
                <div className="w-28 h-28 flex-shrink-0 rounded-full border-4 border-white/30 flex items-center justify-center bg-white/20 dark:bg-white/10 backdrop-blur-sm">
                  <div className="text-center">
                    <p className="text-3xl font-display font-bold">{riskPercent(risk.overall_risk)}%</p>
                    <p className="text-xs text-white/80">Риск</p>
                  </div>
                </div>
                <div className="text-center sm:text-left">
                  <h2 className="text-2xl font-bold">Уровень: {riskLabels[riskLevel]}</h2>
                  <p className="text-white/80 mt-1">Обнаружено {risk.total_alerts} оповещений</p>
                  <p className="text-xs text-white/60 mt-2">
                    Анализ от {new Date(risk.analyzed_at).toLocaleString('ru-RU')}
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Alerts list */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader title="Оповещения" subtitle={`${alerts.length} активных`} />
          {alerts.length === 0 ? (
            <div className="text-center py-12">
              <ShieldCheckIcon className="w-16 h-16 mx-auto text-green-400 mb-3" />
              <p className="text-xl font-bold text-black dark:text-white">Всё в порядке!</p>
              <p className="text-black dark:text-gray-400 mt-1">Нет активных оповещений</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert, index) => (
                <motion.div
                  key={alert.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`p-4 rounded-xl border ${alert.is_read ? 'bg-white dark:bg-dark-200 border-black dark:border-gray-700' : 'bg-white dark:bg-dark-100 border-primary-200 dark:border-primary-800/30 shadow-sm'}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      <BellAlertIcon className={`w-5 h-5 ${alert.severity === 'critical' || alert.severity === 'high' ? 'text-red-500' : alert.severity === 'medium' ? 'text-yellow-500' : 'text-green-500'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium text-black dark:text-white text-sm">{alert.title}</p>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${severityColors[alert.severity]}`}>
                          {alert.severity}
                        </span>
                        <span className="text-[10px] text-gray-400">
                          Риск: {riskPercent(alert.risk_score)}%
                        </span>
                      </div>
                      <p className="text-sm text-black dark:text-gray-400">{alert.description}</p>
                      {alert.recommendation && (
                        <div className="mt-2 p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/30">
                          <p className="text-xs text-blue-700 dark:text-blue-300">
                            💡 {alert.recommendation}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </Card>
      </motion.div>
    </motion.div>
  )
}
