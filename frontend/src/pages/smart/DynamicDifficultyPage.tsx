import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardHeader, Button } from '@/components/ui'
import { api } from '@/services/api'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  AdjustmentsHorizontalIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  XCircleIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

interface DiffProfile {
  current_difficulty: number; target_success_rate: number; recent_success_rate: number
  comfort_zone: { min: number; max: number }; tasks_completed: number; status: string
}

interface QuizQ {
  id: number; question: string; options: string[]; correct: number; difficulty_tier: number
}

export default function DynamicDifficultyPage() {
  const [profile, setProfile] = useState<DiffProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [questions, setQuestions] = useState<QuizQ[]>([])
  const [currentQ, setCurrentQ] = useState<QuizQ | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [answered, setAnswered] = useState(false)
  const [history, setHistory] = useState<Array<{ correct: boolean; difficulty: number }>>([])

  const load = async () => {
    setLoading(true)
    try {
      const [profRes, catRes] = await Promise.all([
        smartService.getDifficultyProfile(),
        api.get<any[]>('/quiz/categories').catch(() => ({ data: [] })),
      ])
      setProfile(profRes as any)
      const allQs: QuizQ[] = []
      for (const cat of (catRes as any).data || []) {
        for (const q of (cat.questions || [])) {
          allQs.push({ id: q.id, question: q.question, options: q.options, correct: q.correct, difficulty_tier: q.difficulty_tier ?? 3 })
        }
      }
      setQuestions(allQs)
    } catch { toast.error('Ошибка загрузки') } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const startQuestion = () => {
    if (questions.length === 0) { toast.error('Нет доступных вопросов'); return }
    const diff = profile ? Math.round(profile.current_difficulty) : 3
    // Pick a question closest to the current difficulty, avoiding repeats
    const answeredIds = new Set(history.map((_, i) => i))
    const candidates = questions.filter((_, i) => !answeredIds.has(i))
    const pool = candidates.length > 0 ? candidates : questions
    pool.sort((a, b) => Math.abs(a.difficulty_tier - diff) - Math.abs(b.difficulty_tier - diff))
    const q = pool[0]
    setCurrentQ(q)
    setSelected(null)
    setAnswered(false)
  }

  const submitAnswer = async () => {
    if (selected === null || !currentQ) return
    const correct = selected === currentQ.correct
    setAnswered(true)

    try {
      const res = await smartService.recordDifficultyResult({
        difficulty: currentQ.difficulty_tier,
        correct,
        time_seconds: Math.floor(Math.random() * 30) + 10,
      })
      const d = res as any
      setHistory(prev => [...prev, { correct, difficulty: currentQ.difficulty_tier }])
      toast.success(d.message || (correct ? 'Верно!' : 'Неверно'))
      // Refresh profile
      smartService.getDifficultyProfile().then(r => setProfile(r as any)).catch(() => {})
    } catch { toast.error('Ошибка') }
  }

  const difficultyLabel = (d: number) => {
    if (d <= 2) return 'Лёгкий'
    if (d <= 4) return 'Средний'
    if (d <= 6) return 'Сложный'
    if (d <= 8) return 'Очень сложный'
    return 'Экспертный'
  }

  const difficultyColor = (d: number) => {
    if (d <= 2) return 'text-green-500'
    if (d <= 4) return 'text-blue-500'
    if (d <= 6) return 'text-yellow-500'
    if (d <= 8) return 'text-orange-500'
    return 'text-red-500'
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-yellow-500 to-green-500 flex items-center justify-center shadow-glow">
                <AdjustmentsHorizontalIcon className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-display font-bold text-black dark:text-white">Динамическая сложность</h1>
                <p className="text-black dark:text-gray-400 mt-1">Автоматическая подстройка уровня заданий</p>
              </div>
            </div>
            <Button onClick={load} loading={loading} variant="outline" size="sm" icon={<ArrowPathIcon className="w-4 h-4" />}>
              Обновить
            </Button>
          </div>
        </Card>
      </motion.div>

      {/* Profile stats */}
      {profile && (
        <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-glass p-4 text-center">
            <p className="text-xs text-black dark:text-gray-400">Текущий уровень</p>
            <p className={`text-2xl font-display font-bold ${difficultyColor(profile.current_difficulty)}`}>
              {profile.current_difficulty.toFixed(1)}
            </p>
            <p className="text-xs text-gray-400">{difficultyLabel(profile.current_difficulty)}</p>
          </div>
          <div className="card-glass p-4 text-center">
            <p className="text-xs text-black dark:text-gray-400">Успешность</p>
            <p className="text-2xl font-display font-bold text-black dark:text-white">
              {Math.round(profile.recent_success_rate * 100)}%
            </p>
            <p className="text-xs text-gray-400">Цель: {Math.round(profile.target_success_rate * 100)}%</p>
          </div>
          <div className="card-glass p-4 text-center">
            <p className="text-xs text-black dark:text-gray-400">Зона комфорта</p>
            <p className="text-lg font-bold text-black dark:text-white">
              {profile.comfort_zone.min.toFixed(1)} – {profile.comfort_zone.max.toFixed(1)}
            </p>
          </div>
          <div className="card-glass p-4 text-center">
            <p className="text-xs text-black dark:text-gray-400">Задач решено</p>
            <p className="text-2xl font-display font-bold text-black dark:text-white">{profile.tasks_completed}</p>
          </div>
        </motion.div>
      )}

      {/* Difficulty gauge */}
      {profile && (
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader title="Калибровка сложности" subtitle={`Статус: ${profile.status}`} />
            <div className="relative h-6 bg-gradient-to-r from-green-400 via-yellow-400 via-orange-400 to-red-500 rounded-full overflow-hidden">
              <div
                className="absolute top-0 h-full w-1 bg-white shadow-md rounded-full transition-all duration-500"
                style={{ left: `${(profile.current_difficulty / 10) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-black mt-1">
              <span>Лёгкий</span><span>Средний</span><span>Сложный</span><span>Экспертный</span>
            </div>

            {/* Success rate vs target */}
            <div className="mt-4 p-4 rounded-xl bg-white dark:bg-dark-200">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-black dark:text-gray-400">Успешность vs Цель</span>
                <span className={`font-bold ${profile.recent_success_rate >= profile.target_success_rate ? 'text-green-500' : 'text-orange-500'}`}>
                  {Math.round(profile.recent_success_rate * 100)}% / {Math.round(profile.target_success_rate * 100)}%
                </span>
              </div>
              <div className="h-3 bg-white dark:bg-dark-300 rounded-full overflow-hidden relative">
                {/* Target line */}
                <div
                  className="absolute top-0 h-full w-0.5 bg-gray-500 z-10"
                  style={{ left: `${profile.target_success_rate * 100}%` }}
                />
                {/* Actual bar */}
                <div
                  className={`h-full rounded-full transition-all ${profile.recent_success_rate >= profile.target_success_rate ? 'bg-green-500' : 'bg-orange-500'}`}
                  style={{ width: `${profile.recent_success_rate * 100}%` }}
                />
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Demo question */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader title="Тестовое задание" subtitle="Попробуйте ответить — система подстроится" />
          {!currentQ ? (
            <div className="text-center py-8">
              <Button onClick={startQuestion} icon={<ChartBarIcon className="w-5 h-5" />}>
                Начать задание
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${difficultyColor(currentQ.difficulty_tier)} bg-white dark:bg-dark-200`}>
                  Сложность: {currentQ.difficulty_tier}
                </span>
              </div>
              <p className="text-lg font-medium text-black dark:text-white">{currentQ.question}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {currentQ.options.map((opt, i) => {
                  let classes = 'p-4 rounded-xl border-2 cursor-pointer transition-all text-sm font-medium text-left '
                  if (!answered) {
                    classes += selected === i
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300'
                      : 'border-black dark:border-gray-700 hover:border-primary-300 text-black dark:text-white'
                  } else {
                    if (i === currentQ.correct) {
                      classes += 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                    } else if (selected === i && i !== currentQ.correct) {
                      classes += 'border-red-500 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                    } else {
                      classes += 'border-black dark:border-gray-700 text-black opacity-50'
                    }
                  }
                  return (
                    <button
                      key={i}
                      onClick={() => !answered && setSelected(i)}
                      className={classes}
                      disabled={answered}
                    >
                      <span className="flex items-center gap-2">
                        {answered && i === currentQ.correct && <CheckCircleIcon className="w-5 h-5 text-green-500" />}
                        {answered && selected === i && i !== currentQ.correct && <XCircleIcon className="w-5 h-5 text-red-500" />}
                        {opt}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="flex gap-2 justify-center">
                {!answered ? (
                  <Button onClick={submitAnswer} disabled={selected === null}>Ответить</Button>
                ) : (
                  <Button onClick={startQuestion}>Следующий вопрос</Button>
                )}
              </div>
            </div>
          )}
        </Card>
      </motion.div>

      {/* History */}
      {history.length > 0 && (
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader title="История ответов" />
            <div className="flex flex-wrap gap-2">
              {history.map((h, i) => (
                <div key={i} className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${h.correct ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'}`}>
                  {h.correct ? '✓' : '✗'}
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}
    </motion.div>
  )
}
