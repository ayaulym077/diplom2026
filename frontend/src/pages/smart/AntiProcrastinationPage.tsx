import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardHeader, Button } from '@/components/ui'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  FireIcon,
  TrophyIcon,
  CheckCircleIcon,
  StarIcon,
  BoltIcon,
  SparklesIcon,
  ClockIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

interface StreakData {
  current_streak: number; longest_streak: number; total_study_days: number
  micro_tasks_today: number; total_micro_tasks: number; streak_message: string
  next_milestone: { target: number; remaining: number; reward: string }
}

interface MicroTask {
  id: number; title: string; description: string; type: string
  difficulty: number; minutes: number; points: number; completed: boolean
}

const difficultyStars = (d: number) => Array.from({ length: 5 }, (_, i) => i < d)

export default function AntiProcrastinationPage() {
  const [streak, setStreak] = useState<StreakData | null>(null)
  const [tasks, setTasks] = useState<MicroTask[]>([])
  const [, setLoading] = useState(true)
  const [completing, setCompleting] = useState<number | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [s, t] = await Promise.all([smartService.getStreak(), smartService.getMicroTasks()])
      setStreak(s as any)
      setTasks((t as any) || [])
    } catch { toast.error('Ошибка загрузки') } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const checkIn = async () => {
    try {
      await smartService.recordActivity()
      toast.success('Активность записана!')
      load()
    } catch { toast.error('Ошибка') }
  }

  const completeTask = async (taskId: number) => {
    setCompleting(taskId)
    try {
      const res = await smartService.completeMicroTask(taskId)
      const d = res as any
      toast.success(`+${d.points_earned} очков! ${d.message}`)
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, completed: true } : t))
      smartService.getStreak().then(s => setStreak(s as any)).catch(() => {})
    } catch { toast.error('Ошибка') } finally { setCompleting(null) }
  }

  const taskTypeIcons: Record<string, any> = {
    review: SparklesIcon, practice: BoltIcon, explore: StarIcon, quiz: TrophyIcon,
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center shadow-glow">
              <FireIcon className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">Антипрокрастинация</h1>
              <p className="text-slate-600 dark:text-gray-400 mt-1">Мини-задания, стрики и геймификация обучения</p>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Streak hero */}
      {streak && (
        <motion.div variants={itemVariants}>
          <Card padding="none">
            <div className="relative p-8 rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 overflow-hidden">
              <div className="absolute inset-0 bg-black/5" />
              <div className="relative flex flex-col sm:flex-row items-center gap-6 text-white">
                <div className="flex flex-col items-center">
                  <div className="text-6xl mb-2">🔥</div>
                  <div className="text-5xl font-display font-bold">{streak.current_streak}</div>
                  <p className="text-sm text-white/80">дней подряд</p>
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <p className="text-xl font-bold">{streak.streak_message}</p>
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-white/20 dark:bg-white/10 dark:backdrop-blur-sm text-center">
                      <p className="text-2xl font-bold">{streak.longest_streak}</p>
                      <p className="text-[10px] text-white/90">Рекорд</p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/20 dark:bg-white/10 dark:backdrop-blur-sm text-center">
                      <p className="text-2xl font-bold">{streak.total_study_days}</p>
                      <p className="text-[10px] text-white/90">Всего дней</p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/20 dark:bg-white/10 dark:backdrop-blur-sm text-center">
                      <p className="text-2xl font-bold">{streak.total_micro_tasks}</p>
                      <p className="text-[10px] text-white/90">Задач</p>
                    </div>
                  </div>

                  {/* Milestone progress */}
                  {streak.next_milestone && (
                    <div className="mt-4 p-3 rounded-xl bg-white/20 dark:bg-white/10 dark:backdrop-blur-sm">
                      <div className="flex justify-between text-xs mb-2">
                        <span>🏆 {streak.next_milestone.reward}</span>
                        <span>Осталось {streak.next_milestone.remaining} дн.</span>
                      </div>
                      <div className="h-2 bg-black/20 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-white rounded-full transition-all"
                          style={{ width: `${((streak.next_milestone.target - streak.next_milestone.remaining) / streak.next_milestone.target) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* Check in button */}
      <motion.div variants={itemVariants} className="flex justify-center">
        <Button onClick={checkIn} size="lg" variant="secondary" icon={<FireIcon className="w-5 h-5" />}>
          Отметиться сегодня
        </Button>
      </motion.div>

      {/* Micro tasks */}
      <motion.div variants={itemVariants}>
        <Card>
          <CardHeader title="Мини-задания" subtitle="Быстрые задачи для поддержания стрика" />
          {tasks.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircleIcon className="w-12 h-12 mx-auto text-green-400 mb-3" />
              <p className="text-gray-500">Все задания выполнены!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map((task, index) => {
                const Icon = taskTypeIcons[task.type] || BoltIcon
                return (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.08 }}
                    className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${task.completed
                      ? 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800/30 opacity-60'
                      : 'bg-white dark:bg-dark-200 border-transparent hover:border-primary-200 dark:hover:border-primary-700/40'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-400/20 to-red-400/20 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium text-sm ${task.completed ? 'line-through text-gray-400' : 'text-slate-900 dark:text-white'}`}>
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-gray-400 mt-0.5">{task.description}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <div className="flex items-center gap-0.5">
                          {difficultyStars(task.difficulty).map((filled, i) => (
                            <StarIcon key={i} className={`w-3 h-3 ${filled ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`} />
                          ))}
                        </div>
                        <span className="text-[10px] text-black flex items-center gap-0.5">
                          <ClockIcon className="w-3 h-3" /> {task.minutes} мин
                        </span>
                        <span className="text-[10px] font-bold text-orange-500">+{task.points} XP</span>
                      </div>
                    </div>
                    {!task.completed && (
                      <Button
                        onClick={() => completeTask(task.id)}
                        loading={completing === task.id}
                        size="sm"
                        variant="accent"
                      >
                        Готово
                      </Button>
                    )}
                    {task.completed && <CheckCircleIcon className="w-6 h-6 text-green-500 flex-shrink-0" />}
                  </motion.div>
                )
              })}
            </div>
          )}
        </Card>
      </motion.div>
    </motion.div>
  )
}

