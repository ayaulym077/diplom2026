"""Fix GradesPage, AttendancePage, Social ChatPage"""
import pathlib

BASE = pathlib.Path(r'c:/Users/shadow/Desktop/MKTU/python/ayadiplom/frontend/src')

# ─────────────────────────────────────────────────────────
# 1. GRADES PAGE – fix encoding + subject detail view
# ─────────────────────────────────────────────────────────
grades = """\
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardHeader } from '@/components/ui'
import {
  ChartBarIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  TrophyIcon,
  AcademicCapIcon,
  ChevronDownIcon,
  CalendarIcon,
  ClipboardDocumentListIcon,
} from '@heroicons/react/24/outline'

const mockGrades = [
  {
    id: 1, subject: 'Программирование', grades: [95, 88, 92, 90], average: 91.25,
    trend: 'up', credits: 5, color: 'from-blue-500 to-cyan-500',
    schedule: [
      { day: 'Понедельник', time: '09:00–10:30', room: '312', type: 'Лекция' },
      { day: 'Среда', time: '11:00–12:30', room: '203', type: 'Лекция' },
      { day: 'Пятница', time: '13:20–15:40', room: 'Лаб. 105', type: 'Лаборатория' },
    ],
    scores: [
      { name: 'КР1', score: 88, max: 100, week: 'Неделя 4' },
      { name: 'Рубеж 1', score: 90, max: 100, week: 'Неделя 8' },
      { name: 'КР2', score: 92, max: 100, week: 'Неделя 12' },
      { name: 'Рубеж 2', score: 95, max: 100, week: 'Неделя 15' },
      { name: 'Экзамен', score: null, max: 100, week: 'Сессия' },
    ],
  },
  {
    id: 2, subject: 'Математический анализ', grades: [75, 72, 68, 70], average: 71.25,
    trend: 'down', credits: 4, color: 'from-red-500 to-pink-500',
    schedule: [
      { day: 'Вторник', time: '09:00–10:30', room: '415', type: 'Лекция' },
      { day: 'Четверг', time: '11:00–12:30', room: '415', type: 'Лекция' },
      { day: 'Пятница', time: '09:00–10:30', room: '301', type: 'Семинар' },
    ],
    scores: [
      { name: 'КР1', score: 75, max: 100, week: 'Неделя 4' },
      { name: 'Рубеж 1', score: 72, max: 100, week: 'Неделя 8' },
      { name: 'КР2', score: 68, max: 100, week: 'Неделя 12' },
      { name: 'Рубеж 2', score: 70, max: 100, week: 'Неделя 15' },
      { name: 'Экзамен', score: null, max: 100, week: 'Сессия' },
    ],
  },
  {
    id: 3, subject: 'Базы данных', grades: [88, 90, 92, 95], average: 91.25,
    trend: 'up', credits: 4, color: 'from-green-500 to-emerald-500',
    schedule: [
      { day: 'Понедельник', time: '11:00–12:30', room: 'Лаб. 201', type: 'Лаборатория' },
      { day: 'Среда', time: '13:20–14:50', room: '310', type: 'Лекция' },
    ],
    scores: [
      { name: 'КР1', score: 88, max: 100, week: 'Неделя 4' },
      { name: 'Рубеж 1', score: 90, max: 100, week: 'Неделя 8' },
      { name: 'КР2', score: 92, max: 100, week: 'Неделя 12' },
      { name: 'Рубеж 2', score: 95, max: 100, week: 'Неделя 15' },
      { name: 'Экзамен', score: null, max: 100, week: 'Сессия' },
    ],
  },
  {
    id: 4, subject: 'Английский язык', grades: [85, 87, 88, 90], average: 87.5,
    trend: 'up', credits: 3, color: 'from-purple-500 to-pink-500',
    schedule: [
      { day: 'Вторник', time: '11:00–12:30', room: '108', type: 'Практика' },
      { day: 'Четверг', time: '09:00–10:30', room: '108', type: 'Практика' },
    ],
    scores: [
      { name: 'КР1', score: 85, max: 100, week: 'Неделя 4' },
      { name: 'Рубеж 1', score: 87, max: 100, week: 'Неделя 8' },
      { name: 'КР2', score: 88, max: 100, week: 'Неделя 12' },
      { name: 'Рубеж 2', score: 90, max: 100, week: 'Неделя 15' },
      { name: 'Экзамен', score: null, max: 100, week: 'Сессия' },
    ],
  },
  {
    id: 5, subject: 'Физика', grades: [78, 80, 82, 80], average: 80,
    trend: 'stable', credits: 3, color: 'from-orange-500 to-yellow-500',
    schedule: [
      { day: 'Среда', time: '09:00–10:30', room: '501', type: 'Лекция' },
      { day: 'Пятница', time: '11:00–12:30', room: 'Лаб. 502', type: 'Лаборатория' },
    ],
    scores: [
      { name: 'КР1', score: 78, max: 100, week: 'Неделя 4' },
      { name: 'Рубеж 1', score: 80, max: 100, week: 'Неделя 8' },
      { name: 'КР2', score: 82, max: 100, week: 'Неделя 12' },
      { name: 'Рубеж 2', score: 80, max: 100, week: 'Неделя 15' },
      { name: 'Экзамен', score: null, max: 100, week: 'Сессия' },
    ],
  },
]

type Grade = typeof mockGrades[0]

const getLetterGrade = (score: number) => {
  if (score >= 95) return { letter: 'A+', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-400' }
  if (score >= 90) return { letter: 'A', color: 'text-green-600 bg-green-50 dark:bg-green-900/30 dark:text-green-400' }
  if (score >= 85) return { letter: 'B+', color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-400' }
  if (score >= 80) return { letter: 'B', color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-300' }
  if (score >= 75) return { letter: 'C+', color: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-900/30 dark:text-yellow-400' }
  if (score >= 70) return { letter: 'C', color: 'text-yellow-500 bg-yellow-50 dark:bg-yellow-900/20 dark:text-yellow-300' }
  if (score >= 60) return { letter: 'D', color: 'text-orange-500 bg-orange-50 dark:bg-orange-900/20 dark:text-orange-400' }
  return { letter: 'F', color: 'text-red-500 bg-red-50 dark:bg-red-900/20 dark:text-red-400' }
}

const getBarColor = (score: number) => {
  if (score >= 90) return 'bg-green-500'
  if (score >= 75) return 'bg-blue-500'
  if (score >= 60) return 'bg-yellow-500'
  return 'bg-red-500'
}

const typeColor: Record<string, string> = {
  'Лекция': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  'Семинар': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  'Лаборатория': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  'Практика': 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
}

export default function GradesPage() {
  const [selectedSubject, setSelectedSubject] = useState<Grade | null>(null)

  const overallAvg = mockGrades.reduce((s, g) => s + g.average, 0) / mockGrades.length
  const best = mockGrades.reduce((a, b) => (a.average > b.average ? a : b))
  const worst = mockGrades.reduce((a, b) => (a.average < b.average ? a : b))
  const bestGrade = getLetterGrade(best.average)
  const worstGrade = getLetterGrade(worst.average)

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900 dark:text-white">Оценки</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Академическая успеваемость за семестр · Нажмите на предмет для подробностей</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card padding="md">
          <div className="text-center">
            <p className="text-3xl font-bold text-gray-900 dark:text-white">{overallAvg.toFixed(1)}</p>
            <p className="text-xs text-gray-500 mt-1">Средний балл</p>
          </div>
        </Card>
        <Card padding="md">
          <div className="text-center">
            <p className={`text-3xl font-bold ${bestGrade.color.split(' ')[0]}`}>{bestGrade.letter}</p>
            <p className="text-xs text-gray-500 mt-1 truncate">{best.subject}</p>
          </div>
        </Card>
        <Card padding="md">
          <div className="text-center">
            <p className={`text-3xl font-bold ${worstGrade.color.split(' ')[0]}`}>{worstGrade.letter}</p>
            <p className="text-xs text-gray-500 mt-1 truncate">{worst.subject}</p>
          </div>
        </Card>
        <Card padding="md">
          <div className="text-center">
            <p className="text-3xl font-bold text-gray-900 dark:text-white">{mockGrades.length}</p>
            <p className="text-xs text-gray-500 mt-1">Предметов</p>
          </div>
        </Card>
      </div>

      {/* Subject cards */}
      <div className="space-y-3">
        {mockGrades.map((grade, index) => {
          const lg = getLetterGrade(grade.average)
          const isOpen = selectedSubject?.id === grade.id
          return (
            <motion.div
              key={grade.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              {/* Subject row */}
              <Card
                padding="md"
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setSelectedSubject(isOpen ? null : grade)}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${grade.color} flex items-center justify-center flex-shrink-0 shadow-sm`}>
                    <AcademicCapIcon className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-gray-900 dark:text-white text-sm">{grade.subject}</span>
                      <span className="text-xs text-gray-400">{grade.credits} кредита</span>
                      {grade.trend === 'up' && <ArrowTrendingUpIcon className="w-4 h-4 text-green-500" />}
                      {grade.trend === 'down' && <ArrowTrendingDownIcon className="w-4 h-4 text-red-500" />}
                    </div>
                    <div className="w-full h-2 bg-gray-100 dark:bg-dark-200 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${grade.average}%` }}
                        transition={{ duration: 0.5 }}
                        className={`h-full rounded-full ${getBarColor(grade.average)}`}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">{grade.average.toFixed(1)}</span>
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${lg.color}`}>{lg.letter}</span>
                    <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                      <ChevronDownIcon className="w-4 h-4 text-gray-400" />
                    </motion.div>
                  </div>
                </div>
              </Card>

              {/* Expanded detail */}
              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2 pl-4 border-l-2 border-primary-200 dark:border-primary-800/40">
                      {/* Weekly schedule */}
                      <Card padding="md" variant="gradient">
                        <div className="flex items-center gap-2 mb-3">
                          <CalendarIcon className="w-4 h-4 text-primary-500" />
                          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Расписание по предмету</h3>
                        </div>
                        <div className="space-y-2">
                          {grade.schedule.map((slot, i) => (
                            <div key={i} className="flex items-center justify-between bg-white/60 dark:bg-dark-100/60 rounded-lg px-3 py-2">
                              <div>
                                <p className="text-xs font-semibold text-gray-900 dark:text-white">{slot.day}</p>
                                <p className="text-xs text-gray-500">{slot.time} · {slot.room}</p>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${typeColor[slot.type] || 'bg-gray-100 text-gray-600'}`}>
                                {slot.type}
                              </span>
                            </div>
                          ))}
                        </div>
                      </Card>

                      {/* Scores breakdown */}
                      <Card padding="md">
                        <div className="flex items-center gap-2 mb-3">
                          <ClipboardDocumentListIcon className="w-4 h-4 text-primary-500" />
                          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Баллы за семестр</h3>
                        </div>
                        <div className="space-y-2">
                          {grade.scores.map((score, i) => (
                            <div key={i} className="flex items-center gap-3">
                              <div className="w-16 flex-shrink-0">
                                <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">{score.name}</p>
                                <p className="text-xs text-gray-400">{score.week}</p>
                              </div>
                              <div className="flex-1 h-1.5 bg-gray-100 dark:bg-dark-200 rounded-full overflow-hidden">
                                {score.score !== null ? (
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${score.score}%` }}
                                    transition={{ duration: 0.4, delay: i * 0.05 }}
                                    className={`h-full rounded-full ${getBarColor(score.score)}`}
                                  />
                                ) : (
                                  <div className="h-full bg-gray-200 dark:bg-gray-700 rounded-full w-0" />
                                )}
                              </div>
                              <span className={`text-xs font-bold w-10 text-right flex-shrink-0 ${score.score !== null ? getLetterGrade(score.score).color.split(' ')[0] : 'text-gray-400'}`}>
                                {score.score !== null ? score.score : '—'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </Card>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </div>
    </motion.div>
  )
}
"""

