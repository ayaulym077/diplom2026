import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CalendarIcon, MapPinIcon, UserIcon } from '@heroicons/react/24/outline'
import api from '@/services/api'

interface ScheduleItem {
  id: number
  group_id: number
  subject: { id: number; name: string; code: string } | null
  teacher: { name: string } | null
  day_of_week: string | null
  start_time: string | null
  end_time: string | null
  room: string | null
  lesson_type: string | null
}

const DAY_MAP: Record<string, number> = {
  monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 0,
}
const _DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
void _DAY_ORDER
const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const daysFull = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота']

const typeConfig: Record<string, { label: string; color: string; bg: string }> = {
  lecture: { label: 'Лекция', color: 'text-blue-700 dark:text-blue-400', bg: 'bg-blue-100 dark:bg-blue-900/30' },
  lab: { label: 'Лаб.', color: 'text-green-700 dark:text-green-400', bg: 'bg-green-100 dark:bg-green-900/30' },
  seminar: { label: 'Семинар', color: 'text-purple-700 dark:text-purple-400', bg: 'bg-purple-100 dark:bg-purple-900/30' },
}

const typeIconColor: Record<string, string> = {
  lecture: 'from-blue-400 to-blue-600',
  lab: 'from-green-400 to-emerald-600',
  seminar: 'from-purple-400 to-purple-600',
}

function formatTime(t: string | null) {
  if (!t) return ''
  // t is HH:MM:SS or HH:MM
  return t.substring(0, 5)
}

function formatRoom(room: string | null) {
  if (!room) return '—'
  const value = String(room).trim()
  const roomNumber = value.match(/\d+[A-Za-zА-Яа-я-]*/)?.[0]
  if (/^(\?{1,}|кб|каб|ауд)\.?\s*/i.test(value) && roomNumber) return `Ауд. ${roomNumber}`
  return value
}

