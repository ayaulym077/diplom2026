import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  ArrowPathIcon,
  ArrowRightIcon,
  BoltIcon,
  ClockIcon,
  LightBulbIcon,
  ShieldExclamationIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0 },
}

interface Rec {
  topic: string
  topic_id?: number
  current_mastery?: number
  priority: string
  why: string
  why_now: string
  if_skipped: string
  action: string
  estimated_time_min: number
}

const priorityConfig: Record<string, {
  label: string
  badge: string
  icon: string
  bar: string
  panel: string
}> = {
  critical: {
    label: 'Критично',
    badge: 'border-rose-300/60 bg-rose-500/10 text-rose-600 dark:border-rose-300/20 dark:text-rose-300',
    icon: 'bg-rose-100 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300',
    bar: 'bg-rose-500',
    panel: 'border-rose-200 bg-rose-50/80 dark:border-rose-300/15 dark:bg-rose-400/10',
  },
  high: {
    label: 'Высокий',
    badge: 'border-orange-300/60 bg-orange-500/10 text-orange-600 dark:border-orange-300/20 dark:text-orange-300',
    icon: 'bg-orange-100 text-orange-600 dark:bg-orange-400/15 dark:text-orange-300',
    bar: 'bg-orange-500',
    panel: 'border-orange-200 bg-orange-50/80 dark:border-orange-300/15 dark:bg-orange-400/10',
  },
  medium: {
    label: 'Средний',
    badge: 'border-sky-300/60 bg-sky-500/10 text-sky-600 dark:border-sky-300/20 dark:text-sky-300',
    icon: 'bg-sky-100 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300',
    bar: 'bg-sky-500',
    panel: 'border-sky-200 bg-sky-50/80 dark:border-sky-300/15 dark:bg-sky-400/10',
  },
  low: {
    label: 'Низкий',
    badge: 'border-emerald-300/60 bg-emerald-500/10 text-emerald-600 dark:border-emerald-300/20 dark:text-emerald-300',
    icon: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300',
    bar: 'bg-emerald-500',
    panel: 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-300/15 dark:bg-emerald-400/10',
  },
}

function priorityOf(priority: string) {
  return priorityConfig[priority] ?? priorityConfig.medium
}

