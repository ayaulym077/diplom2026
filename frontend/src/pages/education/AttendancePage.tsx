import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import { useAuthStore } from '@/store/authStore'
import api from '@/services/api'
import {
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  ChartBarIcon,
  FunnelIcon,
  DocumentCheckIcon,
} from '@heroicons/react/24/outline'

const ADMIN_ROLES = ['admin', 'super_admin', 'it_specialist']
const TEACHER_ROLES = ['teacher', 'curator', 'dean', 'department_head']

interface AttendanceRecord {
  id: number
  date: string
  day?: string
  subject: string        // backend field name is "subject"
  subject_name?: string  // fallback
  student_name?: string
  student_id?: number
  status: string
  comment?: string | null
  start_time?: string | null
}

interface GroupOption { id: number; name: string }

const statusConfig: Record<string, { label: string; icon: typeof CheckCircleIcon; row: string; badge: string }> = {
  present: { label: 'Присутствовал', icon: CheckCircleIcon, row: 'bg-green-50/40 dark:bg-green-900/5', badge: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  absent: { label: 'Отсутствовал', icon: XCircleIcon, row: 'bg-red-50/40 dark:bg-red-900/5', badge: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  late: { label: 'Опоздал', icon: ClockIcon, row: 'bg-yellow-50/40 dark:bg-yellow-900/5', badge: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
  excused: { label: 'Уваж. причина', icon: DocumentCheckIcon, row: 'bg-blue-50/40 dark:bg-blue-900/5', badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
}

const DAY_NAMES: Record<string, string> = {
  Mon: 'Пн', Tue: 'Вт', Wed: 'Ср', Thu: 'Чт', Fri: 'Пт', Sat: 'Сб', Sun: 'Вс',
}

type Period = 'week' | 'month' | 'all'

const DEMO_SUBJECTS = [
  'Программирование на Python',
  'Базы данных',
  'Веб-разработка',
  'Информационная безопасность',
  'Алгоритмы и структуры данных',
]

function buildDemoAttendance(): AttendanceRecord[] {
  const statuses: AttendanceRecord['status'][] = [
    'present', 'present', 'late', 'present', 'excused',
    'present', 'absent', 'present', 'present', 'late',
    'present', 'present', 'present', 'excused', 'present',
  ]
  const items: AttendanceRecord[] = []
  const cursor = new Date()
  let index = 0

  while (items.length < 18) {
    cursor.setDate(cursor.getDate() - (index === 0 ? 0 : 1))
    index += 1
    const day = cursor.getDay()
    if (day === 0 || day === 6) continue

    const iso = cursor.toISOString().slice(0, 10)
    const status = statuses[items.length % statuses.length]
    items.push({
      id: -items.length - 1,
      date: iso,
      day: cursor.toLocaleDateString('en-US', { weekday: 'short' }),
      subject: DEMO_SUBJECTS[items.length % DEMO_SUBJECTS.length],
      student_name: 'Демо студент',
      student_id: -1,
      status,
      comment: status === 'absent' ? 'Демо-пропуск для проверки дизайна' : null,
      start_time: '09:00',
    })
  }

  return items
}

function getDateRange(period: Period): { from: string; to: string } | null {
  if (period === 'all') return null
  const now = new Date()
  const to = now.toISOString().slice(0, 10)
  if (period === 'week') {
    const day = now.getDay() // 0=Sun
    const diff = day === 0 ? 6 : day - 1 // Monday as start
    const monday = new Date(now)
    monday.setDate(now.getDate() - diff)
    return { from: monday.toISOString().slice(0, 10), to }
  }
  // month
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  return { from: first.toISOString().slice(0, 10), to }
}

export default function AttendancePage() {
  const { user } = useAuthStore()
  const isAdmin = ADMIN_ROLES.includes(user?.role ?? '')
  const isTeacher = TEACHER_ROLES.includes(user?.role ?? '')

  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [filterSubject, setFilterSubject] = useState('Все предметы')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterStudent, setFilterStudent] = useState('')
  const [period, setPeriod] = useState<Period>('all')
  const [demoMode, setDemoMode] = useState(false)

  /* Admin/teacher: group filter */
  const [groups, setGroups] = useState<GroupOption[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState<number | ''>('')

  /* Load groups for admin/teacher */
  useEffect(() => {
    if (isTeacher) {
      api.get<GroupOption[]>('/teacher/my-groups')
        .then(d => {
          const items = Array.isArray(d) ? d : []
          setGroups(items)
          if (!selectedGroupId && items.length > 0) setSelectedGroupId(items[0].id)
        })
        .catch(() => {})
    } else if (isAdmin) {
      api.get<{ items: GroupOption[] }>('/groups/?size=100')
        .then(d => setGroups(d.items || []))
        .catch(() => {})
    }
  }, [isAdmin, isTeacher, selectedGroupId])

  const loadAttendance = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (selectedGroupId) params.set('group_id', String(selectedGroupId))
    api.get<AttendanceRecord[]>(`/attendance?${params}`)
      .then(data => {
        let records = Array.isArray(data) ? data : []
        if (records.length === 0) {
          records = buildDemoAttendance()
          setDemoMode(true)
        } else {
          setDemoMode(false)
        }
        const range = getDateRange(period)
        if (range) {
          records = records.filter(r => r.date >= range.from && r.date <= range.to)
        }
        setAttendance(records)
      })
      .catch(() => {
        setDemoMode(true)
        setAttendance(buildDemoAttendance())
      })
      .finally(() => setLoading(false))
  }, [selectedGroupId, period])

  useEffect(() => { loadAttendance() }, [loadAttendance])

  /* Derive subject from backend fields */
  const getSubject = (a: AttendanceRecord) => a.subject || a.subject_name || '—'

  const subjects = ['Все предметы', ...Array.from(new Set(attendance.map(a => getSubject(a)).filter(s => s !== '—')))]
  const studentNames = Array.from(new Set(attendance.map(a => a.student_name).filter(Boolean))) as string[]

  const filtered = attendance.filter((a) => {
    const subjectOk = filterSubject === 'Все предметы' || getSubject(a) === filterSubject
    const statusOk = filterStatus === 'all' || a.status === filterStatus
    const studentOk = !filterStudent || a.student_name === filterStudent
    return subjectOk && statusOk && studentOk
  })

  const total = attendance.length
  const present = attendance.filter(a => a.status === 'present').length
  const absent = attendance.filter(a => a.status === 'absent').length
  const late = attendance.filter(a => a.status === 'late').length
  const rate = total > 0 ? Math.round((present / total) * 100) : 0

  const showStudentColumn = isAdmin || isTeacher

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">Посещаемость</h1>
        <p className="text-black dark:text-gray-400 mt-1">
          {isAdmin ? 'Посещаемость по всей платформе' : isTeacher ? 'Посещаемость ваших групп' : 'Ваш журнал посещаемости за текущий семестр'}
        </p>
        {demoMode && (
          <p className="mt-2 inline-flex rounded-full border border-primary-300/50 bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 dark:border-primary-700/50 dark:bg-primary-900/20 dark:text-primary-300">
            Демо-данные показаны до появления записей в журнале
          </p>
        )}
      </div>

      {/* Compact Stats & Progress */}
      <Card padding="md" variant="gradient">
        <div className="flex flex-col md:flex-row md:items-center gap-4 sm:gap-6 mb-3">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-8 h-8 rounded-xl bg-white/20 dark:bg-white/10 flex items-center justify-center">
                <ChartBarIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold text-white leading-none">{rate}%</p>
                <p className="text-[10px] text-white/70 uppercase tracking-wider font-medium">Общая посещаемость</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="text-center">
              <p className="text-lg sm:text-xl font-bold text-green-300 drop-shadow-sm leading-none">{present}</p>
              <p className="text-[10px] sm:text-xs font-medium text-white/70 uppercase tracking-wide mt-1">Был</p>
            </div>
            <div className="w-px h-6 bg-white/20 hidden sm:block"></div>
            <div className="text-center">
              <p className="text-lg sm:text-xl font-bold text-red-300 drop-shadow-sm leading-none">{absent}</p>
              <p className="text-[10px] sm:text-xs font-medium text-white/70 uppercase tracking-wide mt-1">Пропуск</p>
            </div>
            <div className="w-px h-6 bg-white/20 hidden sm:block"></div>
            <div className="text-center">
              <p className="text-lg sm:text-xl font-bold text-yellow-300 drop-shadow-sm leading-none">{late}</p>
              <p className="text-[10px] sm:text-xs font-medium text-white/70 uppercase tracking-wide mt-1">Опоздал</p>
            </div>
          </div>
        </div>
        
        <div className="h-1.5 w-full bg-black/20 rounded-full overflow-hidden shadow-inner">
          <motion.div initial={{ width: 0 }} animate={{ width: `${rate}%` }} transition={{ duration: 0.8 }}
            className={`h-full rounded-full ${rate >= 80 ? 'bg-green-400' : rate >= 60 ? 'bg-yellow-400' : 'bg-red-400'}`} />
        </div>
      </Card>

      {/* Filters */}
      <Card padding="sm">
        <div className="flex items-center gap-2 mb-2">
          <FunnelIcon className="w-3.5 h-3.5 text-gray-400" />
          <span className="text-xs font-semibold text-black dark:text-gray-300 uppercase tracking-widest">Фильтры</span>
          <div className="flex gap-1 ml-3">
            {([['week', 'Неделя'], ['month', 'Месяц'], ['all', 'Все']] as const).map(([val, label]) => (
              <button key={val} onClick={() => setPeriod(val)}
                className={`px-2.5 py-1 rounded-lg text-[10px] uppercase font-bold tracking-wider transition-all ${
                  period === val ? 'bg-primary-500 text-white shadow-sm' : 'bg-gray-100 dark:bg-dark-200 text-gray-500 hover:bg-gray-200 dark:hover:bg-dark-100'
                }`}>{label}</button>
            ))}
          </div>
          <span className="text-[10px] text-gray-400 ml-auto font-mono">{filtered.length} зап.</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Group filter (admin/teacher only) */}
          {(isAdmin || isTeacher) && (
            <div className="min-w-[140px] flex-1">
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value ? Number(e.target.value) : '')}
                className="w-full text-xs font-medium bg-gray-50 dark:bg-dark-200/50 border border-gray-200 dark:border-white/5 rounded-lg px-2.5 py-1.5 text-black dark:text-gray-300 focus:ring-1 focus:ring-primary-500"
              >
                {isAdmin && <option value="">Все группы</option>}
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
          )}

          {/* Student filter (admin/teacher) */}
          {showStudentColumn && studentNames.length > 1 && (
            <div className="min-w-[140px] flex-1">
              <select
                value={filterStudent}
                onChange={(e) => setFilterStudent(e.target.value)}
                className="w-full text-xs font-medium bg-gray-50 dark:bg-dark-200/50 border border-gray-200 dark:border-white/5 rounded-lg px-2.5 py-1.5 text-black dark:text-gray-300 focus:ring-1 focus:ring-primary-500"
              >
                <option value="">Все студенты</option>
                {studentNames.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          )}

          {/* Subject filter */}
          <div className="min-w-[140px] flex-1">
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="w-full text-xs font-medium bg-gray-50 dark:bg-dark-200/50 border border-gray-200 dark:border-white/5 rounded-lg px-2.5 py-1.5 text-black dark:text-gray-300 focus:ring-1 focus:ring-primary-500"
            >
              {subjects.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>

          {/* Status filter pills */}
          <div className="flex gap-1 overflow-x-auto pb-1 items-center">
            {(['all', 'present', 'absent', 'late'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`flex-shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] uppercase font-bold tracking-wider transition-all ${
                  filterStatus === s
                    ? 'bg-black text-white dark:bg-dark-100 ring-1 ring-gray-800 dark:ring-white/20 shadow-sm'
                    : 'bg-white dark:bg-dark-200 text-gray-500 hover:bg-gray-50 dark:hover:bg-dark-100 border border-gray-200 dark:border-white/5'
                }`}
              >
                {s === 'all' ? 'Все' : statusConfig[s]?.label || s}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Recent attendance strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {filtered.slice(0, 6).map((record) => {
          const cfg = statusConfig[record.status] ?? statusConfig.absent
          const StatusIcon = cfg.icon
          return (
            <Card key={`strip-${record.id}`} padding="sm" className="overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-gray-500">{record.date?.slice(5).replace('-', '.') || '—'}</span>
                <StatusIcon className={`w-4 h-4 ${record.status === 'present' ? 'text-green-500' : record.status === 'late' ? 'text-yellow-500' : record.status === 'excused' ? 'text-blue-500' : 'text-red-500'}`} />
              </div>
              <p className="mt-2 line-clamp-2 text-xs font-bold text-gray-900 dark:text-white">{getSubject(record)}</p>
              <span className={`mt-3 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${cfg.badge}`}>{cfg.label}</span>
            </Card>
          )
        })}
      </div>

      {/* Table */}
      <Card padding="none" className="overflow-hidden bg-white/50 dark:bg-dark-200/50 backdrop-blur-xl border border-gray-100 dark:border-white/5 shadow-glass">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-gray-50/80 dark:bg-dark-100/80 border-b border-gray-100 dark:border-white/5 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                <th className="px-4 py-2 text-left w-24">Дата</th>
                {showStudentColumn && (
                  <th className="px-4 py-2 text-left">Студент</th>
                )}
                <th className="px-4 py-2 text-left">Предмет</th>
                <th className="px-4 py-2 text-left w-36">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
              {filtered.slice(0, 200).map((record) => {
                const cfg = statusConfig[record.status] ?? statusConfig.absent
                const StatusIcon = cfg.icon
                const dayName = record.day ? (DAY_NAMES[record.day] || record.day) : (record.date ? new Date(record.date).toLocaleDateString('ru', { weekday: 'short' }) : '—')
                const dateStr = record.date ? record.date.slice(5).replace('-', '.') : '—'

                return (
                  <tr key={record.id} className={`${cfg.row} hover:bg-white dark:hover:bg-white/5 transition-colors`}>
                    <td className="px-4 py-2 border-r border-gray-100/50 dark:border-white/5 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-gray-700 dark:text-gray-300 w-5 text-center bg-gray-100 dark:bg-dark-100 rounded px-0.5 py-0.5">{dayName}</span>
                        <span className="text-gray-500 font-mono tracking-tighter">{dateStr}</span>
                      </div>
                    </td>
                    {showStudentColumn && (
                      <td className="px-4 py-2 border-r border-gray-100/50 dark:border-white/5">
                        <span className="font-semibold text-gray-800 dark:text-gray-200 text-[11px] truncate max-w-[120px] block">{record.student_name || '—'}</span>
                      </td>
                    )}
                    <td className="px-4 py-2 border-r border-gray-100/50 dark:border-white/5">
                      <span className="font-medium text-gray-800 dark:text-gray-300 text-[11px] line-clamp-1">{getSubject(record)}</span>
                    </td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider shadow-sm ${cfg.badge}`}>
                        <StatusIcon className="w-3 h-3 shrink-0" />
                        {cfg.label}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="text-center py-6 text-gray-400 text-xs font-medium">Записей не найдено</div>
          )}
          {filtered.length > 200 && (
            <div className="text-center py-2 text-[10px] text-gray-400 border-t border-gray-100 dark:border-white/5 uppercase tracking-wide">
              Показано 200 из {filtered.length} записей
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  )
}