export default function SchedulePage() {
  const today = new Date().getDay()
  const defaultDay = today >= 1 && today <= 5 ? today : 1
  const [activeDay, setActiveDay] = useState(defaultDay)
  const [allItems, setAllItems] = useState<ScheduleItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<ScheduleItem[]>('/schedule')
      .then(setAllItems)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  // Group by day_of_week
  const byDay: Record<number, ScheduleItem[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }
  for (const item of allItems) {
    const dn = item.day_of_week ? (DAY_MAP[item.day_of_week] ?? -1) : -1
    if (dn >= 0 && dn <= 6) byDay[dn].push(item)
  }
  // Sort each day by start_time
  for (const d of Object.keys(byDay)) {
    byDay[Number(d)].sort((a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? ''))
  }

  const classes = byDay[activeDay] ?? []

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-black dark:text-white">Расписание</h1>
          <p className="text-black dark:text-gray-400 mt-1">
            {daysFull[activeDay]}
            {activeDay === today && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">Сегодня</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <CalendarIcon className="w-4 h-4" />
          {new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
      </div>

      {/* Day selector */}
      <div className="flex gap-2 p-1.5 bg-white/60 dark:bg-white/5 backdrop-blur-xl rounded-2xl overflow-x-auto border border-gray-200/50 dark:border-white/10 shadow-sm">
        {[1, 2, 3, 4, 5, 6].map(day => {
          const hasClasses = (byDay[day] ?? []).length > 0
          return (
            <button
              key={day}
              onClick={() => setActiveDay(day)}
              className={`relative flex-1 min-w-[56px] py-3 px-4 rounded-[14px] text-sm font-semibold transition-all duration-300 ${
                activeDay === day
                  ? 'bg-white dark:bg-primary-500/20 text-primary-600 shadow-sm border border-gray-100 dark:border-primary-500/30'
                  : 'text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5 border border-transparent'
              }`}
            >
              <span className="block text-center">{days[day]}</span>
              {day === today && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
              )}
              {hasClasses && activeDay !== day && (
                <span className="block mx-auto mt-1.5 w-1 h-1 rounded-full bg-gray-400 dark:bg-gray-500" />
              )}
            </button>
          )
        })}
      </div>

      {/* Classes */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeDay}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="space-y-3"
        >
          {classes.length > 0 ? (
            classes.map((item, i) => {
              const tc = typeConfig[item.lesson_type ?? ''] ?? typeConfig.lecture
              const iconGrad = typeIconColor[item.lesson_type ?? ''] ?? typeIconColor.lecture
              const startFmt = formatTime(item.start_time)
              const endFmt = formatTime(item.end_time)
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="group flex gap-3 sm:gap-4 p-4 sm:p-5 rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 hover:border-gray-300 dark:hover:border-white/20 relative overflow-hidden"
                >
                  <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl ${iconGrad} opacity-0 group-hover:opacity-10 transition-opacity duration-500 rounded-bl-full pointer-events-none`} />
                  
                  <div className="flex flex-col items-center justify-center w-20 flex-shrink-0 text-center relative z-10">
                    <p className="text-lg font-bold text-gray-900 dark:text-white tracking-tight">{startFmt}</p>
                    <div className="w-0.5 h-4 bg-gray-200 dark:bg-gray-700 my-1 rounded-full" />
                    <p className="text-sm font-medium text-gray-500">{endFmt}</p>
                  </div>
                  
                  <div className={`w-1.5 rounded-full bg-gradient-to-b ${iconGrad} flex-shrink-0 shadow-sm`} />
                  
                  <div className="flex-1 min-w-0 py-1 relative z-10">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white leading-tight group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">{item.subject?.name ?? 'Предмет'}</h3>
                      <span className={`flex-shrink-0 text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-xl ${tc.bg} ${tc.color} shadow-sm border border-white/20`}>
                        {tc.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-x-5 gap-y-2 text-sm text-gray-600 dark:text-gray-400 flex-wrap font-medium">
                      <span className="flex items-center gap-1.5 bg-gray-50 dark:bg-dark-200/50 px-3 py-1.5 rounded-lg border border-gray-100 dark:border-white/5">
                        <MapPinIcon className="w-4 h-4 text-gray-400" />
                        {formatRoom(item.room)}
                      </span>
                      {item.teacher && (
                        <span className="flex items-center gap-1.5 bg-gray-50 dark:bg-dark-200/50 px-3 py-1.5 rounded-lg border border-gray-100 dark:border-white/5">
                          <UserIcon className="w-4 h-4 text-gray-400" />
                          {item.teacher.name}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            })
          ) : (
            <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-10">
              <div className="flex flex-col items-center justify-center text-center">
                <CalendarIcon className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
                <p className="text-gray-900 dark:text-gray-400 font-bold">Нет занятий</p>
                <p className="text-sm text-gray-500 mt-1">В этот день занятий не запланировано</p>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Week overview mini */}
      <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 md:p-8 shadow-sm overflow-hidden">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Занятий на неделе</h2>
        <div className="flex overflow-x-auto pb-2 -mx-2 px-2 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-6 gap-2 sm:gap-4 snap-x">
          {[1, 2, 3, 4, 5, 6].map(day => {
            const count = (byDay[day] ?? []).length
            return (
              <button
                key={day}
                onClick={() => setActiveDay(day)}
                className={`text-center p-3 sm:p-4 rounded-2xl min-w-[70px] snap-center flex-shrink-0 transition-all duration-300 border ${activeDay === day ? 'bg-primary-50 dark:bg-primary-500/10 border-primary-300 dark:border-primary-500/30' : 'bg-white/50 dark:bg-dark-200/50 border-transparent hover:border-gray-300 dark:hover:border-white/20'}`}
              >
                <p className={`text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-2 ${day === today ? 'text-primary-600 dark:text-primary-400' : 'text-gray-500'}`}>{days[day]}</p>
                <p className={`text-xl sm:text-2xl font-display font-bold ${count > 0 ? (activeDay === day ? 'text-primary-700 dark:text-primary-300' : 'text-gray-900 dark:text-white') : 'text-gray-300 dark:text-gray-600'}`}>{count}</p>
                {count > 0 && (
                  <div className="flex justify-center gap-1 mt-2">
                    {Array.from({ length: Math.min(count, 4) }).map((_, i) => (
                      <div key={i} className={`w-1.5 h-1.5 rounded-full ${activeDay === day ? 'bg-primary-500' : 'bg-gray-400'}`} />
                    ))}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </motion.div>
  )
}
