import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui'
import api from '@/services/api'
import {
  MagnifyingGlassIcon,
  AcademicCapIcon,
  ExclamationTriangleIcon,
  CheckBadgeIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'

interface Student {
  id: number
  full_name: string
  student_id: string
  group_name: string
  group_id: number
  avg_score: number | null
  gpa: number | null
  payment_type: string
  scholarship: boolean
  attendance_rate?: number
}

function gpaColor(gpa: number | null) {
  if (!gpa) return 'text-gray-400'
  if (gpa >= 3.7) return 'text-green-600 dark:text-green-400'
  if (gpa >= 3.0) return 'text-blue-600 dark:text-blue-400'
  if (gpa >= 2.0) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-red-600 dark:text-red-400'
}

function gpaBadge(gpa: number | null) {
  if (!gpa) return { label: 'Нет данных', cls: 'bg-white dark:bg-gray-800 text-gray-500' }
  if (gpa >= 3.7) return { label: 'Отличник', cls: 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400' }
  if (gpa >= 3.0) return { label: 'Хорошист', cls: 'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400' }
  if (gpa >= 2.0) return { label: 'Удовл.', cls: 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400' }
  return { label: 'Отстающий', cls: 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400' }
}

export default function TeacherStudentsPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'excellent' | 'atrisk'>('all')

  useEffect(() => {
    api.get<Student[]>('/teacher/my-students')
      .then(data => setStudents(Array.isArray(data) ? data : []))
      .catch(() => setStudents([]))
      .finally(() => setLoading(false))
  }, [])

  const filtered = students.filter(s => {
    const q = query.toLowerCase()
    const matchQ = !q || s.full_name.toLowerCase().includes(q) || s.student_id.toLowerCase().includes(q)
    const matchF =
      filter === 'all' ||
      (filter === 'excellent' && (s.gpa ?? 0) >= 3.7) ||
      (filter === 'atrisk' && (s.gpa ?? 0) > 0 && (s.gpa ?? 0) < 3.0)
    return matchQ && matchF
  })

  const excellentCount = students.filter(s => (s.gpa ?? 0) >= 3.7).length
  const atRiskCount = students.filter(s => (s.gpa ?? 0) > 0 && (s.gpa ?? 0) < 3.0).length
  const avgGpa = students.length
    ? (students.filter(s => s.gpa).reduce((a, s) => a + (s.gpa ?? 0), 0) / students.filter(s => s.gpa).length)
    : 0

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">Мои студенты</h1>
        <p className="text-black dark:text-gray-400 mt-1">Студенты курируемых групп</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Всего студентов', value: students.length, icon: UserGroupIcon, color: 'text-primary-500' },
          { label: 'Средний GPA', value: avgGpa.toFixed(2), icon: AcademicCapIcon, color: 'text-blue-500' },
          { label: 'Отличники', value: excellentCount, icon: CheckBadgeIcon, color: 'text-green-500' },
          { label: 'Отстающие', value: atRiskCount, icon: ExclamationTriangleIcon, color: 'text-red-500' },
        ].map(stat => (
          <Card key={stat.label} padding="sm">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-white dark:bg-dark-200 ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xl font-bold text-black dark:text-white">{stat.value}</p>
                <p className="text-xs text-gray-400">{stat.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Поиск по имени или ID..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-black dark:border-gray-700 bg-white dark:bg-dark-200 text-black dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-300"
          />
        </div>
        <div className="flex gap-1 bg-white dark:bg-dark-200 rounded-xl p-1">
          {[
            { key: 'all', label: 'Все' },
            { key: 'excellent', label: 'Отличники' },
            { key: 'atrisk', label: 'Отстающие' },
          ].map(f => (
            <button key={f.key} onClick={() => setFilter(f.key as typeof filter)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                filter === f.key
                  ? 'bg-white dark:bg-dark-100 text-black dark:text-white shadow-sm'
                  : 'text-black dark:text-gray-400 hover:text-black dark:hover:text-gray-200'
              }`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Student grid */}
      {filtered.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center py-12 gap-3">
            <UserGroupIcon className="w-12 h-12 text-gray-300" />
            <p className="text-gray-500">Студенты не найдены</p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((s, i) => {
            const badge = gpaBadge(s.gpa)
            return (
              <motion.div key={s.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}>
                <Card padding="sm" className="hover:shadow-sm transition-shadow">
                  <div className="flex items-start gap-3">
                    {/* Avatar */}
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                      {s.full_name.split(' ').slice(0, 2).map(n => n[0]).join('')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm leading-tight">
                        <Link to={`/teacher/students/${s.id}`} className="text-black dark:text-white hover:text-primary-500 dark:hover:text-primary-400 transition-colors">
                          {s.full_name}
                        </Link>
                      </p>
                      <p className="text-xs font-mono text-black mt-0.5">{s.student_id}</p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className="text-xs bg-white dark:bg-dark-200 text-black dark:text-gray-400 px-2 py-0.5 rounded-lg">
                          {s.group_name}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded-lg ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {s.scholarship && (
                          <span className="text-xs bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 px-2 py-0.5 rounded-lg">
                            Стипендия
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`text-2xl font-black ${gpaColor(s.gpa)}`}>
                        {s.gpa?.toFixed(2) ?? '—'}
                      </span>
                      <span className="text-xs text-gray-400">GPA</span>
                    </div>
                  </div>

                  {/* Attendance bar if available */}
                  {s.attendance_rate !== undefined && (
                    <div className="mt-3">
                      <div className="flex justify-between text-xs text-black mb-1">
                        <span>Посещаемость</span>
                        <span>{Math.round(s.attendance_rate * 100)}%</span>
                      </div>
                      <div className="h-1.5 bg-white dark:bg-dark-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            s.attendance_rate >= 0.85 ? 'bg-green-500' :
                            s.attendance_rate >= 0.7 ? 'bg-yellow-500' : 'bg-red-500'
                          }`}
                          style={{ width: `${Math.min(s.attendance_rate * 100, 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Quick links */}
                  <div className="flex gap-2 mt-3 pt-3 border-t border-black dark:border-gray-800">
                    <Link to="/teacher/attendance"
                      className="flex-1 text-center text-xs py-1.5 rounded-lg bg-white dark:bg-dark-200 text-black dark:text-gray-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                      Посещаемость
                    </Link>
                    <Link to="/teacher/grades"
                      className="flex-1 text-center text-xs py-1.5 rounded-lg bg-white dark:bg-dark-200 text-black dark:text-gray-400 hover:bg-primary-50 dark:hover:bg-primary-900/10 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                      Оценки
                    </Link>
                  </div>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}
