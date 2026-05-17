import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardHeader, Button } from '@/components/ui'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  ArrowPathIcon,
  PlusIcon,
  CheckCircleIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

interface SRCard {
  id: number; question: string; answer: string; interval_days: number
  repetition_number: number; streak: number; total_reviews: number
}
interface Stats {
  total_cards: number; due_today: number; due_this_week: number
  mastered: number; avg_easiness: number; retention_rate: number
}

const qualityLabels = [
  { q: 0, label: 'Не помню', color: 'bg-red-500', emoji: '😵' },
  { q: 1, label: 'Почти не помню', color: 'bg-red-400', emoji: '😰' },
  { q: 2, label: 'С трудом', color: 'bg-orange-400', emoji: '😓' },
  { q: 3, label: 'С подсказкой', color: 'bg-yellow-400', emoji: '🤔' },
  { q: 4, label: 'Хорошо', color: 'bg-green-400', emoji: '😊' },
  { q: 5, label: 'Отлично', color: 'bg-emerald-500', emoji: '🤩' },
]

export default function SpacedRepetitionPage() {
  const [cards, setCards] = useState<SRCard[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [loading, setLoading] = useState(true)
  const [reviewing, setReviewing] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [newQ, setNewQ] = useState('')
  const [newA, setNewA] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const [c, s] = await Promise.all([smartService.getDueCards(), smartService.getRepetitionStats()])
      setCards((c as any) || [])
      setStats((s as any))
      setCurrentIdx(0)
      setShowAnswer(false)
    } catch { toast.error('Ошибка загрузки') } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const current = cards[currentIdx]

  const review = async (quality: number) => {
    if (!current || reviewing) return
    setReviewing(true)
    try {
      const res = await smartService.reviewCard(current.id, quality)
      const d = res as any
      toast.success(d.message || `Интервал: ${d.interval_days} дн.`)
      // Move to next card
      const newCards = cards.filter((_, i) => i !== currentIdx)
      setCards(newCards)
      if (currentIdx >= newCards.length) setCurrentIdx(Math.max(0, newCards.length - 1))
      setShowAnswer(false)
      // Refresh stats
      smartService.getRepetitionStats().then(s => setStats(s as any)).catch(() => {})
    } catch { toast.error('Ошибка оценки') } finally { setReviewing(false) }
  }

  const createCard = async () => {
    if (!newQ.trim() || !newA.trim()) return
    try {
      await smartService.createCard({ question: newQ, answer: newA })
      toast.success('Карточка создана!')
      setNewQ(''); setNewA(''); setShowCreate(false)
      load()
    } catch { toast.error('Ошибка создания') }
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      {/* Header */}
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-secondary-500 to-primary-500 flex items-center justify-center shadow-glow">
                <ArrowPathIcon className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-display font-bold text-white">Кривая забывания</h1>
                <p className="text-gray-300 mt-1">Интервальное повторение по алгоритму SM-2</p>
              </div>
            </div>
            <Button onClick={() => setShowCreate(!showCreate)} variant="accent" size="sm" icon={<PlusIcon className="w-4 h-4" />}>
              Новая карточка
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Stats */}
      {stats && (
        <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Всего карточек', value: stats.total_cards, color: 'bg-blue-100 dark:bg-blue-900/30', textColor: 'text-blue-600 dark:text-blue-400' },
            { label: 'На сегодня', value: stats.due_today, color: 'bg-orange-100 dark:bg-orange-900/30', textColor: 'text-orange-600 dark:text-orange-400' },
            { label: 'Усвоено', value: stats.mastered, color: 'bg-green-100 dark:bg-green-900/30', textColor: 'text-green-600 dark:text-green-400' },
            { label: 'Ретенция', value: `${stats.retention_rate}%`, color: 'bg-purple-100 dark:bg-purple-900/30', textColor: 'text-purple-600 dark:text-purple-400' },
          ].map(s => (
            <div key={s.label} className="card-glass p-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${s.color} flex items-center justify-center`}>
                  <ChartBarIcon className={`w-5 h-5 ${s.textColor}`} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">{s.label}</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{s.value}</p>
                </div>
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {/* Create card form */}
      <AnimatePresence>
        {showCreate && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Card>
              <CardHeader title="Новая карточка" />
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-gray-300 mb-1 block">Вопрос</label>
                  <textarea
                    value={newQ}
                    onChange={e => setNewQ(e.target.value)}
                    className="w-full p-3 rounded-xl bg-white dark:bg-dark-200 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none resize-none"
                    rows={2}
                    placeholder="Введите вопрос..."
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-gray-300 mb-1 block">Ответ</label>
                  <textarea
                    value={newA}
                    onChange={e => setNewA(e.target.value)}
                    className="w-full p-3 rounded-xl bg-white dark:bg-dark-200 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none resize-none"
                    rows={2}
                    placeholder="Введите ответ..."
                  />
                </div>
                <div className="flex gap-2">
                  <Button onClick={createCard} size="sm">Создать</Button>
                  <Button onClick={() => setShowCreate(false)} variant="ghost" size="sm">Отмена</Button>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Flashcard review */}
      <motion.div variants={itemVariants}>
        {cards.length === 0 && !loading ? (
          <Card>
            <div className="text-center py-12">
              <CheckCircleIcon className="w-16 h-16 mx-auto text-green-400 mb-3" />
              <p className="text-xl font-bold text-gray-900 dark:text-white mb-2">Все карточки повторены!</p>
              <p className="text-gray-600 dark:text-gray-400">Создайте новые карточки или возвращайтесь позже</p>
            </div>
          </Card>
        ) : current ? (
          <Card padding="none">
            <div className="p-1">
              {/* Progress bar */}
              <div className="px-6 pt-4">
                <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium">
                  <span>Карточка {currentIdx + 1} из {cards.length}</span>
                  <span>Стрик: {current.streak} • Обзоров: {current.total_reviews}</span>
                </div>
                <div className="h-2 bg-white dark:bg-dark-200 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full transition-all" style={{ width: `${((currentIdx + 1) / cards.length) * 100}%` }} />
                </div>
              </div>

              <div className="p-8 text-center min-h-[200px] flex flex-col items-center justify-center">
                <div className="inline-block bg-primary-500/10 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400 px-3 py-1 rounded-full mb-6">
                  <p className="text-xs uppercase tracking-widest font-bold">Вопрос</p>
                </div>
                <p className="text-xl font-medium text-gray-900 dark:text-white">{current.question}</p>
              </div>

              {/* Answer */}
              <AnimatePresence>
                {showAnswer && (
                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <div className="px-8 pb-4 text-center border-t border-black dark:border-gray-800 pt-6">
                      <p className="text-xs uppercase tracking-widest font-bold text-green-500 mb-4">Ответ</p>
                      <p className="text-lg text-gray-900 dark:text-gray-200">{current.answer}</p>
                    </div>

                    {/* Quality buttons */}
                    <div className="px-6 pb-6">
                      <p className="text-xs text-center text-gray-600 dark:text-gray-400 mb-3 font-medium">Насколько хорошо вы помнили?</p>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {qualityLabels.map(q => (
                          <button
                            key={q.q}
                            onClick={() => review(q.q)}
                            disabled={reviewing}
                            className={`${q.color} text-white rounded-xl p-3 hover:opacity-90 transition-all hover:-translate-y-0.5 disabled:opacity-50 text-center`}
                          >
                            <span className="text-xl block">{q.emoji}</span>
                            <span className="text-[10px] block mt-1">{q.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {!showAnswer && (
                <div className="px-6 pb-6 text-center">
                  <Button onClick={() => setShowAnswer(true)} size="lg">
                    Показать ответ
                  </Button>
                </div>
              )}
            </div>
          </Card>
        ) : null}
      </motion.div>
    </motion.div>
  )
}
