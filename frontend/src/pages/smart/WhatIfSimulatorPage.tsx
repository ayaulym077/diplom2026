import { useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardHeader, Button } from '@/components/ui'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  CalculatorIcon,
  RocketLaunchIcon,
  CalendarDaysIcon,
  ClockIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

interface SimResult {
  projected_grade: number; current_average: number; topics_coverable: number; total_topics: number
  total_study_hours: number; risk_zones: any[]; weekly_plan: any[]; confidence_level: number; message: string
}

export default function WhatIfSimulatorPage() {
  const [hoursPerDay, setHoursPerDay] = useState(3)
  const [daysUntilExam, setDaysUntilExam] = useState(30)
  const [result, setResult] = useState<SimResult | null>(null)
  const [loading, setLoading] = useState(false)

  const simulate = async () => {
    setLoading(true)
    try {
      const res = await smartService.runSimulation({ hours_per_day: hoursPerDay, days_until_exam: daysUntilExam })
      setResult(res as any)
      toast.success('Симуляция завершена!')
    } catch { toast.error('Ошибка симуляции') } finally { setLoading(false) }
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      {/* Header */}
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center shadow-glow">
              <CalculatorIcon className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-white">What-If Симулятор</h1>
              <p className="text-gray-300 mt-1">Прогнозируйте результаты при разных сценариях подготовки</p>
            </div>
          </div>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input form */}
        <motion.div variants={itemVariants} className="lg:col-span-5 flex flex-col h-full">
          <Card className="flex-1 flex flex-col">
            <CardHeader title="Параметры" subtitle="Настройте сценарий" />
            <div className="space-y-6">
              {/* Hours per day */}
              <div>
                <label className="flex justify-between text-sm font-medium text-gray-900 dark:text-gray-300 mb-2">
                  <span>Часов в день</span>
                  <span className="text-primary-500 font-bold">{hoursPerDay}ч</span>
                </label>
                <input
                  type="range" min={1} max={12} value={hoursPerDay}
                  onChange={e => setHoursPerDay(+e.target.value)}
                  className="w-full h-2 bg-white dark:bg-dark-200 rounded-full appearance-none cursor-pointer accent-primary-500"
                />
                <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400 mt-1">
                  <span>1ч</span><span>6ч</span><span>12ч</span>
                </div>
              </div>

              {/* Days until exam */}
              <div>
                <label className="flex justify-between text-sm font-medium text-gray-900 dark:text-gray-300 mb-2">
                  <span>Дней до экзамена</span>
                  <span className="text-primary-500 font-bold">{daysUntilExam} дн.</span>
                </label>
                <input
                  type="range" min={1} max={120} value={daysUntilExam}
                  onChange={e => setDaysUntilExam(+e.target.value)}
                  className="w-full h-2 bg-white dark:bg-dark-200 rounded-full appearance-none cursor-pointer accent-primary-500"
                />
                <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400 mt-1">
                  <span>1д</span><span>60д</span><span>120д</span>
                </div>
              </div>

              {/* Summary */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-primary-50/80 to-secondary-50/80 dark:from-primary-900/20 dark:to-secondary-900/20 border border-primary-100/50 dark:border-primary-500/10 space-y-3 mt-auto shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ClockIcon className="w-5 h-5 text-primary-500" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Всего часов</span>
                  </div>
                  <span className="text-lg font-bold text-gray-900 dark:text-white bg-white/50 dark:bg-black/20 px-3 py-0.5 rounded-lg shadow-inner-sm">{hoursPerDay * daysUntilExam}ч</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDaysIcon className="w-5 h-5 text-secondary-500" />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Часов в неделю</span>
                  </div>
                  <span className="text-lg font-bold text-gray-900 dark:text-white bg-white/50 dark:bg-black/20 px-3 py-0.5 rounded-lg shadow-inner-sm">{hoursPerDay * 7}ч</span>
                </div>
              </div>

              <Button onClick={simulate} loading={loading} className="w-full" icon={<RocketLaunchIcon className="w-5 h-5" />}>
                Симулировать
              </Button>
            </div>
          </Card>
        </motion.div>

        {/* Results */}
        <motion.div variants={itemVariants} className="lg:col-span-7 flex flex-col h-full">
          {!result && !loading ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center border-2 border-dashed border-gray-200 dark:border-white/10 rounded-[2rem] bg-white/30 dark:bg-dark-200/20 backdrop-blur-xl">
              <div className="relative">
                <div className="absolute inset-0 bg-primary-500/20 rounded-full blur-2xl animate-pulse" />
                <div className="w-28 h-28 rounded-[2rem] bg-gradient-to-br from-white to-gray-50 dark:from-dark-100 dark:to-dark-200 flex items-center justify-center mb-8 shadow-xl shadow-black/5 dark:shadow-white/5 border border-white/60 dark:border-white/10 relative z-10 rotate-3 transition-transform hover:rotate-0">
                  <CalculatorIcon className="w-14 h-14 text-primary-400 dark:text-primary-500" />
                </div>
              </div>
              <h3 className="text-3xl font-display font-extrabold text-gray-900 dark:text-white tracking-tight mb-3">Ожидаем параметры</h3>
              <p className="text-[15px] font-medium text-gray-500 dark:text-gray-400 max-w-sm leading-relaxed">
                Настройте интенсивность вашей подготовки слева и нажмите «Симулировать», чтобы AI построил ваш личный план успеха.
              </p>
            </div>
          ) : result ? (
            <div className="space-y-6">
              {/* Main prediction */}
              <Card padding="none" className="overflow-hidden border-0 shadow-xl shadow-primary-500/10">
                <div className="p-8 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-3xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
                  <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
                    <div className="w-40 h-40 rounded-full border-8 border-white/20 flex items-center justify-center bg-white/10 backdrop-blur-md shadow-inner-xl">
                      <div className="text-center">
                        <p className="text-5xl font-display font-black text-white drop-shadow-md">
                          {Math.round(result.projected_grade)}
                        </p>
                        <p className="text-sm font-bold text-white/80 uppercase tracking-widest mt-1">Прогноз</p>
                      </div>
                    </div>
                    <div className="text-center md:text-left flex-1">
                      <h3 className="text-2xl font-bold text-white drop-shadow-sm mb-6">{result.message}</h3>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-colors">
                          <p className="text-[11px] font-bold text-white/70 uppercase tracking-wider mb-1">Ср. балл</p>
                          <p className="text-2xl font-black text-white">{result.current_average}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-colors">
                          <p className="text-[11px] font-bold text-white/70 uppercase tracking-wider mb-1">Темы</p>
                          <p className="text-2xl font-black text-white">{result.topics_coverable}/{result.total_topics}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-colors">
                          <p className="text-[11px] font-bold text-white/70 uppercase tracking-wider mb-1">Часов</p>
                          <p className="text-2xl font-black text-white">{result.total_study_hours}ч</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-colors">
                          <p className="text-[11px] font-bold text-white/70 uppercase tracking-wider mb-1">Уверенность</p>
                          <p className="text-2xl font-black text-white">{result.confidence_level}%</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Weekly plan */}
              {result.weekly_plan?.length > 0 && (
                <Card className="border-0 shadow-lg bg-white/80 dark:bg-dark-200/80 backdrop-blur-xl">
                  <CardHeader title="Недельный план" subtitle="Рекомендованное расписание" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {result.weekly_plan.map((w: any, i: number) => (
                      <div key={i} className="flex relative items-start gap-4 p-4 rounded-2xl bg-gray-50/80 dark:bg-white/5 border border-gray-100 dark:border-white/5 hover:bg-white dark:hover:bg-white/10 transition-colors group overflow-hidden">
                        <div className="absolute top-0 right-0 w-16 h-16 bg-primary-500/5 rounded-full blur-xl group-hover:bg-primary-500/10 transition-colors pointer-events-none" />
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-dark-100 flex items-center justify-center text-lg font-black text-primary-600 dark:text-primary-400 shadow-sm border border-gray-100 dark:border-white/5 flex-shrink-0">
                          {w.week || i + 1}
                        </div>
                        <div className="flex-1 mt-0.5">
                          <p className="text-[15px] font-bold text-gray-900 dark:text-white leading-tight mb-1">{w.focus || `Неделя ${i + 1}`}</p>
                          <p className="text-xs font-medium text-primary-600/70 dark:text-primary-400/70 uppercase tracking-widest">{w.hours || hoursPerDay * 7}ч запланировано</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Risk zones */}
              {result.risk_zones?.length > 0 && (
                <Card className="border-0 shadow-lg bg-white/80 dark:bg-dark-200/80 backdrop-blur-xl">
                  <CardHeader title="Зоны риска" subtitle="Обратите внимание на эти темы" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {result.risk_zones.map((r: any, i: number) => (
                      <div key={i} className="flex items-start gap-3 p-4 rounded-2xl bg-red-50/80 dark:bg-red-900/10 border border-red-200/60 dark:border-red-500/20 shadow-sm relative overflow-hidden group hover:border-red-300 dark:hover:border-red-500/40 transition-colors">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-full blur-2xl group-hover:bg-red-500/10 transition-colors pointer-events-none" />
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-dark-100 flex items-center justify-center shadow-sm text-red-500 flex-shrink-0">
                          <ExclamationTriangleIcon className="w-5 h-5 flex-shrink-0" />
                        </div>
                        <div className="mt-0.5">
                          <p className="text-[15px] font-bold text-red-800 dark:text-red-300 mb-1 leading-tight">{r.topic || r.title || `Зона ${i + 1}`}</p>
                          <p className="text-xs font-medium text-red-600/80 dark:text-red-400/80 leading-relaxed">{r.reason || r.description || ''}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          ) : null}
        </motion.div>
      </div>
    </motion.div>
  )
}
