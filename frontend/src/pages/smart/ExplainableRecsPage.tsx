import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, Button } from '@/components/ui'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  LightBulbIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  ClockIcon,
  QuestionMarkCircleIcon,
  BoltIcon,
  ShieldExclamationIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

interface Rec {
  topic: string; current_mastery?: number; priority: string; why: string
  why_now: string; if_skipped: string; action: string; estimated_time_min: number
}

const priorityConfig: Record<string, { bg: string; text: string; label: string; glow: string }> = {
  critical: { bg: 'bg-red-500/10 dark:bg-red-500/20 text-red-700 dark:text-red-400 border border-red-500/20', text: 'text-red-600 dark:text-red-400', label: 'Критично', glow: 'shadow-red-500/20' },
  high: { bg: 'bg-orange-500/10 dark:bg-orange-500/20 text-orange-700 dark:text-orange-400 border border-orange-500/20', text: 'text-orange-600 dark:text-orange-400', label: 'Высокий', glow: 'shadow-orange-500/20' },
  medium: { bg: 'bg-yellow-500/10 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 border border-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400', label: 'Средний', glow: 'shadow-yellow-500/20' },
  low: { bg: 'bg-green-500/10 dark:bg-green-500/20 text-green-700 dark:text-green-400 border border-green-500/20', text: 'text-green-600 dark:text-green-400', label: 'Низкий', glow: 'shadow-green-500/20' },
}

