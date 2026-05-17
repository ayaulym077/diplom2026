import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Card, CardHeader } from '@/components/ui'
import api from '@/services/api'
import {
  UserGroupIcon,
  AcademicCapIcon,
  ChartBarIcon,
  PencilSquareIcon,
  ClipboardDocumentCheckIcon,
  TrophyIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'

interface Student {
  id: number
  student_id: string
  name: string
  first_name: string
  last_name: string
  email: string
  avatar_url?: string
  gpa: number
  payment_type: string
  scholarship_status: string
}

interface Group {
  id: number
  name: string
  course_year: number
  enrollment_year: number
  student_count: number
  max_students: number
  students: Student[]
}

const GPA_COLOR = (gpa: number) => {
  if (gpa >= 3.5) return 'text-green-600 dark:text-green-400'
  if (gpa >= 3.0) return 'text-blue-600 dark:text-blue-400'
  if (gpa >= 2.5) return 'text-yellow-600 dark:text-yellow-400'
  return 'text-red-600 dark:text-red-400'
}

const PAYMENT_LABEL: Record<string, string> = {
  budget: 'Бюджет',
  grant: 'Грант',
  paid: 'Платное',
}

const SCHOLARSHIP_LABEL: Record<string, { label: string; color: string }> = {
  none: { label: 'Нет стипендии', color: 'bg-white text-black dark:bg-gray-800 dark:text-gray-400' },
  standard: { label: 'Обычная', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  increased: { label: 'Повышенная', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  presidential: { label: 'Президентская', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
}

export default function TeacherGroupsPage() {
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedGroup, setSelectedGroup] = useState<number | null>(null)

  useEffect(() => {
    api.get<Group[]>('/teacher/my-groups')
      .then(data => {
        setGroups(Array.isArray(data) ? data : [])
        if (data && data.length > 0) setSelectedGroup(data[0].id)
      })
      .catch(() => setGroups([]))
      .finally(() => setLoading(false))
  }, [])

  const currentGroup = groups.find(g => g.id === selectedGroup)
  const atRisk = currentGroup?.students.filter(s => s.gpa < 3.0) ?? []
  const excellent = currentGroup?.students.filter(s => s.gpa >= 3.7) ?? []
  const avgGPA = currentGroup?.students.length
    ? (currentGroup.students.reduce((s, st) => s + st.gpa, 0) / currentGroup.students.length).toFixed(2)
    : '—'

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
    </div>
  )

  if (groups.length === 0) return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <UserGroupIcon className="w-16 h-16 text-gray-300" />
      <p className="text-black text-lg">У вас нет курируемых групп</p>
      <p className="text-black text-sm">Обратитесь к администратору для назначения группы</p>
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-black dark:text-white">Мои группы</h1>
          <p className="text-black dark:text-gray-400 mt-1">Управление курируемыми группами студентов</p>
        </div>
        <div className="flex gap-2">
          <Link to="/teacher/attendance"
            className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-xl hover:bg-primary-600 transition-colors text-sm font-medium">
            <ClipboardDocumentCheckIcon className="w-4 h-4" />
            Отметить посещаемость
          </Link>
        </div>
      </div>

      {/* Group tabs */}
      {groups.length > 1 && (
        <div className="flex gap-2">
          {groups.map(g => (
            <button key={g.id}
              onClick={() => setSelectedGroup(g.id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                selectedGroup === g.id
                  ? 'bg-primary-500 text-white shadow-md'
                  : 'bg-white dark:bg-dark-100 text-black dark:text-gray-400 border border-black dark:border-gray-700 hover:border-primary-300'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}

      {currentGroup && (
        <>
          {/* Group stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card padding="sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center">
                  <AcademicCapIcon className="w-5 h-5 text-primary-500" />
                </div>
                <div>
                  <p className="text-xl font-bold text-black dark:text-white">{currentGroup.student_count}</p>
                  <p className="text-xs text-gray-500">Студентов</p>
                </div>
              </div>
            </Card>
            <Card padding="sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-accent-100 dark:bg-accent-900/30 flex items-center justify-center">
                  <ChartBarIcon className="w-5 h-5 text-accent-500" />
                </div>
                <div>
                  <p className="text-xl font-bold text-black dark:text-white">{avgGPA}</p>
                  <p className="text-xs text-gray-500">Средний GPA</p>
                </div>
              </div>
            </Card>
            <Card padding="sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <TrophyIcon className="w-5 h-5 text-green-500" />
                </div>
                <div>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400">{excellent.length}</p>
                  <p className="text-xs text-gray-500">Отличников</p>
                </div>
              </div>
            </Card>
            <Card padding="sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />
                </div>
                <div>
                  <p className="text-xl font-bold text-red-600 dark:text-red-400">{atRisk.length}</p>
                  <p className="text-xs text-gray-500">Под риском</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Students table */}
          <Card>
            <CardHeader
              title={`Список студентов — ${currentGroup.name}`}
              subtitle={`${currentGroup.course_year}-й курс • Зачисление ${currentGroup.enrollment_year}`}
              action={
                <Link to="/teacher/grades"
                  className="flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600">
                  <PencilSquareIcon className="w-4 h-4" />
                  Выставить оценки
                </Link>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black dark:border-gray-800">
                    <th className="text-left py-3 px-2 text-black font-medium">Студент</th>
                    <th className="text-left py-3 px-2 text-black font-medium">ID</th>
                    <th className="text-center py-3 px-2 text-black font-medium">GPA</th>
                    <th className="text-left py-3 px-2 text-black font-medium">Форма</th>
                    <th className="text-left py-3 px-2 text-black font-medium">Стипендия</th>
                    <th className="text-center py-3 px-2 text-black font-medium">Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {currentGroup.students.map((st, i) => {
                    const sch = SCHOLARSHIP_LABEL[st.scholarship_status] ?? SCHOLARSHIP_LABEL.none
                    return (
                      <motion.tr
                        key={st.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.04 }}
                        className="border-b border-gray-50 dark:border-gray-800/50 hover:bg-white dark:hover:bg-dark-200/50 transition-colors"
                      >
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                              {st.first_name[0]}{st.last_name[0]}
                            </div>
                            <div>
                              <p className="font-medium">
                                <Link to={`/teacher/students/${st.id}`} className="text-black dark:text-white hover:text-primary-500 dark:hover:text-primary-400 transition-colors">
                                  {st.name}
                                </Link>
                              </p>
                              <p className="text-xs text-gray-400">{st.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-black font-mono text-xs">{st.student_id}</td>
                        <td className="py-3 px-2 text-center">
                          <span className={`text-base font-bold ${GPA_COLOR(st.gpa)}`}>{(st.gpa ?? 0).toFixed(2)}</span>
                        </td>
                        <td className="py-3 px-2 text-black dark:text-gray-400">
                          {PAYMENT_LABEL[st.payment_type] ?? st.payment_type}
                        </td>
                        <td className="py-3 px-2">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${sch.color}`}>
                            {sch.label}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-center">
                          {st.gpa >= 3.0 ? (
                            <CheckCircleIcon className="w-5 h-5 text-green-500 mx-auto" />
                          ) : (
                            <ExclamationTriangleIcon className="w-5 h-5 text-amber-500 mx-auto" />
                          )}
                        </td>
                      </motion.tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* At-risk section */}
          {atRisk.length > 0 && (
            <Card>
              <CardHeader
                title="Студенты под риском"
                subtitle="GPA ниже 3.0 — требуется дополнительная поддержка"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {atRisk.map(st => (
                  <div key={st.id}
                    className="flex items-center gap-4 p-4 rounded-xl bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-800/30">
                    <div className="w-10 h-10 rounded-full bg-red-200 dark:bg-red-800 flex items-center justify-center text-red-700 dark:text-red-300 font-bold text-sm flex-shrink-0">
                      {st.first_name[0]}{st.last_name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">
                        <Link to={`/teacher/students/${st.id}`} className="text-black dark:text-white hover:text-primary-500 dark:hover:text-primary-400 transition-colors">
                          {st.name}
                        </Link>
                      </p>
                      <p className="text-xs text-gray-500">{st.email}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-red-600 dark:text-red-400">{(st.gpa ?? 0).toFixed(2)}</p>
                      <p className="text-xs text-gray-500">GPA</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </motion.div>
  )
}
