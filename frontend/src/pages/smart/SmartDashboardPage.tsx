import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  CpuChipIcon,
  MapIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  LightBulbIcon,
  CalculatorIcon,
  UserGroupIcon,
  PaperAirplaneIcon,
  FireIcon,
  AdjustmentsHorizontalIcon,
  SparklesIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
}
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
}

interface CogState {
  state: string
  confidence: number
  recommendation: string
}

interface StreakData {
  current_streak: number
  longest_streak: number
  total_study_days: number
  micro_tasks_today: number
  streak_message: string
  next_milestone: { target: number; remaining: number; reward: string }
}

interface RepStats {
  total_cards: number
  due_today: number
  mastered: number
  retention_rate: number
}

const stateLabels: Record<string, string> = {
  focused: 'Сфокусирован',
  distracted: 'Отвлечён',
  tired: 'Устал',
  exploring: 'Исследует',
  unknown: 'Определяется…',
}

const stateColors: Record<string, string> = {
  focused: 'text-green-500',
  distracted: 'text-yellow-500',
  tired: 'text-red-500',
  exploring: 'text-blue-500',
  unknown: 'text-gray-400',
}

const features = [
  { name: 'Когнитивное состояние', href: '/smart/cognitive', icon: CpuChipIcon, color: 'primary', desc: 'Детекция когнитивного состояния' },
  { name: 'Граф знаний', href: '/smart/graph', icon: MapIcon, color: 'accent', desc: 'Интерактивная карта знаний' },
  { name: 'Кривая забывания', href: '/smart/repetition', icon: ArrowPathIcon, color: 'secondary', desc: 'Интервальное повторение (SM-2)' },
  { name: 'Раннее оповещение', href: '/smart/warnings', icon: ExclamationTriangleIcon, color: 'danger', desc: 'Система раннего предупреждения' },
  { name: 'Рекомендации', href: '/smart/recommendations', icon: LightBulbIcon, color: 'warning', desc: 'Объяснимые AI-рекомендации' },
  { name: 'What-If Симулятор', href: '/smart/simulator', icon: CalculatorIcon, color: 'primary', desc: 'Анализ «что если?»' },
  { name: 'Peer Matching', href: '/smart/peers', icon: UserGroupIcon, color: 'accent', desc: 'Подбор учебных партнёров' },
  { name: 'Telegram бот', href: '/smart/telegram', icon: PaperAirplaneIcon, color: 'secondary', desc: 'Интеграция с Telegram' },
  { name: 'Антипрокрастинация', href: '/smart/streaks', icon: FireIcon, color: 'danger', desc: 'Мини-задания и стрики' },
  { name: 'Динам. сложность', href: '/smart/difficulty', icon: AdjustmentsHorizontalIcon, color: 'warning', desc: 'Авто-подстройка сложности' },
] as const

