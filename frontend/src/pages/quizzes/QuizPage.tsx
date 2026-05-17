import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card } from '@/components/ui'
import api from '@/services/api'
import {
  TrophyIcon,
  BoltIcon,
  XCircleIcon,
  ArrowRightIcon,
  ClockIcon,
  AcademicCapIcon,
  LanguageIcon,
  CodeBracketIcon,
  BeakerIcon,
  CalculatorIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline'
import { CheckCircleIcon as CheckCircleSolid, StarIcon as StarSolid } from '@heroicons/react/24/solid'

// =========== TYPES ===========
interface QuizQuestion {
  id: number
  question: string
  options: string[]
  correct: number
  explanation: string
}

interface QuizCategory {
  id: string
  name: string
  icon: string
  color: string
  bgColor: string
  questions: QuizQuestion[]
  xpReward: number
  difficulty: 'Легко' | 'Средне' | 'Сложно'
  bestScore?: number | null
}

interface LeaderEntry {
  rank: number
  user_id: number
  name: string
  total_xp: number
  is_me: boolean
}

interface MyStats {
  total_attempts: number
  total_xp: number
  perfect_scores: number
}

// =========== ICON MAP ===========
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  CalculatorIcon, CodeBracketIcon, LanguageIcon, BeakerIcon,
  AcademicCapIcon, ChartBarIcon,
}

function getCatIcon(name: string) {
  return ICON_MAP[name] || AcademicCapIcon
}

// =========== DATA ===========
type QuizState = 'categories' | 'quiz' | 'result'

