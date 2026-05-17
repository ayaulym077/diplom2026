import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import { api } from '@/services/api'
import { TrophyIcon, StarIcon, FireIcon, AcademicCapIcon, CheckBadgeIcon } from '@heroicons/react/24/outline'

interface AchievementItem {
  id: number
  name: string
  description: string
  category: string | null
  icon_url: string | null
  badge_color: string
  points: number
  rarity: string
  unlocked: boolean
}

interface PointsData {
  total_points: number
  available_points: number
  level: number
  daily_streak: number
  best_streak: number
}

const RARITY_EMOJI: Record<string, string> = {
  common: '🎯',
  rare: '⭐',
  epic: '🏆',
  legendary: '👑',
}

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<AchievementItem[]>([])
  const [points, setPoints] = useState<PointsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<{ achievements: AchievementItem[]; points: PointsData | null }>('/bonuses/achievements')
      .then(r => {
        setAchievements(r.achievements)
        setPoints(r.points)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const unlockedCount = achievements.filter(a => a.unlocked).length
  const totalXP = points?.total_points ?? 0
  const level = points?.level ?? 1
  const nextLevelXP = level * 500
  const streak = points?.daily_streak ?? 0

  const stats = [
    { label: 'Всего достижений', value: unlockedCount, total: achievements.length, icon: TrophyIcon },
    { label: 'Заработано XP', value: totalXP, total: null, icon: StarIcon },
    { label: 'Текущая серия', value: streak, total: null, icon: FireIcon },
    { label: 'Уровень', value: level, total: null, icon: AcademicCapIcon },
  ]

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Загрузка достижений...</div>
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">Достижения</h1>
        <p className="text-black dark:text-gray-400 mt-1">Ваш прогресс и награды</p>
      </div>

      {/* Level Progress */}
      <Card className="bg-gradient-to-r from-primary-500 to-secondary-500 text-white border-0">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-white/80 text-sm">Уровень {level}</p>
            <p className="text-3xl font-bold">{totalXP} / {nextLevelXP} XP</p>
            <p className="text-white/80 text-sm mt-1">До следующего уровня: {Math.max(0, nextLevelXP - totalXP)} XP</p>
          </div>
          <div className="w-24 h-24 rounded-full bg-white flex items-center justify-center">
            <span className="text-4xl font-bold">{level}</span>
          </div>
        </div>
        <div className="mt-4 h-3 bg-white rounded-full overflow-hidden">
          <div 
            className="h-full bg-white rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, (totalXP / nextLevelXP) * 100)}%` }}
          />
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
          <Card key={stat.label} className="text-center">
            <div className="w-12 h-12 rounded-full bg-primary-100 dark:bg-primary-900/20 flex items-center justify-center mx-auto">
              <Icon className="w-6 h-6 text-primary-500" />
            </div>
            <p className="text-2xl font-bold text-black dark:text-white mt-3">
              {stat.value}{stat.total != null && <span className="text-gray-400">/{stat.total}</span>}
            </p>
            <p className="text-sm text-gray-500">{stat.label}</p>
          </Card>
          )
        })}
      </div>

      {/* Achievements Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {achievements.map((achievement) => (
          <motion.div
            key={achievement.id}
            whileHover={{ scale: 1.02 }}
            className={`p-4 rounded-2xl border-2 transition-all ${
              achievement.unlocked
                ? 'bg-gradient-to-br from-primary-50 to-secondary-50 dark:from-primary-900/20 dark:to-secondary-900/20 border-primary-200 dark:border-primary-800'
                : 'bg-white dark:bg-gray-800/50 border-black dark:border-gray-700'
            }`}
          >
            <div className="flex items-start justify-between">
              <span className="text-3xl">{RARITY_EMOJI[achievement.rarity] ?? '🎯'}</span>
              {achievement.unlocked && (
                <CheckBadgeIcon className="w-6 h-6 text-green-500" />
              )}
            </div>
            <h3 className={`font-semibold mt-3 ${achievement.unlocked ? 'text-black dark:text-white' : 'text-gray-500'}`}>
              {achievement.name}
            </h3>
            <p className="text-sm text-black mt-1">{achievement.description}</p>

            <div className="flex items-center justify-between mt-3">
              <p className="text-sm font-medium text-primary-500">+{achievement.points} XP</p>
              <span className={`text-xs px-2 py-0.5 rounded-lg font-medium ${
                achievement.rarity === 'legendary' ? 'bg-yellow-100 text-yellow-700' :
                achievement.rarity === 'epic' ? 'bg-purple-100 text-purple-700' :
                achievement.rarity === 'rare' ? 'bg-blue-100 text-blue-700' :
                'bg-gray-100 text-gray-600'
              }`}>{achievement.rarity}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  )
}