# ─────────────────────────────────────────────────────────
# 2. ATTENDANCE PAGE – compact table view
# ─────────────────────────────────────────────────────────
attendance = """\
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import {
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  CalendarIcon,
  ChartBarIcon,
  FunnelIcon,
} from '@heroicons/react/24/outline'

const mockAttendance = [
  { date: '2026-01-06', day: 'Пн', subject: 'Программирование', status: 'present' },
  { date: '2026-01-06', day: 'Пн', subject: 'Математика', status: 'present' },
  { date: '2026-01-07', day: 'Вт', subject: 'Английский', status: 'present' },
  { date: '2026-01-07', day: 'Вт', subject: 'Физика', status: 'absent' },
  { date: '2026-01-08', day: 'Ср', subject: 'Базы данных', status: 'late' },
  { date: '2026-01-08', day: 'Ср', subject: 'Программирование', status: 'present' },
  { date: '2026-01-09', day: 'Чт', subject: 'Математика', status: 'present' },
  { date: '2026-01-09', day: 'Чт', subject: 'Английский', status: 'present' },
  { date: '2026-01-13', day: 'Пн', subject: 'Физика', status: 'present' },
  { date: '2026-01-13', day: 'Пн', subject: 'Программирование', status: 'late' },
  { date: '2026-01-14', day: 'Вт', subject: 'Базы данных', status: 'present' },
  { date: '2026-01-14', day: 'Вт', subject: 'Математика', status: 'absent' },
  { date: '2026-01-15', day: 'Ср', subject: 'Английский', status: 'present' },
  { date: '2026-01-15', day: 'Ср', subject: 'Программирование', status: 'present' },
  { date: '2026-01-16', day: 'Чт', subject: 'Физика', status: 'present' },
  { date: '2026-01-16', day: 'Чт', subject: 'Базы данных', status: 'present' },
  { date: '2026-01-20', day: 'Пн', subject: 'Математика', status: 'present' },
  { date: '2026-01-20', day: 'Пн', subject: 'Английский', status: 'absent' },
  { date: '2026-01-21', day: 'Вт', subject: 'Физика', status: 'present' },
  { date: '2026-01-21', day: 'Вт', subject: 'Программирование', status: 'present' },
]

const subjects = ['Все предметы', ...new Set(mockAttendance.map((a) => a.subject))]

const statusConfig = {
  present: { label: 'Присутствовал', icon: CheckCircleIcon, row: 'bg-green-50/40 dark:bg-green-900/5', badge: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  absent: { label: 'Отсутствовал', icon: XCircleIcon, row: 'bg-red-50/40 dark:bg-red-900/5', badge: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  late: { label: 'Опоздал', icon: ClockIcon, row: 'bg-yellow-50/40 dark:bg-yellow-900/5', badge: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
}

export default function AttendancePage() {
  const [filterSubject, setFilterSubject] = useState('Все предметы')
  const [filterStatus, setFilterStatus] = useState('all')

  const filtered = mockAttendance.filter((a) => {
    const subjectOk = filterSubject === 'Все предметы' || a.subject === filterSubject
    const statusOk = filterStatus === 'all' || a.status === filterStatus
    return subjectOk && statusOk
  })

  const total = mockAttendance.length
  const present = mockAttendance.filter((a) => a.status === 'present').length
  const absent = mockAttendance.filter((a) => a.status === 'absent').length
  const late = mockAttendance.filter((a) => a.status === 'late').length
  const rate = Math.round((present / total) * 100)

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900 dark:text-white">Посещаемость</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Журнал посещаемости за текущий семестр</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card padding="sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center">
              <ChartBarIcon className="w-4.5 h-4.5 text-primary-500" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900 dark:text-white">{rate}%</p>
              <p className="text-xs text-gray-500">Посещаемость</p>
            </div>
          </div>
        </Card>
        <Card padding="sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <CheckCircleIcon className="w-4.5 h-4.5 text-green-500" />
            </div>
            <div>
              <p className="text-xl font-bold text-green-600 dark:text-green-400">{present}</p>
              <p className="text-xs text-gray-500">Присутствовал</p>
            </div>
          </div>
        </Card>
        <Card padding="sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <XCircleIcon className="w-4.5 h-4.5 text-red-500" />
            </div>
            <div>
              <p className="text-xl font-bold text-red-600 dark:text-red-400">{absent}</p>
              <p className="text-xs text-gray-500">Пропустил</p>
            </div>
          </div>
        </Card>
        <Card padding="sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
              <ClockIcon className="w-4.5 h-4.5 text-yellow-500" />
            </div>
            <div>
              <p className="text-xl font-bold text-yellow-600 dark:text-yellow-400">{late}</p>
              <p className="text-xs text-gray-500">Опоздал</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Progress bar */}
      <Card padding="sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Общий прогресс посещаемости</span>
          <span className={`text-xs font-bold ${rate >= 80 ? 'text-green-500' : rate >= 60 ? 'text-yellow-500' : 'text-red-500'}`}>{rate}%</span>
        </div>
        <div className="h-2 bg-gray-100 dark:bg-dark-200 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${rate}%` }}
            transition={{ duration: 0.8 }}
            className={`h-full rounded-full ${rate >= 80 ? 'bg-green-500' : rate >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
          />
        </div>
        {rate < 80 && (
          <p className="text-xs text-red-500 mt-1.5">⚠️ Посещаемость ниже нормы. Минимальный порог: 80%</p>
        )}
      </Card>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <FunnelIcon className="w-4 h-4 text-gray-400 flex-shrink-0" />
        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="text-sm bg-gray-100 dark:bg-dark-200 border-0 rounded-lg px-3 py-1.5 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          {subjects.map((s) => <option key={s}>{s}</option>)}
        </select>
        {(['all', 'present', 'absent', 'late'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              filterStatus === s
                ? 'bg-primary-500 text-white'
                : 'bg-gray-100 dark:bg-dark-200 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-100'
            }`}
          >
            {s === 'all' ? 'Все' : s === 'present' ? '✅ Присутствовал' : s === 'absent' ? '❌ Пропустил' : '⏰ Опоздал'}
          </button>
        ))}
        <span className="text-xs text-gray-400 ml-auto">{filtered.length} записей</span>
      </div>

      {/* Compact table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-dark-200 border-b border-gray-200 dark:border-gray-800">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-28">Дата</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Предмет</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-40">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filtered.map((record, index) => {
                const cfg = statusConfig[record.status as keyof typeof statusConfig]
                const StatusIcon = cfg.icon
                return (
                  <motion.tr
                    key={`${record.date}-${record.subject}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.02 }}
                    className={`${cfg.row} hover:bg-gray-50 dark:hover:bg-dark-200/50 transition-colors`}
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-dark-200 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-gray-600 dark:text-gray-400">{record.day}</span>
                        </span>
                        <span className="text-xs text-gray-500">{record.date.slice(5).replace('-', '.')}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-gray-900 dark:text-white">{record.subject}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium ${cfg.badge}`}>
                        <StatusIcon className="w-3.5 h-3.5" />
                        {cfg.label}
                      </span>
                    </td>
                  </motion.tr>
                )
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="text-center py-10 text-gray-400 text-sm">Записей не найдено</div>
          )}
        </div>
      </Card>
    </motion.div>
  )
}
"""

