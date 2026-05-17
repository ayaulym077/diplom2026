import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import api from '@/services/api'
import {
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  DocumentCheckIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline'

interface ScheduleItem {
  id: number
  group_id: number
  group_name: string
  subject: { id: number; name: string; code: string }
  day_of_week: string
  start_time: string
  end_time: string
  room: string
  lesson_type: string
}

interface StudentRecord {
  student_id: number
  student_name: string
  student_code: string
  avatar_url?: string
  status: string | null
  comment: string | null
  attendance_id: number | null
}

interface LessonData {
  schedule_id: number
  date: string
  subject: string
  room: string
  lesson_type: string
  start_time: string
  end_time: string
  records: StudentRecord[]
}

const STATUS_OPTIONS = [
  { value: 'present', label: 'Присутствует', icon: CheckCircleIcon, color: 'bg-green-500', text: 'text-green-700 dark:text-green-400', bg: 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800/30' },
  { value: 'absent', label: 'Отсутствует', icon: XCircleIcon, color: 'bg-red-500', text: 'text-red-700 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800/30' },
  { value: 'late', label: 'Опоздал', icon: ClockIcon, color: 'bg-yellow-500', text: 'text-yellow-700 dark:text-yellow-400', bg: 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800/30' },
  { value: 'excused', label: 'Уваж. причина', icon: DocumentCheckIcon, color: 'bg-blue-500', text: 'text-blue-700 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800/30' },
]

const DAY_NAMES: Record<string, string> = { monday: 'Пн', tuesday: 'Вт', wednesday: 'Ср', thursday: 'Чт', friday: 'Пт', saturday: 'Сб', sunday: 'Вс' }
const LESSON_TYPE_LABEL: Record<string, string> = { lecture: 'Лекция', lab: 'Лаб.', seminar: 'Семинар', practice: 'Практика' }

export default function TeacherAttendancePage() {
  const [schedule, setSchedule] = useState<ScheduleItem[]>([])
  const [selectedSchedule, setSelectedSchedule] = useState<number | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [lessonData, setLessonData] = useState<LessonData | null>(null)
  const [localStatuses, setLocalStatuses] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    api.get<ScheduleItem[]>('/teacher/schedule')
      .then(data => {
        const items = Array.isArray(data) ? data : []
        setSchedule(items)
        if (items.length > 0) setSelectedSchedule(items[0].id)
      })
      .catch(() => setSchedule([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!selectedSchedule || !selectedDate) return
    setLessonData(null)
    api.get<LessonData>(`/attendance/lesson/${selectedSchedule}/${selectedDate}`)
      .then(data => {
        setLessonData(data)
        // Pre-fill statuses from existing records
        const preloaded: Record<number, string> = {}
        data.records.forEach(r => {
          if (r.status) preloaded[r.student_id] = r.status
        })
        setLocalStatuses(preloaded)
      })
      .catch(() => setLessonData(null))
  }, [selectedSchedule, selectedDate])

  const setAllPresent = () => {
    if (!lessonData) return
    const all: Record<number, string> = {}
    lessonData.records.forEach(r => { all[r.student_id] = 'present' })
    setLocalStatuses(all)
  }

  const handleSave = async () => {
    if (!lessonData || !selectedDate) return
    setSaving(true)
    try {
      const records = lessonData.records.map(r => ({
        student_id: r.student_id,
        schedule_id: selectedSchedule,
        date: selectedDate,
        status: localStatuses[r.student_id] ?? 'absent',
        comment: null,
      }))
      await api.post('/attendance/mark', {
        schedule_id: selectedSchedule,
        date: selectedDate,
        records,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } finally {
      setSaving(false)
    }
  }

  // Navigate dates
  const changeDate = (delta: number) => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + delta)
    setSelectedDate(d.toISOString().split('T')[0])
  }

  const presentCount = Object.values(localStatuses).filter(s => s === 'present').length
  const absentCount = Object.values(localStatuses).filter(s => s === 'absent').length
  const lateCount = Object.values(localStatuses).filter(s => s === 'late').length
  const total = lessonData?.records.length ?? 0

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">Отметить посещаемость</h1>
        <p className="text-black dark:text-gray-400 mt-1">Журнал посещаемости по занятиям</p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Schedule selector */}
        <Card padding="sm">
          <p className="text-xs text-black mb-2 font-medium uppercase tracking-wide">Занятие</p>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {schedule.length === 0 && (
              <p className="text-black text-sm py-2">Нет занятий в расписании</p>
            )}
            {schedule.map(s => (
              <button
                key={s.id}
                onClick={() => setSelectedSchedule(s.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                  selectedSchedule === s.id
                    ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 font-medium border border-primary-200 dark:border-primary-800/30'
                    : 'hover:bg-white dark:hover:bg-dark-200 text-black dark:text-gray-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>{s.subject?.name ?? 'Предмет'}</span>
                  <span className="text-xs text-gray-400">{DAY_NAMES[s.day_of_week]} {s.start_time}</span>
                </div>
                <div className="text-xs text-black mt-0.5">
                  {s.group_name} • {LESSON_TYPE_LABEL[s.lesson_type] ?? s.lesson_type} • {s.room}
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* Date picker */}
        <Card padding="sm">
          <p className="text-xs text-black mb-2 font-medium uppercase tracking-wide">Дата занятия</p>
          <div className="flex items-center gap-3">
            <button onClick={() => changeDate(-1)} className="p-2 rounded-lg hover:bg-white dark:hover:bg-dark-200">
              <ChevronLeftIcon className="w-5 h-5 text-gray-500" />
            </button>
            <div className="flex-1">
              <input
                type="date"
                value={selectedDate}
                max={new Date().toISOString().split('T')[0]}
                onChange={e => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-black dark:border-gray-700 bg-white dark:bg-dark-200 text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-300"
              />
            </div>
            <button onClick={() => changeDate(1)} disabled={selectedDate >= new Date().toISOString().split('T')[0]}
              className="p-2 rounded-lg hover:bg-white dark:hover:bg-dark-200 disabled:opacity-30">
              <ChevronRightIcon className="w-5 h-5 text-gray-500" />
            </button>
          </div>
          {lessonData && (
            <div className="flex items-center gap-4 mt-3 text-sm">
              <span className="flex items-center gap-1 text-green-600"><CheckCircleIcon className="w-4 h-4" />{presentCount}</span>
              <span className="flex items-center gap-1 text-red-500"><XCircleIcon className="w-4 h-4" />{absentCount}</span>
              <span className="flex items-center gap-1 text-yellow-500"><ClockIcon className="w-4 h-4" />{lateCount}</span>
              <span className="text-gray-400">/ {total}</span>
            </div>
          )}
        </Card>
      </div>

      {/* Student list */}
      {lessonData ? (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-black dark:text-white">{lessonData.subject}</h3>
              <p className="text-sm text-gray-500">{lessonData.room} • {lessonData.start_time} — {lessonData.end_time}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={setAllPresent}
                className="px-3 py-1.5 text-sm rounded-lg border border-green-300 text-green-700 dark:border-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors">
                Все присутствуют
              </button>
              <button onClick={handleSave} disabled={saving || Object.keys(localStatuses).length === 0}
                className="flex items-center gap-2 px-4 py-1.5 bg-primary-500 text-white text-sm rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors font-medium">
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : saved ? (
                  <CheckCircleIcon className="w-4 h-4" />
                ) : (
                  <DocumentCheckIcon className="w-4 h-4" />
                )}
                {saved ? 'Сохранено!' : 'Сохранить'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {lessonData.records.map((rec, i) => {
              const currentStatus = localStatuses[rec.student_id] ?? null
              return (
                <motion.div
                  key={rec.student_id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="flex items-center gap-4 p-3 rounded-xl bg-white dark:bg-dark-200/50"
                >
                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                    {rec.student_name.split(' ').slice(0, 2).map(n => n[0]).join('')}
                  </div>
                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">
                      <Link to={`/teacher/students/${rec.student_id}`} className="text-black dark:text-white hover:text-primary-500 dark:hover:text-primary-400 transition-colors">
                        {rec.student_name}
                      </Link>
                    </p>
                    <p className="text-xs text-black font-mono">{rec.student_code}</p>
                  </div>
                  {/* Status buttons */}
                  <div className="flex gap-1">
                    {STATUS_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => setLocalStatuses(prev => ({ ...prev, [rec.student_id]: opt.value }))}
                        title={opt.label}
                        className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all border ${
                          currentStatus === opt.value
                            ? `${opt.bg} border-2`
                            : 'bg-white dark:bg-dark-100 border-black dark:border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        <opt.icon className={`w-5 h-5 ${currentStatus === opt.value ? opt.text : 'text-gray-400'}`} />
                      </button>
                    ))}
                  </div>
                </motion.div>
              )
            })}
          </div>
        </Card>
      ) : selectedSchedule ? (
        <Card>
          <div className="flex flex-col items-center py-12 gap-3">
            <CalendarIcon className="w-12 h-12 text-gray-300" />
            <p className="text-gray-500">Загрузка данных о занятии...</p>
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500" />
          </div>
        </Card>
      ) : (
        <Card>
          <div className="flex flex-col items-center py-12 gap-3">
            <CalendarIcon className="w-12 h-12 text-gray-300" />
            <p className="text-gray-500">Выберите занятие и дату</p>
          </div>
        </Card>
      )}
    </motion.div>
  )
}
