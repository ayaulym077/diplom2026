import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import api from '@/services/api'
import {
  GiftIcon,
  SparklesIcon,
  TrophyIcon,
  ClockIcon,
  CheckCircleIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  WalletIcon,
} from '@heroicons/react/24/outline'

interface BonusItem {
  id: number
  title: string
  description: string | null
  bonus_type: string | null
  points_cost: number | null
}

interface Transaction {
  id: number
  type: string | null
  points: number
  description: string | null
  created_at: string | null
}

interface PointsInfo {
  total_points: number
  available_points: number
  level: number
  current_xp?: number
  daily_streak?: number
  best_streak?: number
}

export default function BonusesPage() {
  const [bonuses, setBonuses] = useState<BonusItem[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [points, setPoints] = useState<PointsInfo | null>(null)
  const [activeTab, setActiveTab] = useState<'shop' | 'history'>('shop')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get<{ bonuses: BonusItem[]; points: PointsInfo | null }>('/bonuses').catch(() => ({ bonuses: [], points: null })),
      api.get<{ transactions: Transaction[]; points: PointsInfo | null }>('/bonuses/transactions').catch(() => ({ transactions: [], points: null })),
    ]).then(([bData, tData]) => {
      setBonuses(bData.bonuses ?? [])
      setTransactions(tData.transactions ?? [])
      setPoints(bData.points ?? tData.points ?? null)
    }).finally(() => setLoading(false))
  }, [])

  const userPoints = points?.available_points ?? 0
  const totalPoints = points?.total_points ?? 0
  const level = points?.level ?? 1
  const levelLabel = level >= 10 ? 'Платиновый' : level >= 5 ? 'Золотой' : level >= 3 ? 'Серебряный' : 'Бронзовый'
  const levelColor = level >= 10 ? 'from-cyan-400 to-blue-600' : level >= 5 ? 'from-yellow-400 to-yellow-600' : level >= 3 ? 'from-gray-300 to-gray-500' : 'from-amber-600 to-amber-800'

  const totalEarned = transactions.filter(t => t.points > 0).reduce((s, t) => s + t.points, 0)
  const totalSpent = Math.abs(transactions.filter(t => t.points < 0).reduce((s, t) => s + t.points, 0))

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">Бонусы и награды</h1>
        <p className="text-black dark:text-gray-400 mt-1">Зарабатывайте баллы и обменивайте их на награды</p>
      </div>

      {/* Hero cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
        <div className="md:col-span-1 rounded-[2rem] bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 dark:from-dark-100 dark:via-primary-950/20 dark:to-dark-200 border border-indigo-500/20 shadow-xl p-6 sm:p-8 relative overflow-hidden group flex flex-col items-center text-center justify-center">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-primary-500/10 blur-[100px] rounded-full mix-blend-screen pointer-events-none transition-transform duration-1000 group-hover:scale-110" />
          <div className="relative z-10 flex flex-col items-center gap-4">
            <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-[1.4rem] bg-gradient-to-br ${levelColor} p-[2px] shadow-lg rotate-3 hover:rotate-6 transition-transform`}>
              <div className="w-full h-full rounded-[1.3rem] bg-slate-900 flex items-center justify-center overflow-hidden">
                <TrophyIcon className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
              </div>
            </div>
            <div>
              <p className="text-5xl font-extrabold text-white tracking-tight">{userPoints}</p>
              <p className="text-sm font-medium text-slate-300 dark:text-gray-400 mt-1 uppercase tracking-wider">Доступно баллов</p>
            </div>
            <span className={`px-4 py-1.5 rounded-full text-xs font-bold text-white bg-gradient-to-r ${levelColor} shadow-md uppercase tracking-wider`}>
              Ур. {level} · {levelLabel}
            </span>
          </div>
        </div>

        <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 shadow-sm hover:shadow-lg transition-all flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-green-500/10 text-green-600 dark:text-green-400 flex flex-shrink-0 items-center justify-center shadow-sm">
              <ArrowUpIcon className="w-7 h-7" />
            </div>
            <div>
              <p className="text-3xl font-bold text-gray-900 dark:text-white leading-none">+{totalEarned}</p>
              <p className="text-sm font-medium text-gray-500 mt-1 uppercase tracking-wider">Заработано</p>
            </div>
          </div>

          <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 shadow-sm hover:shadow-lg transition-all flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex flex-shrink-0 items-center justify-center shadow-sm">
              <ArrowDownIcon className="w-7 h-7" />
            </div>
            <div>
              <p className="text-3xl font-bold text-gray-900 dark:text-white leading-none">-{totalSpent}</p>
              <p className="text-sm font-medium text-gray-500 mt-1 uppercase tracking-wider">Потрачено</p>
            </div>
          </div>

          <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 shadow-sm hover:shadow-lg transition-all sm:col-span-2 flex flex-col justify-center">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest flex items-center gap-2">
                <WalletIcon className="w-5 h-5 text-gray-400" />
                Всего заработано
              </p>
              <p className="text-sm font-bold text-primary-600 dark:text-primary-400">{totalPoints} <span className="text-gray-400 text-xs">Всего</span></p>
            </div>
            <div className="w-full h-4 bg-gray-200 dark:bg-dark-200 rounded-full overflow-hidden shadow-inner flex">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min((totalPoints / Math.max(totalPoints + 500, 1000)) * 100, 100)}%` }}
                transition={{ duration: 1, delay: 0.2, type: 'spring' }}
                className="h-full rounded-full bg-gradient-to-r from-primary-500 to-secondary-500 shadow-[0_0_10px_rgba(99,102,241,0.5)] relative"
              >
                <div className="absolute inset-0 bg-white/20 w-1/2 -skew-x-12 animate-[shimmer_2s_infinite]" />
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 bg-gray-100/50 dark:bg-black/20 backdrop-blur-md rounded-2xl p-1.5 w-fit border border-gray-200/50 dark:border-white/5">
        {(['shop', 'history'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-2.5 rounded-[1rem] text-sm font-bold transition-all ${activeTab === tab
              ? 'bg-white dark:bg-white/10 text-primary-600 dark:text-primary-400 shadow-md ring-1 ring-gray-900/5 dark:ring-white/10'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-white/50 dark:hover:bg-white/5'
              }`}
          >
            {tab === 'shop' ? 'Магазин' : 'История'}
          </button>
        ))}
      </div>

      {/* Shop */}
      {activeTab === 'shop' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {bonuses.length === 0 && (
            <div className="col-span-full">
              <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-10 text-center flex flex-col items-center justify-center">
                <GiftIcon className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
                <p className="text-gray-500 font-medium">Бонусы пока не добавлены</p>
              </div>
            </div>
          )}
          {bonuses.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 shadow-sm hover:shadow-xl transition-all relative overflow-hidden flex flex-col h-full group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/5 blur-3xl pointer-events-none group-hover:bg-primary-500/10 transition-colors" />

                <div className="flex items-start gap-4 mb-4 relative z-10">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-400 to-secondary-500 flex items-center justify-center flex-shrink-0 shadow-lg text-white">
                    <GiftIcon className="w-7 h-7" />
                  </div>
                  <div className="flex-1 min-w-0 pt-1">
                    <h3 className="font-bold text-gray-900 dark:text-white text-base leading-tight pr-2">{item.title}</h3>
                    {item.bonus_type && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-500/10 px-2.5 py-1 rounded-full mt-2 inline-block border border-primary-100 dark:border-primary-500/20">
                        {item.bonus_type}
                      </span>
                    )}
                  </div>
                </div>
                {item.description && (
                  <p className="text-sm text-gray-700 dark:text-gray-300 flex-1 leading-relaxed relative z-10 bg-white/50 dark:bg-black/20 p-3 rounded-xl border border-gray-100 dark:border-white/5">
                    {item.description}
                  </p>
                )}
                {item.points_cost != null && (
                  <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-200 dark:border-white/10 relative z-10">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                        <SparklesIcon className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-extrabold text-lg text-gray-900 dark:text-white leading-none">{item.points_cost}</span>
                        <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">баллов</span>
                      </div>
                    </div>
                    <button
                      disabled={userPoints < (item.points_cost ?? 0)}
                      onClick={async () => {
                        if (userPoints < (item.points_cost ?? 0)) {
                          toast.error('Недостаточно баллов')
                          return
                        }
                        try {
                          const res = await api.post<{ success: boolean; message: string; remaining_points: number }>(`/bonuses/claim/${item.id}`)
                          toast.success(res.message || 'Бонус получен!')
                          setPoints(prev => prev ? { ...prev, available_points: res.remaining_points } : prev)
                          setBonuses(prev => prev.filter(b => b.id !== item.id))
                        } catch (err: any) {
                          toast.error(err?.response?.data?.detail || 'Ошибка при получении бонуса')
                        }
                      }}
                      className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm flex items-center gap-2 ${userPoints >= (item.points_cost ?? 0)
                        ? 'bg-primary-500 hover:bg-primary-600 text-white shadow-primary-500/25'
                        : 'bg-gray-100 dark:bg-dark-200 text-gray-400 cursor-not-allowed'
                        }`}
                    >
                      {userPoints >= (item.points_cost ?? 0) ? 'Обменять' : 'Мало баллов'}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* History */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          {transactions.length === 0 && (
            <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-10 text-center flex flex-col items-center justify-center">
              <ClockIcon className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
              <p className="text-gray-500 font-medium">История транзакций пуста</p>
            </div>
          )}
          {transactions.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <div className="rounded-3xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex items-center gap-4 group">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm transition-transform group-hover:scale-110 ${item.points > 0
                  ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                  : 'bg-red-500/10 text-red-600 dark:text-red-400'
                  }`}>
                  {item.points > 0 ? (
                    <CheckCircleIcon className="w-6 h-6" />
                  ) : (
                    <ArrowDownIcon className="w-6 h-6" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base font-bold text-gray-900 dark:text-white truncate">{item.description ?? (item.points > 0 ? 'Начислено' : 'Списано')}</p>
                  {item.created_at && (
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-1.5 uppercase tracking-wider">
                      <ClockIcon className="w-3.5 h-3.5" />
                      {new Date(item.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  )}
                </div>
                <div className={`px-4 py-2 rounded-xl text-lg font-black flex-shrink-0 tabular-nums ${item.points > 0
                  ? 'bg-green-50 dark:bg-green-500/10 text-green-600 dark:text-green-400 border border-green-200 dark:border-green-500/20'
                  : 'bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20'
                  }`}>
                  {item.points > 0 ? '+' : ''}{item.points}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  )
}