# ─────────────────────────────────────────────────────────
# 3. SOCIAL CHAT PAGE – search, create new chat
# ─────────────────────────────────────────────────────────
social_chat = """\
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card } from '@/components/ui'
import { useAuthStore } from '@/store/authStore'
import {
  PaperAirplaneIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  XMarkIcon,
  UserGroupIcon,
  UserIcon,
  ChatBubbleLeftRightIcon,
  EllipsisHorizontalIcon,
} from '@heroicons/react/24/outline'

const mockChats = [
  { id: 1, name: 'Группа ИС-22-1', type: 'group', lastMessage: 'Задание сдаём до пятницы', time: '10:30', unread: 3, avatar: '👥' },
  { id: 2, name: 'Иванов Иван', type: 'private', lastMessage: 'Спасибо за помощь!', time: 'Вчера', unread: 0, avatar: 'ИИ' },
  { id: 3, name: 'Петров Пётр', type: 'private', lastMessage: 'Когда лабораторная?', time: 'Пн', unread: 1, avatar: 'ПП' },
  { id: 4, name: 'Студсовет', type: 'group', lastMessage: 'Собрание в среду в 16:00', time: 'Пт', unread: 5, avatar: '🏛️' },
  { id: 5, name: 'Сидорова Анна', type: 'private', lastMessage: 'Ты сдал проект?', time: 'Пт', unread: 0, avatar: 'СА' },
  { id: 6, name: 'Программирование ИС-22', type: 'group', lastMessage: 'Код завтра разберём', time: 'Чт', unread: 2, avatar: '💻' },
]

const mockMessages: Record<number, { id: number; sender: string; content: string; time: string; isMe: boolean }[]> = {
  1: [
    { id: 1, sender: 'Айгерим', content: 'Привет всем! Задание сдаём до пятницы', time: '10:20', isMe: false },
    { id: 2, sender: 'Ты', content: 'Окей, понял', time: '10:25', isMe: true },
    { id: 3, sender: 'Данияр', content: 'Задание сдаём до пятницы', time: '10:30', isMe: false },
  ],
  2: [
    { id: 1, sender: 'Иванов Иван', content: 'Привет! Как дела с проектом?', time: '09:15', isMe: false },
    { id: 2, sender: 'Ты', content: 'Привет! Почти закончил, осталось сделать фронтенд', time: '09:18', isMe: true },
    { id: 3, sender: 'Иванов Иван', content: 'Спасибо за помощь!', time: 'Вчера', isMe: false },
  ],
  3: [
    { id: 1, sender: 'Петров Пётр', content: 'Когда лабораторная?', time: 'Пн', isMe: false },
  ],
  4: [
    { id: 1, sender: 'Председатель', content: 'Собрание в среду в 16:00 в актовом зале', time: 'Пт', isMe: false },
  ],
  5: [],
  6: [
    { id: 1, sender: 'Преподаватель', content: 'Код завтра разберём на паре', time: 'Чт', isMe: false },
  ],
}

const searchUsers = [
  { id: 10, name: 'Жанна Сейткали', group: 'ИС-22-1', type: 'student' },
  { id: 11, name: 'Марат Абдулов', group: 'ИС-22-2', type: 'student' },
  { id: 12, name: 'Айдана Нурова', group: 'ИС-21-1', type: 'student' },
  { id: 13, name: 'Группа ИС-21-1', group: '28 участников', type: 'group' },
  { id: 14, name: 'Группа ИС-22-2', group: '31 участник', type: 'group' },
]

export default function ChatPage() {
  const { user } = useAuthStore()
  const [chats, setChats] = useState(mockChats)
  const [activeChat, setActiveChat] = useState(mockChats[0])
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [showNewChat, setShowNewChat] = useState(false)
  const [newChatSearch, setNewChatSearch] = useState('')
  const [messages, setMessages] = useState(mockMessages)

  const filteredChats = search.trim()
    ? chats.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : chats

  const filteredSearchUsers = newChatSearch.trim()
    ? searchUsers.filter((u) => u.name.toLowerCase().includes(newChatSearch.toLowerCase()) || u.group.toLowerCase().includes(newChatSearch.toLowerCase()))
    : searchUsers

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) return
    const newMsg = { id: Date.now(), sender: 'Ты', content: message, time: new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }), isMe: true }
    setMessages((prev) => ({ ...prev, [activeChat.id]: [...(prev[activeChat.id] || []), newMsg] }))
    setMessage('')
  }

  const handleNewChat = (target: typeof searchUsers[0]) => {
    const newChat = {
      id: target.id,
      name: target.name,
      type: target.type as 'group' | 'private',
      lastMessage: '',
      time: 'Сейчас',
      unread: 0,
      avatar: target.type === 'group' ? '👥' : target.name.split(' ').map((n) => n[0]).join('').slice(0, 2),
    }
    setChats((prev) => [newChat, ...prev.filter((c) => c.id !== newChat.id)])
    setActiveChat(newChat)
    setMessages((prev) => ({ ...prev, [newChat.id]: [] }))
    setShowNewChat(false)
    setNewChatSearch('')
  }

  const currentMessages = messages[activeChat.id] || []

  return (
    <div className="flex h-[calc(100vh-5rem)] gap-3 -mt-2">
      {/* Chat list sidebar */}
      <div className="w-72 flex-shrink-0 flex flex-col bg-white dark:bg-dark-100 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {/* Search + New chat */}
        <div className="p-3 border-b border-gray-200 dark:border-gray-800 space-y-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск по имени или группе..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 dark:bg-dark-200 border-0 rounded-xl text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <button
              onClick={() => setShowNewChat(true)}
              className="p-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl transition-colors flex-shrink-0"
              title="Новый чат"
            >
              <PlusIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chat list */}
        <div className="flex-1 overflow-y-auto">
          {filteredChats.length === 0 ? (
            <div className="text-center py-10 text-gray-400 text-sm">Ничего не найдено</div>
          ) : (
            filteredChats.map((chat) => (
              <button
                key={chat.id}
                onClick={() => setActiveChat(chat)}
                className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-dark-200/50 transition-colors border-b border-gray-100 dark:border-gray-800/50 ${
                  activeChat.id === chat.id ? 'bg-primary-50 dark:bg-primary-900/10' : ''
                }`}
              >
                <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold ${
                  chat.type === 'group'
                    ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-600 dark:text-primary-400'
                    : 'bg-accent-100 dark:bg-accent-900/40 text-accent-600 dark:text-accent-400'
                }`}>
                  {chat.avatar}
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{chat.name}</span>
                    <span className="text-xs text-gray-400 ml-2 flex-shrink-0">{chat.time}</span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">{chat.lastMessage || 'Нет сообщений'}</p>
                </div>
                {chat.unread > 0 && (
                  <span className="w-5 h-5 flex-shrink-0 bg-primary-500 text-white text-xs rounded-full flex items-center justify-center font-medium">
                    {chat.unread}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main chat window */}
      <div className="flex-1 flex flex-col bg-white dark:bg-dark-100 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden min-w-0">
        {/* Chat header */}
        <div className="px-5 py-3.5 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
              activeChat.type === 'group'
                ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-600'
                : 'bg-accent-100 dark:bg-accent-900/40 text-accent-600'
            }`}>
              {activeChat.avatar}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{activeChat.name}</h2>
              <p className="text-xs text-gray-500">{activeChat.type === 'group' ? 'Групповой чат' : 'Личное сообщение'}</p>
            </div>
          </div>
          <button className="p-2 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-lg transition-colors">
            <EllipsisHorizontalIcon className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {currentMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <ChatBubbleLeftRightIcon className="w-12 h-12 mb-3 opacity-30" />
              <p className="text-sm">Начните общение!</p>
            </div>
          ) : (
            currentMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-2 ${msg.isMe ? 'justify-end' : 'justify-start'}`}
              >
                {!msg.isMe && (
                  <div className="w-7 h-7 rounded-full bg-gray-200 dark:bg-dark-200 flex items-center justify-center flex-shrink-0 mt-auto text-xs font-medium text-gray-600">
                    {msg.sender[0]}
                  </div>
                )}
                <div className={`max-w-[65%] ${msg.isMe ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                  {!msg.isMe && <span className="text-xs text-gray-500 px-1">{msg.sender}</span>}
                  <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    msg.isMe
                      ? 'bg-primary-500 text-white rounded-tr-sm'
                      : 'bg-gray-100 dark:bg-dark-200 text-gray-900 dark:text-white rounded-tl-sm'
                  }`}>
                    {msg.content}
                  </div>
                  <span className="text-xs text-gray-400 px-1">{msg.time}</span>
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Input */}
        <div className="px-4 pb-4 flex-shrink-0">
          <form onSubmit={handleSend} className="flex gap-2 items-center bg-gray-50 dark:bg-dark-200 border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Написать сообщение..."
              className="flex-1 bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!message.trim()}
              className="w-8 h-8 flex items-center justify-center rounded-xl bg-primary-500 hover:bg-primary-600 disabled:opacity-40 text-white transition-all flex-shrink-0"
            >
              <PaperAirplaneIcon className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* New chat modal */}
      <AnimatePresence>
        {showNewChat && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
            onClick={() => setShowNewChat(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-dark-100 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 dark:text-white">Новый чат</h3>
                <button onClick={() => setShowNewChat(false)} className="p-1.5 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-lg transition-colors">
                  <XMarkIcon className="w-5 h-5 text-gray-500" />
                </button>
              </div>
              <div className="p-4 space-y-3">
                <div className="relative">
                  <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={newChatSearch}
                    onChange={(e) => setNewChatSearch(e.target.value)}
                    placeholder="Поиск по имени, фамилии или группе..."
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-gray-50 dark:bg-dark-200 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    autoFocus
                  />
                </div>
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {filteredSearchUsers.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => handleNewChat(u)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-dark-200 rounded-xl transition-colors text-left"
                    >
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                        u.type === 'group'
                          ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-600'
                          : 'bg-accent-100 dark:bg-accent-900/40 text-accent-600'
                      }`}>
                        {u.type === 'group' ? <UserGroupIcon className="w-4 h-4" /> : u.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{u.name}</p>
                        <p className="text-xs text-gray-500">{u.group}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
"""

# Write files
files = {
    BASE / 'pages/education/GradesPage.tsx': grades,
    BASE / 'pages/education/AttendancePage.tsx': attendance,
    BASE / 'pages/social/ChatPage.tsx': social_chat,
}

for path, content in files.items():
    path.write_text(content, encoding='utf-8')
    print(f"✅ {path.name}: {path.stat().st_size} bytes")

# Quick verifications
print("\nVerification:")
checks = {
    'GradesPage.tsx': ['Программирование', 'Расписание по предмету', 'КР1', 'Рубеж'],
    'AttendancePage.tsx': ['Присутствовал', 'Опоздал', 'Посещаемость', 'Пн'],
    'ChatPage.tsx': ['Новый чат', 'Поиск', 'Создать', 'Группа ИС-22-1'],
}
for filename, words in checks.items():
    for path, content_str in files.items():
        if path.name == filename:
            for word in words:
                status = 'OK' if word in content_str else 'MISSING'
                print(f"  {status}: {filename} - '{word}'")