export default function ExplainableRecsPage() {
  const [recs, setRecs] = useState<Rec[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<number | null>(0)

  const load = async () => {
    setLoading(true)
    try {
      const res = await smartService.getExplainableRecommendations()
      const items = Array.isArray(res) ? res : []
      setRecs(items)
      setExpanded(items.length ? 0 : null)
    } catch {
      toast.error('Не удалось загрузить рекомендации')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const totalTime = useMemo(
    () => recs.reduce((sum, rec) => sum + Number(rec.estimated_time_min || 0), 0),
    [recs],
  )

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <motion.section
        variants={itemVariants}
        className="overflow-hidden rounded-[2rem] border border-sky-200 bg-white/85 p-6 shadow-sm dark:border-white/10 dark:bg-white/[0.04]"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/20">
              <LightBulbIcon className="h-8 w-8" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-[0.22em] text-sky-500">Smart Learning</p>
              <h1 className="text-2xl font-black tracking-tight text-slate-950 dark:text-white">AI Рекомендации</h1>
              <p className="mt-1 max-w-2xl text-sm font-semibold text-slate-600 dark:text-slate-400">
                Система объясняет, почему именно это действие сейчас важнее остальных.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-800 transition hover:border-sky-300 hover:text-sky-600 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:hover:border-sky-300/40"
          >
            <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Обновить
          </button>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white/75 p-4 dark:border-white/10 dark:bg-black/10">
            <p className="text-2xl font-black text-slate-950 dark:text-white">{recs.length}</p>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">советов</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/75 p-4 dark:border-white/10 dark:bg-black/10">
            <p className="text-2xl font-black text-sky-600 dark:text-sky-300">{totalTime || 0}</p>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">минут</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/75 p-4 dark:border-white/10 dark:bg-black/10">
            <p className="text-2xl font-black text-violet-600 dark:text-violet-300">{recs[0]?.priority ? priorityOf(recs[0].priority).label : '—'}</p>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">приоритет</p>
          </div>
        </div>
      </motion.section>

      {recs.length === 0 && !loading ? (
        <motion.section
          variants={itemVariants}
          className="rounded-[2rem] border border-slate-200 bg-white/85 p-10 text-center shadow-sm dark:border-white/10 dark:bg-white/[0.04]"
        >
          <SparklesIcon className="mx-auto mb-4 h-14 w-14 text-sky-400" />
          <h2 className="text-xl font-black text-slate-950 dark:text-white">Рекомендации пока собираются</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm font-semibold text-slate-600 dark:text-slate-400">
            Как только появятся оценки, активность или шаги Smart Learning, EduAI покажет конкретный следующий шаг.
          </p>
          <Link
            to="/ai/plan"
            className="mt-6 inline-flex rounded-2xl bg-gradient-to-r from-primary-500 to-secondary-500 px-5 py-3 text-sm font-black text-white"
          >
            Открыть индивидуальный план
          </Link>
        </motion.section>
      ) : (
        <div className="space-y-4">
          {recs.map((rec, index) => {
            const config = priorityOf(rec.priority)
            const isExpanded = expanded === index
            const mastery = rec.current_mastery != null ? Math.round(Number(rec.current_mastery)) : null

            return (
              <motion.article key={`${rec.topic}-${index}`} variants={itemVariants} layout>
                <button
                  type="button"
                  onClick={() => setExpanded(isExpanded ? null : index)}
                  className={`w-full rounded-[2rem] border p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${config.panel}`}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
                    <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${config.icon}`}>
                      <LightBulbIcon className="h-7 w-7" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] ${config.badge}`}>
                          {config.label}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 dark:border-white/10 dark:bg-black/15">
                          ~{rec.estimated_time_min} мин
                        </span>
                      </div>

                      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="min-w-0">
                          <h2 className="truncate text-xl font-black text-slate-950 dark:text-white">{rec.topic}</h2>
                          <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-600 dark:text-slate-400">{rec.why}</p>
                        </div>
                        {mastery != null && (
                          <div className="min-w-[160px]">
                            <div className="mb-1 flex justify-between text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                              <span>уровень</span>
                              <span>{mastery}%</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                              <div className={`h-full rounded-full ${config.bar}`} style={{ width: `${Math.min(100, Math.max(0, mastery))}%` }} />
                            </div>
                          </div>
                        )}
                      </div>

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-5 grid gap-3 md:grid-cols-3">
                              <div className="rounded-2xl border border-white/70 bg-white/75 p-4 dark:border-white/10 dark:bg-black/15">
                                <BoltIcon className="mb-3 h-5 w-5 text-sky-500" />
                                <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Почему сейчас</p>
                                <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">{rec.why_now}</p>
                              </div>
                              <div className="rounded-2xl border border-white/70 bg-white/75 p-4 dark:border-white/10 dark:bg-black/15">
                                <ShieldExclamationIcon className="mb-3 h-5 w-5 text-rose-500" />
                                <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Если пропустить</p>
                                <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">{rec.if_skipped}</p>
                              </div>
                              <div className="rounded-2xl border border-white/70 bg-white/75 p-4 dark:border-white/10 dark:bg-black/15">
                                <ArrowRightIcon className="mb-3 h-5 w-5 text-emerald-500" />
                                <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Действие</p>
                                <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">{rec.action}</p>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-black text-slate-500 dark:text-slate-400">
                      <ClockIcon className="h-5 w-5" />
                      <motion.span animate={{ rotate: isExpanded ? 90 : 0 }}>
                        <ArrowRightIcon className="h-5 w-5" />
                      </motion.span>
                    </div>
                  </div>
                </button>
              </motion.article>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}
