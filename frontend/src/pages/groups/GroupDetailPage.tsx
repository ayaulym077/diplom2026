import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Card, CardHeader } from '@/components/ui'
import { api } from '@/services/api'
import { UserIcon, AcademicCapIcon } from '@heroicons/react/24/outline'

interface GroupData {
  id: number
  name: string
  course_year: number
  enrollment_year: number
  students_count: number | null
  is_active: boolean
}

interface StudentItem {
  id: number
  student_id: string
  user: { id: number; first_name: string; last_name: string } | null
  gpa: number | null
}

export default function GroupDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [group, setGroup] = useState<GroupData | null>(null)
  const [students, setStudents] = useState<StudentItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    Promise.all([
      api.get<GroupData>(`/groups/${id}`).then(r => setGroup(r)).catch(() => {}),
      api.get<{ items: StudentItem[] }>(`/students/`, { params: { group_id: id, limit: 100 } })
        .then(r => setStudents(r.items)).catch(() => {}),
    ]).finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="text-center py-12 text-gray-500">Загрузка...</div>
  if (!group) return <div className="text-center py-12 text-gray-500">Группа не найдена</div>

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Card variant="gradient" padding="lg">
        <div className="flex items-center gap-6">
          <div className="w-20 h-20 rounded-2xl bg-white flex items-center justify-center">
            <AcademicCapIcon className="w-10 h-10 text-primary-500" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold text-black dark:text-white">{group.name}</h1>
            <p className="text-black dark:text-gray-400">{group.enrollment_year} год набора, курс {group.course_year}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card><div className="text-center"><p className="text-3xl font-bold text-primary-500">{students.length}</p><p className="text-sm text-black mt-1">Студентов</p></div></Card>
        <Card><div className="text-center"><p className="text-3xl font-bold text-green-500">{students.length ? (students.reduce((s, st) => s + (st.gpa ?? 0), 0) / students.length).toFixed(2) : '—'}</p><p className="text-sm text-black mt-1">Средний GPA</p></div></Card>
      </div>

      {students.length > 0 && (
      <Card>
        <CardHeader title="Студенты группы" />
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-black dark:border-gray-700">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Студент</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">GPA</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id} className="border-b border-black dark:border-gray-800 hover:bg-white dark:hover:bg-dark-200">
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                        <UserIcon className="w-4 h-4 text-primary-500" />
                      </div>
                      <span className="font-medium text-black dark:text-white">
                        {student.user ? `${student.user.first_name} ${student.user.last_name}` : `#${student.student_id}`}
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-center font-semibold text-green-500">{student.gpa ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      )}
    </motion.div>
  )
}
