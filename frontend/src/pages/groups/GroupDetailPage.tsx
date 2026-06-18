import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { api } from '@/services/api'
import { AcademicCapIcon, ArrowRightIcon, UserIcon, UsersIcon } from '@heroicons/react/24/outline'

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
      api.get<GroupData>(`/groups/${id}`).then(setGroup).catch(() => {}),
      api.get<{ items: StudentItem[] }>(`/students/`, { params: { group_id: id, limit: 100 } })
        .then(r => setStudents(r.items ?? [])).catch(() => {}),
    ]).finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="py-16 text-center text-sm font-semibold text-slate-400">Загрузка группы...</div>
  if (!group) return <div className="py-16 text-center text-sm font-semibold text-slate-400">Группа не найдена</div>

  const averageGpa = students.length
    ? (students.reduce((sum, student) => sum + Number(student.gpa ?? 0), 0) / students.length).toFixed(2)
    : '—'

  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.025] p-6 sm:p-8 backdrop-blur-sm">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(14,165,233,.12),transparent_28%),radial-gradient(circle_at_85%_18%,rgba(139,92,246,.10),transparent_26%)]" />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-primary-300/25 bg-primary-400/10 text-primary-300">
              <AcademicCapIcon className="h-10 w-10" />
            </div>
            <div>
              <h1 className="text-4xl font-black tracking-tight text-white">{group.name}</h1>
              <p className="mt-1 text-base font-semibold text-slate-400">
                {group.enrollment_year} год набора · {group.course_year} курс
              </p>
            </div>
          </div>
          <span className="w-fit rounded-full border border-emerald-300/25 bg-emerald-400/10 px-4 py-2 text-xs font-black uppercase tracking-[0.14em] text-emerald-200">
            {group.is_active ? 'активная' : 'архив'}
          </span>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <GroupMetric icon={<UsersIcon className="h-6 w-6" />} label="студентов" value={students.length} />
        <GroupMetric icon={<AcademicCapIcon className="h-6 w-6" />} label="средний GPA" value={averageGpa} />
      </div>

      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.025] backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div>
            <h2 className="text-xl font-black text-white">Студенты группы</h2>
            <p className="mt-1 text-sm font-semibold text-slate-500">Профиль открывается по клику на строку</p>
          </div>
          <span className="rounded-full bg-white/[0.045] px-3 py-1 text-xs font-black text-slate-300">{students.length}</span>
        </div>

        <div className="divide-y divide-white/10">
          {students.map(student => {
            const name = student.user ? `${student.user.first_name} ${student.user.last_name}` : `#${student.student_id}`
            const profileUrl = student.user?.id ? `/users/${student.user.id}` : '#'
            return (
              <Link
                key={student.id}
                to={profileUrl}
                className="grid grid-cols-[1fr_auto] items-center gap-4 px-6 py-4 transition hover:bg-white/[0.04]"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.035] text-primary-300">
                    <UserIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-base font-black text-white">{name}</p>
                    <p className="text-xs font-semibold text-slate-500">{student.student_id}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-lg font-black text-emerald-300">{student.gpa ?? '—'}</span>
                  <ArrowRightIcon className="h-4 w-4 text-slate-600" />
                </div>
              </Link>
            )
          })}
          {students.length === 0 && (
            <div className="px-6 py-10 text-center text-sm font-semibold text-slate-500">В группе пока нет студентов</div>
          )}
        </div>
      </section>
    </motion.div>
  )
}

function GroupMetric({ icon, label, value }: { icon: any; label: string; value: string | number }) {
  return (
    <div className="rounded-[2rem] border border-white/10 bg-white/[0.025] p-6 backdrop-blur-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">{label}</p>
          <p className="mt-3 text-4xl font-black text-white">{value}</p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.035] text-primary-300">
          {icon}
        </div>
      </div>
    </div>
  )
}