export default function SmartDashboardPage() {
  const [cogState, setCogState] = useState<CogState | null>(null)
  const [streak, setStreak] = useState<StreakData | null>(null)
  const [repStats, setRepStats] = useState<RepStats | null>(null)
  const [, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const [cog, str, rep] = await Promise.allSettled([
          smartService.getCognitiveState(),
          smartService.getStreak(),
          smartService.getRepetitionStats(),
        ])
        if (cog.status === 'fulfilled') setCogState(cog.value as any)
        if (str.status === 'fulfilled') setStreak(str.value as any)
        if (rep.status === 'fulfilled') setRepStats(rep.value as any)
      } catch {
        toast.error('Не удалось загрузить данные')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      {/* Header */}
      {/* Premium Header */}
      <motion.div variants={itemVariants}>
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 dark:from-dark-100 dark:via-primary-950/20 dark:to-dark-200 border border-indigo-500/20 shadow-2xl p-6 sm:p-8 z-10 w-full group">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary-500/20 blur-[120px] rounded-full mix-blend-screen pointer-events-none transition-transform duration-1000 group-hover:scale-110" />
          <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-secondary-500/20 blur-[100px] rounded-full mix-blend-screen pointer-events-none transition-transform duration-1000 group-hover:scale-110" />
          
          <div className="flex flex-col sm:flex-row items-center gap-6 relative z-20">
            <div className="w-20 h-20 rounded-[1.5rem] bg-gradient-to-br from-primary-400 to-secondary-500 p-[2px] shadow-lg shadow-primary-500/30 rotate-3 hover:rotate-6 transition-transform duration-300">
              <div className="w-full h-full rounded-3xl bg-slate-900 flex items-center justify-center overflow-hidden">
                <SparklesIcon className="w-10 h-10 text-white" />
              </div>
            </div>
            <div className="text-center sm:text-left">
              <h1 className="text-4xl sm:text-5xl font-display font-bold text-white tracking-tight">
                Smart <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-400 to-secondary-400">Hub</span>
              </h1>
              <p className="text-slate-300 dark:text-gray-400 mt-2 text-lg font-medium">
                10 интеллектуальных модулей для персонализированного обучения
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Quick stats row */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: CpuChipIcon, label: 'Состояние', value: stateLabels[cogState?.state || 'unknown'], colorClass: stateColors[cogState?.state || 'unknown'], bgClass: 'bg-green-500/10 text-green-500' },
          { icon: FireIcon, label: 'Стрик', value: `${streak?.current_streak ?? '—'} дн.`, colorClass: 'text-gray-900 dark:text-white', bgClass: 'bg-orange-500/10 text-orange-500' },
          { icon: ArrowPathIcon, label: 'На повторение', value: `${repStats?.due_today ?? '—'} карт`, colorClass: 'text-gray-900 dark:text-white', bgClass: 'bg-blue-500/10 text-blue-500' },
          { icon: CheckCircleIcon, label: 'Усвоено', value: repStats?.mastered ?? '—', colorClass: 'text-gray-900 dark:text-white', bgClass: 'bg-purple-500/10 text-purple-500' },
        ].map((stat, idx) => (
          <div key={idx} className="relative overflow-hidden rounded-3xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-4 sm:p-5 shadow-sm hover:shadow-lg transition-all duration-300 group">
            <div className="flex items-center gap-4 relative z-10">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${stat.bgClass} group-hover:scale-110 transition-transform duration-300`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{stat.label}</p>
                <p className={`text-xl font-bold mt-0.5 ${stat.colorClass}`}>{stat.value}</p>
              </div>
            </div>
            {/* Subtle glow effect on hover */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent dark:from-white/5 dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          </div>
        ))}
      </motion.div>

      {/* Feature grid */}
      <motion.div variants={itemVariants}>
        <div className="mb-4 pl-2">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Экосистема модулей</h2>
          <p className="text-gray-500 dark:text-gray-400">Выберите модуль для погружения</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {features.map((f, i) => {
            // Pick a gradient based on the rough color string
            let gradientClass = 'from-primary-500/10 to-transparent'
            let iconColorClass = 'text-primary-500'
            if (f.color === 'secondary') { gradientClass = 'from-secondary-500/10 to-transparent'; iconColorClass = 'text-secondary-500' }
            else if (f.color === 'accent') { gradientClass = 'from-purple-500/10 to-transparent'; iconColorClass = 'text-purple-500' }
            else if (f.color === 'danger') { gradientClass = 'from-red-500/10 to-transparent'; iconColorClass = 'text-red-500' }
            else if (f.color === 'warning') { gradientClass = 'from-orange-500/10 to-transparent'; iconColorClass = 'text-orange-500' }

            return (
              <Link key={f.href} to={f.href} className="group outline-none">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="relative h-full flex flex-row items-center sm:flex-col sm:items-start p-4 sm:p-6 rounded-[1.25rem] sm:rounded-[2rem] bg-white/80 dark:bg-dark-200/50 backdrop-blur-xl border border-gray-100 dark:border-white/5 transition-all duration-300 hover:-translate-y-1 sm:hover:-translate-y-2 hover:shadow-xl sm:hover:shadow-2xl hover:border-gray-300 dark:hover:border-white/20 overflow-hidden gap-3.5 sm:gap-0"
                >
                  <div className={`absolute top-0 right-0 w-24 h-24 sm:w-32 sm:h-32 bg-gradient-to-bl ${gradientClass} opacity-50 group-hover:opacity-100 transition-opacity duration-500 rounded-bl-full`} />
                  
                  <div className={`w-12 h-12 flex-shrink-0 sm:w-14 sm:h-14 rounded-[0.85rem] sm:rounded-2xl flex items-center justify-center sm:mb-5 bg-white dark:bg-white/5 border border-gray-100 dark:border-white/10 shadow-sm relative z-10 group-hover:scale-110 sm:group-hover:scale-110 transition-transform duration-300`}>
                    <f.icon className={`w-6 h-6 sm:w-7 sm:h-7 ${iconColorClass}`} />
                  </div>
                  
                  <div className="flex-1 min-w-0 flex flex-col justify-center relative z-10">
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-0.5 sm:mb-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors truncate sm:whitespace-normal sm:leading-tight">
                      {f.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-snug sm:leading-relaxed truncate sm:whitespace-normal">
                      {f.desc}
                    </p>
                  </div>
                </motion.div>
              </Link>
            )
          })}
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <div className="rounded-[2rem] border border-white/10 bg-white/[0.035] p-4 shadow-xl shadow-black/10">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-black text-gray-900 dark:text-white">Единая панель Smart</h2>
              <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">Все модули Smart собраны на одном экране без переходов по под-вкладкам.</p>
            </div>
            <span className="rounded-full bg-primary-500/10 px-3 py-1 text-xs font-black text-primary-500">{features.length} модулей</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {features.map((feature, index) => {
              const Icon = feature.icon
              const values = [
                index === 0 ? stateLabels[cogState?.state || 'unknown'] : null,
                index === 2 ? `${repStats?.due_today ?? '—'} к повтору` : null,
                index === 8 ? `${streak?.current_streak ?? '—'} дней` : null,
              ].filter(Boolean)
              return (
                <Link key={`panel-${feature.href}`} to={feature.href} className="block rounded-2xl border border-gray-200/70 bg-white/70 p-4 transition hover:-translate-y-0.5 hover:border-primary-400/40 dark:border-white/10 dark:bg-black/20">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-500/10 text-primary-500">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-gray-900 dark:text-white">{feature.name}</p>
                      <p className="mt-1 text-xs font-semibold leading-5 text-gray-500 dark:text-gray-400">{feature.desc}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-lg bg-emerald-500/10 px-2 py-1 text-[11px] font-black text-emerald-500">активно</span>
                    {values.map(value => (
                      <span key={String(value)} className="rounded-lg bg-primary-500/10 px-2 py-1 text-[11px] font-black text-primary-500">{value}</span>
                    ))}
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </motion.div>

      {/* Streak + Cognitive rows */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Streak details */}
        <motion.div variants={itemVariants} className="relative overflow-hidden rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 md:p-8 shadow-sm hover:shadow-xl transition-all duration-300">
          <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500/10 blur-[80px] rounded-full pointer-events-none" />
          <div className="flex items-center justify-between mb-6 relative z-10">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Ваш стрик</h2>
            <span className="rounded-full bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-500 dark:bg-orange-500/10">
              Smart Hub
            </span>
          </div>
          
          {streak ? (
            <div className="space-y-6 relative z-10">
              <div className="flex items-center gap-6">
                <div className="relative">
                  <div className="absolute inset-0 bg-orange-500/20 blur-xl rounded-full" />
                  <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center border-4 border-white dark:border-dark-200 shadow-lg">
                    <span className="text-3xl font-display font-bold text-white">{streak.current_streak}</span>
                  </div>
                </div>
                <div>
                  <p className="text-lg font-bold text-gray-900 dark:text-white leading-tight">{streak.streak_message}</p>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">
                    Рекорд: <span className="text-orange-500">{streak.longest_streak} дн.</span> • Всего: {streak.total_study_days} дн.
                  </p>
                </div>
              </div>
              
              {streak.next_milestone && (
                <div className="p-4 rounded-2xl bg-white/50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
                  <div className="flex justify-between items-end mb-2">
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                      Цель: <span className="text-orange-500">{streak.next_milestone.reward}</span>
                    </p>
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                      Осталось {streak.next_milestone.remaining} дн.
                    </p>
                  </div>
                  <div className="h-3 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden shadow-inner">
                    <div
                      className="h-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-full shadow-[0_0_10px_rgba(249,115,22,0.4)]"
                      style={{ width: `${((streak.next_milestone.target - streak.next_milestone.remaining) / streak.next_milestone.target) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="animate-pulse flex gap-4">
              <div className="w-20 h-20 bg-gray-200 dark:bg-white/10 rounded-full" />
              <div className="flex-1 space-y-4 py-1"><div className="h-4 bg-gray-200 dark:bg-white/10 rounded w-3/4"></div><div className="h-4 bg-gray-200 dark:bg-white/10 rounded w-1/2"></div></div>
            </div>
          )}
        </motion.div>

        {/* Cognitive */}
        <motion.div variants={itemVariants} className="relative overflow-hidden rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 md:p-8 shadow-sm hover:shadow-xl transition-all duration-300">
          <div className={`absolute top-0 left-0 w-64 h-64 blur-[80px] rounded-full pointer-events-none opacity-20 ${stateColors[cogState?.state || 'unknown'].replace('text-', 'bg-')}`} />
          <div className="flex items-center justify-between mb-6 relative z-10">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Состояние</h2>
            <span className="rounded-full bg-primary-50 px-4 py-2 text-sm font-semibold text-primary-500 dark:bg-primary-500/10">
              Smart Hub
            </span>
          </div>

          {cogState ? (
            <div className="space-y-6 relative z-10">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">Выявленный паттерн</p>
                  <p className={`text-4xl font-display font-bold ${stateColors[cogState.state]}`}>
                    {stateLabels[cogState.state]}
                  </p>
                </div>
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center bg-white dark:bg-dark-200 shadow-lg border border-gray-100 dark:border-white/5`}>
                  <CpuChipIcon className={`w-8 h-8 ${stateColors[cogState.state]}`} />
                </div>
              </div>
              
              <div>
                <div className="flex justify-between items-end mb-2">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Уверенность AI</p>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">{Math.round(cogState.confidence * 100)}%</p>
                </div>
                <div className="h-3 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden shadow-inner mb-4">
                  <div
                    className="h-full bg-gradient-to-r from-primary-400 to-secondary-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.4)]"
                    style={{ width: `${cogState.confidence * 100}%` }}
                  />
                </div>
                
                <div className="p-4 rounded-2xl bg-white/50 dark:bg-black/20 border border-gray-100 dark:border-white/5 border-l-4 border-l-primary-500">
                  <p className="text-sm text-gray-800 dark:text-gray-200 font-medium leading-relaxed">
                    {cogState.recommendation}
                  </p>
                </div>
              </div>
            </div>
          ) : (
             <div className="animate-pulse space-y-4">
              <div className="h-8 bg-gray-200 dark:bg-white/10 rounded w-1/2"></div>
              <div className="h-3 bg-gray-200 dark:bg-white/10 rounded w-full mt-6"></div>
              <div className="h-24 bg-gray-200 dark:bg-white/10 rounded-2xl w-full mt-4"></div>
            </div>
          )}
        </motion.div>
      </div>
    </motion.div>
  )
}