export default function ExplainableRecsPage() {
  const [recs, setRecs] = useState<Rec[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<number | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await smartService.getExplainableRecommendations()
      setRecs((res as any) || [])
    } catch { toast.error('Ошибка загрузки') } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center shadow-glow">
                <LightBulbIcon className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-display font-bold text-black dark:text-white">AI Рекомендации</h1>
                <p className="text-black dark:text-gray-400 mt-1">Объяснимые рекомендации с прозрачной логикой</p>
              </div>
            </div>
            <Button onClick={load} loading={loading} variant="outline" size="sm" icon={<ArrowPathIcon className="w-4 h-4" />}>
              Обновить
            </Button>
          </div>
        </Card>
      </motion.div>

      {recs.length === 0 && !loading ? (
        <motion.div variants={itemVariants}>
          <Card>
            <div className="text-center py-12">
              <LightBulbIcon className="w-16 h-16 mx-auto text-yellow-300 mb-3" />
              <p className="text-xl font-bold text-black dark:text-white">Нет рекомендаций</p>
              <p className="text-black dark:text-gray-400 mt-1">Продолжайте обучение — рекомендации появятся на основе ваших данных</p>
            </div>
          </Card>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {recs.map((rec, index) => {
            const p = priorityConfig[rec.priority] || priorityConfig.medium
            const isExpanded = expanded === index

            return (
              <motion.div
                key={index}
                variants={itemVariants}
                layout
              >
                <div 
                  onClick={() => setExpanded(isExpanded ? null : index)}
                  className={`relative overflow-hidden cursor-pointer transition-all duration-300 rounded-[2rem] border ${
                    isExpanded 
                      ? 'bg-white/90 dark:bg-dark-200/90 border-primary-500/30 shadow-[0_8px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]' 
                      : 'bg-white/60 dark:bg-dark-200/40 border-gray-200/60 dark:border-white/5 hover:bg-white/80 dark:hover:bg-dark-200/60 hover:shadow-lg'
                  } backdrop-blur-xl group`}
                >
                  <div className={`absolute top-0 right-0 w-64 h-64 rounded-full blur-[80px] pointer-events-none transition-opacity duration-500 ${isExpanded ? 'opacity-30' : 'opacity-10 group-hover:opacity-20'} ${p.bg.split(' ')[0]}`} />

                  <div className="p-5 sm:p-6 relative z-10 flex flex-col md:flex-row items-stretch md:items-start gap-5">
                    <div className={`w-14 h-14 rounded-[1.2rem] flex items-center justify-center flex-shrink-0 shadow-md ${p.glow} bg-white dark:bg-dark-100 border border-gray-100 dark:border-white/5`}>
                      <LightBulbIcon className={`w-7 h-7 ${p.text}`} />
                    </div>
                    
                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <div className="flex items-center gap-3 mb-2 flex-wrap">
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-widest ${p.bg}`}>
                          {p.label}
                        </span>
                        {rec.current_mastery != null && (
                          <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-widest bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300">
                            Освоено: {rec.current_mastery}%
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white leading-tight mb-3 pr-8">{rec.topic}</h3>

                      {/* Why (Always visible) */}
                      {!isExpanded && (
                        <div className="flex items-start gap-2 text-gray-600 dark:text-gray-400 line-clamp-2">
                          <QuestionMarkCircleIcon className="w-5 h-5 flex-shrink-0 mt-0.5 text-blue-500" />
                          <p className="text-[15px] leading-relaxed">{rec.why}</p>
                        </div>
                      )}

                      {/* Expanded details */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0, marginTop: 0 }}
                            animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                            exit={{ opacity: 0, height: 0, marginTop: 0 }}
                            className="space-y-3 overflow-hidden"
                          >
                            <div className="p-4 rounded-xl relative overflow-hidden bg-blue-50/50 dark:bg-blue-900/10 border border-blue-500/10 hover:border-blue-500/20 transition-colors">
                              <div className="flex items-start gap-3">
                                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                  <QuestionMarkCircleIcon className="w-4.5 h-4.5 text-blue-600 dark:text-blue-400" />
                                </div>
                                <div>
                                  <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-1 mt-1">Почему?</p>
                                  <p className="text-[15px] font-medium text-gray-800 dark:text-gray-200 leading-relaxed">{rec.why}</p>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="p-4 rounded-xl relative overflow-hidden bg-purple-50/50 dark:bg-purple-900/10 border border-purple-500/10 hover:border-purple-500/20 transition-colors">
                                <div className="flex items-start gap-3">
                                  <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <BoltIcon className="w-4.5 h-4.5 text-purple-600 dark:text-purple-400" />
                                  </div>
                                  <div>
                                    <p className="text-[11px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-widest mb-1 mt-1">Почему сейчас?</p>
                                    <p className="text-sm font-medium text-gray-800 dark:text-gray-200 leading-relaxed">{rec.why_now}</p>
                                  </div>
                                </div>
                              </div>

                              <div className="p-4 rounded-xl relative overflow-hidden bg-red-50/50 dark:bg-red-900/10 border border-red-500/10 hover:border-red-500/20 transition-colors">
                                <div className="flex items-start gap-3">
                                  <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <ShieldExclamationIcon className="w-4.5 h-4.5 text-red-600 dark:text-red-400" />
                                  </div>
                                  <div>
                                    <p className="text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-widest mb-1 mt-1">Если пропустить?</p>
                                    <p className="text-sm font-medium text-gray-800 dark:text-gray-200 leading-relaxed">{rec.if_skipped}</p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="p-4 rounded-xl relative overflow-hidden bg-emerald-50/50 dark:bg-emerald-900/10 border border-emerald-500/10 hover:border-emerald-500/20 transition-colors">
                              <div className="flex items-start gap-3">
                                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                  <ArrowRightIcon className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
                                </div>
                                <div>
                                  <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-1 mt-1">Необходимое действие</p>
                                  <p className="text-[15px] font-medium text-gray-800 dark:text-gray-200 leading-relaxed">{rec.action}</p>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    
                    <div className="flex md:flex-col items-center justify-between md:justify-start gap-4 md:items-end w-full md:w-auto mt-4 md:mt-0 pt-4 md:pt-0 border-t border-gray-100 dark:border-white/5 md:border-0 md:pl-4 md:border-l">
                      <div className="flex flex-row md:flex-col items-center gap-2 text-gray-500 dark:text-gray-400">
                        <ClockIcon className="w-5 h-5" />
                        <span className="text-sm font-bold">~{rec.estimated_time_min} мин</span>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400 md:mt-auto">
                        <motion.div animate={{ rotate: isExpanded ? 180 : 0 }}>
                          <ArrowRightIcon className="w-4 h-4 rotate-90" />
                        </motion.div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}