export default function QuizPage() {
  const [state, setState] = useState<QuizState>('categories')
  const [categories, setCategories] = useState<QuizCategory[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderEntry[]>([])
  const [myStats, setMyStats] = useState<MyStats>({ total_attempts: 0, total_xp: 0, perfect_scores: 0 })
  const [selectedCategory, setSelectedCategory] = useState<QuizCategory | null>(null)
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const [answers, setAnswers] = useState<(number | null)[]>([])
  const [showExplanation, setShowExplanation] = useState(false)
  const [activeTab, setActiveTab] = useState<'categories' | 'leaderboard'>('categories')
  const [loading, setLoading] = useState(true)


  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    try {
      const [catsRes, statsRes] = await Promise.all([
        api.get<QuizCategory[]>('/quiz/categories'),
        api.get<MyStats>('/quiz/stats/my'),
      ])
      setCategories(catsRes)
      setMyStats(statsRes)
    } catch { /* backend may be unavailable */ }
    setLoading(false)
  }

  async function loadLeaderboard() {
    try {
      const res = await api.get<LeaderEntry[]>('/quiz/leaderboard')
      setLeaderboard(res)
    } catch { /* silent */ }
  }

  const startQuiz = (category: QuizCategory) => {
    setSelectedCategory(category)
    setCurrentQuestion(0)
    setSelectedAnswer(null)
    setAnswers([])
    setShowExplanation(false)
    setState('quiz')
  }

  const handleSelectAnswer = (idx: number) => {
    if (selectedAnswer !== null) return
    setSelectedAnswer(idx)
    setShowExplanation(true)
  }

  const handleNext = () => {
    if (!selectedCategory) return
    const newAnswers = [...answers, selectedAnswer]
    setAnswers(newAnswers)

    if (currentQuestion + 1 >= selectedCategory.questions.length) {
      // Quiz done — calculate score and award XP
      const correct = newAnswers.filter((a, i) => a === selectedCategory.questions[i].correct).length
      const xpEarned = Math.round((correct / selectedCategory.questions.length) * selectedCategory.xpReward)
      // Submit attempt to backend
      api.post('/quiz/attempts', {
        category_id: selectedCategory.id,
        category_name: selectedCategory.name,
        score: correct,
        total: selectedCategory.questions.length,
        xp_reward: selectedCategory.xpReward,
      }).then(() => {
        // Refresh stats after successful submit
        api.get<MyStats>('/quiz/stats/my').then(r => setMyStats(r)).catch(() => {})
      }).catch(() => {})
      setMyStats(prev => ({ ...prev, total_xp: prev.total_xp + xpEarned }))
      setState('result')
    } else {
      setCurrentQuestion((prev) => prev + 1)
      setSelectedAnswer(null)
      setShowExplanation(false)
    }
  }

  const correctCount = answers.filter((a, i) => selectedCategory && a === selectedCategory.questions[i].correct).length

  // ============ RENDER ============

  if (state === 'quiz' && selectedCategory) {
    const q = selectedCategory.questions[currentQuestion]
    const progress = ((currentQuestion) / selectedCategory.questions.length) * 100

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <button onClick={() => setState('categories')} className="text-sm text-black hover:text-black dark:hover:text-gray-300 transition-colors">
            ← Назад к категориям
          </button>
          <span className="text-sm font-medium text-black dark:text-gray-400">
            Вопрос {currentQuestion + 1} из {selectedCategory.questions.length}
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-2 bg-white dark:bg-gray-800 rounded-full overflow-hidden">
          <motion.div className="h-full bg-gradient-to-r from-primary-500 to-secondary-500 rounded-full"
            initial={{ width: `${progress}%` }} animate={{ width: `${((currentQuestion + 1) / selectedCategory.questions.length) * 100}%` }}
            transition={{ duration: 0.4 }} />
        </div>

        {/* Question */}
        <motion.div key={currentQuestion} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
          <Card className="space-y-5">
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-xl ${selectedCategory.bgColor} flex-shrink-0`}>
                {(() => { const Icon = getCatIcon(selectedCategory.icon); return <Icon className={`w-5 h-5 ${selectedCategory.color}`} /> })()}
              </div>
              <div>
                <p className="text-xs font-medium text-black uppercase tracking-wide mb-1">{selectedCategory.name}</p>
                <h2 className="text-lg font-semibold text-black dark:text-white leading-snug">{q.question}</h2>
              </div>
            </div>

            <div className="space-y-3">
              {q.options.map((option, idx) => {
                let style = 'border border-black dark:border-gray-700 bg-white dark:bg-dark-200 hover:border-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 cursor-pointer'
                if (selectedAnswer !== null) {
                  if (idx === q.correct) style = 'border-2 border-green-500 bg-green-50 dark:bg-green-900/20 cursor-default'
                  else if (idx === selectedAnswer && idx !== q.correct) style = 'border-2 border-red-400 bg-red-50 dark:bg-red-900/20 cursor-default'
                  else style = 'border border-black dark:border-gray-700 bg-white dark:bg-dark-200 opacity-60 cursor-default'
                }
                return (
                  <motion.button key={idx} whileHover={selectedAnswer === null ? { scale: 1.01 } : {}} whileTap={selectedAnswer === null ? { scale: 0.99 } : {}}
                    onClick={() => handleSelectAnswer(idx)}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-all ${style}`}>
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 ${
                      selectedAnswer !== null && idx === q.correct ? 'bg-green-500 text-white' :
                      selectedAnswer === idx && idx !== q.correct ? 'bg-red-400 text-white' :
                      'bg-white dark:bg-dark-300 text-black dark:text-gray-400'
                    }`}>
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="text-sm font-medium text-black dark:text-white">{option}</span>
                    <span className="ml-auto">
                      {selectedAnswer !== null && idx === q.correct && <CheckCircleSolid className="w-5 h-5 text-green-500" />}
                      {selectedAnswer === idx && idx !== q.correct && <XCircleIcon className="w-5 h-5 text-red-400" />}
                    </span>
                  </motion.button>
                )
              })}
            </div>

            {/* Explanation */}
            <AnimatePresence>
              {showExplanation && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                  className={`rounded-xl p-4 ${selectedAnswer === q.correct ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' : 'bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800'}`}>
                  <p className="text-sm font-semibold mb-1 text-black dark:text-white">
                    {selectedAnswer === q.correct ? '✅ Правильно!' : '❌ Неправильно'}
                  </p>
                  <p className="text-sm text-black dark:text-gray-300">{q.explanation}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {selectedAnswer !== null && (
              <button onClick={handleNext}
                className="w-full flex items-center justify-center gap-2 py-3 bg-primary-500 hover:bg-primary-600 text-white font-medium rounded-xl transition-colors">
                {currentQuestion + 1 < selectedCategory.questions.length ? (
                  <><span>Следующий вопрос</span><ArrowRightIcon className="w-4 h-4" /></>
                ) : (
                  <><TrophyIcon className="w-4 h-4" /><span>Завершить тест</span></>
                )}
              </button>
            )}
          </Card>
        </motion.div>
      </div>
    )
  }

  if (state === 'result' && selectedCategory) {
    const total = selectedCategory.questions.length
    const xpEarned = Math.round((correctCount / total) * selectedCategory.xpReward)
    const percent = Math.round((correctCount / total) * 100)
    const isPerfect = correctCount === total
    const isPassed = percent >= 60

    return (
      <div className="max-w-lg mx-auto space-y-5">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12 }}>
          <Card className="text-center space-y-4">
            <div className="text-6xl">{isPerfect ? '🏆' : isPassed ? '🎉' : '📚'}</div>
            <div>
              <h2 className="text-2xl font-bold text-black dark:text-white">
                {isPerfect ? 'Идеальный результат!' : isPassed ? 'Отличная работа!' : 'Есть над чем поработать'}
              </h2>
              <p className="text-black mt-1">{selectedCategory.name}</p>
            </div>

            <div className="flex justify-center gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary-500">{correctCount}/{total}</div>
                <div className="text-xs text-black mt-0.5">Правильных ответов</div>
              </div>
              <div className="w-px bg-white dark:bg-gray-700" />
              <div className="text-center">
                <div className="text-3xl font-bold text-yellow-500">+{xpEarned}</div>
                <div className="text-xs text-black mt-0.5">XP получено</div>
              </div>
              <div className="w-px bg-white dark:bg-gray-700" />
              <div className="text-center">
                <div className="text-3xl font-bold text-green-500">{percent}%</div>
                <div className="text-xs text-black mt-0.5">Результат</div>
              </div>
            </div>

            {/* Per-question review */}
            <div className="space-y-2 text-left">
              {selectedCategory.questions.map((q, i) => (
                <div key={q.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl ${answers[i] === q.correct ? 'bg-green-50 dark:bg-green-900/10' : 'bg-red-50 dark:bg-red-900/10'}`}>
                  {answers[i] === q.correct
                    ? <CheckCircleSolid className="w-5 h-5 text-green-500 flex-shrink-0" />
                    : <XCircleIcon className="w-5 h-5 text-red-400 flex-shrink-0" />}
                  <p className="text-sm text-black dark:text-gray-300 truncate">{q.question}</p>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button onClick={() => startQuiz(selectedCategory)}
                className="flex-1 py-3 border border-black dark:border-gray-700 hover:bg-white dark:hover:bg-dark-200 rounded-xl text-sm font-medium text-black dark:text-gray-300 transition-colors">
                Пройти ещё раз
              </button>
              <button onClick={() => setState('categories')}
                className="flex-1 py-3 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-sm font-medium transition-colors">
                Другие тесты
              </button>
            </div>
          </Card>
        </motion.div>
      </div>
    )
  }

  // ===== CATEGORIES VIEW =====
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header stats */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-black dark:text-white">Тесты и Испытания</h1>
          <p className="text-black mt-0.5">Проверь знания и зарабатывай очки опыта</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 px-4 py-2 rounded-xl">
            <BoltIcon className="w-5 h-5 text-yellow-500" />
            <span className="font-bold text-yellow-700 dark:text-yellow-400">{myStats.total_xp} XP</span>
          </div>
          <div className="flex items-center gap-2 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 px-4 py-2 rounded-xl">
            <TrophyIcon className="w-5 h-5 text-orange-500" />
            <span className="font-bold text-orange-700 dark:text-orange-400">{myStats.perfect_scores} идеальных</span>
          </div>
        </div>
      </div>

      {/* Daily challenge banner */}
      <div className="bg-gradient-to-r from-primary-500 to-secondary-500 rounded-2xl p-5 text-white flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <StarSolid className="w-5 h-5 text-yellow-300" />
            <span className="text-sm font-medium text-primary-100">Ежедневное испытание</span>
          </div>
          <h3 className="text-lg font-bold">Смешанный тест — все предметы</h3>
          <p className="text-sm text-primary-100 mt-0.5">Бонус x2 XP сегодня!</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 text-sm text-primary-100">
            <ClockIcon className="w-4 h-4" />
            <span>23:14:00</span>
          </div>
          <button onClick={() => categories.length && startQuiz(categories[Math.floor(Math.random() * categories.length)])}
            className="px-5 py-2.5 bg-white text-primary-600 font-semibold rounded-xl hover:bg-primary-50 transition-colors text-sm">
            Начать!
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-black dark:border-gray-800">
        {(['categories', 'leaderboard'] as const).map((tab) => (
          <button key={tab}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${activeTab === tab ? 'border-primary-500 text-primary-600 dark:text-primary-400' : 'border-transparent text-black hover:text-black dark:hover:text-gray-300'}`}
            onClick={() => { setActiveTab(tab); if (tab === 'leaderboard') loadLeaderboard() }}>
            {tab === 'categories' ? 'Категории тестов' : '🏆 Рейтинг'}
          </button>
        ))}
      </div>

      {activeTab === 'categories' && (
        loading ? (
          <div className="text-center py-12 text-gray-500">Загрузка тестов...</div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const CatIcon = getCatIcon(cat.icon)
            return (
            <motion.div key={cat.id} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Card className={`border-2 ${cat.bgColor} cursor-pointer hover:shadow-sm transition-all`} onClick={() => startQuiz(cat)}>
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-xl ${cat.bgColor}`}>
                    <CatIcon className={`w-6 h-6 ${cat.color}`} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <BoltIcon className="w-4 h-4 text-yellow-500" />
                    <span className="text-sm font-semibold text-yellow-600 dark:text-yellow-400">+{cat.xpReward} XP</span>
                  </div>
                </div>
                <h3 className="font-bold text-black dark:text-white mb-1">{cat.name}</h3>
                <p className="text-xs text-black mb-3">{cat.questions.length} вопросов</p>
                <div className="flex items-center justify-between">
                  <span className={`text-xs px-2.5 py-1 rounded-lg font-medium ${
                    cat.difficulty === 'Легко' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                    cat.difficulty === 'Средне' ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400' :
                    'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                  }`}>{cat.difficulty}</span>
                  <ArrowRightIcon className={`w-4 h-4 ${cat.color}`} />
                </div>
              </Card>
            </motion.div>
            )
          })}
        </div>
        )
      )}

      {activeTab === 'leaderboard' && (
        <Card>
          <h3 className="font-bold text-black dark:text-white mb-4 flex items-center gap-2">
            <TrophyIcon className="w-5 h-5 text-yellow-500" /> Топ студентов
          </h3>
          <div className="space-y-3">
            {leaderboard.length === 0 && (
              <p className="text-center text-gray-500 py-4">Пока нет данных</p>
            )}
            {leaderboard.map((entry) => (
              <div key={entry.rank} className={`flex items-center gap-3 p-3 rounded-xl ${entry.is_me ? 'bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800' : entry.rank <= 3 ? 'bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-800/30' : 'bg-white dark:bg-dark-200'}`}>
                <span className={`w-7 text-sm font-bold text-center ${entry.rank === 1 ? 'text-yellow-500' : entry.rank === 2 ? 'text-gray-400' : entry.rank === 3 ? 'text-orange-500' : 'text-gray-500'}`}>
                  {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : entry.rank}
                </span>
                <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${entry.is_me ? 'from-primary-400 to-secondary-400' : 'from-gray-400 to-gray-600'} flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                  {entry.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-black dark:text-white">{entry.name}{entry.is_me ? ' (Вы)' : ''}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-yellow-600 dark:text-yellow-400">{entry.total_xp.toLocaleString()} XP</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </motion.div>
  )
}
