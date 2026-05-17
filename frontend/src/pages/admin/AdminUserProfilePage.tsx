import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import api from '@/services/api'
import {
  UserIcon,
  AcademicCapIcon,
  CalendarDaysIcon,
  ArrowLeftIcon,
  GiftIcon,
  TrophyIcon,
  ClipboardDocumentListIcon,
  BoltIcon,
  ShieldCheckIcon,
  BookOpenIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline'

const roleLabels: Record<string, string> = {
  student: 'Студент', teacher: 'Преподаватель', curator: 'Куратор',
  dean: 'Декан', department_head: 'Зав. кафедрой', admin: 'Админ',
  super_admin: 'Супер-админ', it_specialist: 'IT-специалист', media_specialist: 'Медиа',
}

const roleBadgeColors: Record<string, string> = {
  student: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  teacher: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  admin: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  super_admin: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
}

const fmtDate = (iso: string | null) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
}

const fmtDateTime = (iso: string | null) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

interface UserProfile {
  user: {
    id: number; email: string; first_name: string; last_name: string
    role: string; is_active: boolean; created_at: string; last_login: string | null
  }
  student?: {
    student_id: string | null; enrollment_date: string | null; course: number | null
    group: { id: number; name: string } | null
    faculty: { id: number; name: string } | null
    specialization: { id: number; name: string } | null
    grades: { id: number; subject: string; score: number; max_score: number; grade_type: string; graded_at: string }[]
    grades_avg: number
    transactions: { id: number; amount: number; reason: string; created_at: string }[]
    total_points: number
    claimed_bonuses: { id: number; bonus_name: string; points_cost: number; claimed_at: string }[]
  }
  teacher?: {
    position: string | null; degree: string | null
    department: { id: number; name: string } | null
    subjects: { id: number; name: string }[]
  }
  ai_usage: { total_tokens: number; total_requests: number }
  audit_log: { id: number; action: string; target_type: string | null; details: string | null; created_at: string }[]
}

export default function AdminUserProfilePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    api.get<UserProfile>(`/admin/users/${id}/profile`)
      .then(setProfile)
      .catch(() => toast.error('Не удалось загрузить профиль'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
    </div>
  )

  if (!profile) return (
    <div className="text-center py-20 text-gray-500">
      <UserIcon className="w-16 h-16 mx-auto mb-4 opacity-30" />
      <p>Пользователь не найден</p>
      <button onClick={() => navigate(-1)} className="mt-4 text-primary-500 hover:underline">← Назад</button>
    </div>
  )

  const u = profile.user
  const s = profile.student
  const t = profile.teacher

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-5xl mx-auto">
      {/* Back + Header */}
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-primary-500 transition-colors">
        <ArrowLeftIcon className="w-4 h-4" /> Назад
      </button>

      <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 rounded-2xl p-6 shadow-glass">
        <div className="flex flex-col sm:flex-row items-start gap-5">
          {/* Avatar */}
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-400 to-secondary-500 flex items-center justify-center text-white text-3xl font-bold shrink-0 shadow-lg">
            {u.first_name?.charAt(0)}{u.last_name?.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-display font-bold text-gray-900 dark:text-white">{u.first_name} {u.last_name}</h1>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${roleBadgeColors[u.role] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'}`}>
                {roleLabels[u.role] || u.role}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${u.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                {u.is_active ? 'Активен' : 'Заблокирован'}
              </span>
            </div>
            <p className="text-sm text-gray-500 mt-1">{u.email}</p>
            <div className="flex flex-wrap gap-4 mt-3 text-xs text-gray-500">
              <span className="flex items-center gap-1"><CalendarDaysIcon className="w-3.5 h-3.5" /> Создан: {fmtDate(u.created_at)}</span>
              <span className="flex items-center gap-1"><CalendarDaysIcon className="w-3.5 h-3.5" /> Последний вход: {fmtDateTime(u.last_login)}</span>
              <span className="flex items-center gap-1"><BoltIcon className="w-3.5 h-3.5" /> AI: {profile.ai_usage.total_tokens.toLocaleString()} токенов ({profile.ai_usage.total_requests} запросов)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Student Info */}
      {s && (
        <div className="space-y-4">
          {/* Student Details Card */}
          <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-glass">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <AcademicCapIcon className="w-5 h-5 text-blue-500" /> Студенческие данные
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-gray-500 uppercase">Студ. билет</p>
                <p className="font-medium text-gray-900 dark:text-white">{s.student_id || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Курс</p>
                <p className="font-medium text-gray-900 dark:text-white">{s.course || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Группа</p>
                <p className="font-medium text-gray-900 dark:text-white">{s.group?.name || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Факультет</p>
                <p className="font-medium text-gray-900 dark:text-white">{s.faculty?.name || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Специальность</p>
                <p className="font-medium text-gray-900 dark:text-white">{s.specialization?.name || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Дата зачисления</p>
                <p className="font-medium text-gray-900 dark:text-white">{fmtDate(s.enrollment_date)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Средний балл</p>
                <p className={`font-bold text-lg ${s.grades_avg >= 80 ? 'text-green-500' : s.grades_avg >= 50 ? 'text-yellow-500' : 'text-red-500'}`}>
                  {s.grades_avg.toFixed(1)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Баллы геймификации</p>
                <p className="font-bold text-lg text-primary-500">{s.total_points}</p>
              </div>
            </div>
          </div>

          {/* Grades */}
          <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-glass">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <ChartBarIcon className="w-5 h-5 text-green-500" /> Оценки ({s.grades.length})
            </h3>
            {s.grades.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">Нет оценок</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-white/10 text-xs text-gray-500 uppercase">
                      <th className="p-2">Предмет</th>
                      <th className="p-2 text-center">Тип</th>
                      <th className="p-2 text-center">Оценка</th>
                      <th className="p-2">Дата</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {s.grades.slice(0, 20).map(g => (
                      <tr key={g.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                        <td className="p-2 text-gray-900 dark:text-white">{g.subject}</td>
                        <td className="p-2 text-center text-xs text-gray-500">{g.grade_type}</td>
                        <td className="p-2 text-center">
                          <span className={`font-bold ${g.score >= g.max_score * 0.8 ? 'text-green-500' : g.score >= g.max_score * 0.5 ? 'text-yellow-500' : 'text-red-500'}`}>
                            {g.score}
                          </span>
                          <span className="text-gray-400 text-xs">/{g.max_score}</span>
                        </td>
                        <td className="p-2 text-xs text-gray-500">{fmtDate(g.graded_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {s.grades.length > 20 && <p className="text-xs text-gray-500 text-center mt-2">Показаны первые 20...</p>}
              </div>
            )}
          </div>

          {/* Points History + Claimed Bonuses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Points Transactions */}
            <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-glass">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <TrophyIcon className="w-5 h-5 text-yellow-500" /> История баллов ({s.transactions.length})
              </h3>
              {s.transactions.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">Нет транзакций</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {s.transactions.map(tx => (
                    <div key={tx.id} className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800">
                      <div>
                        <p className="text-sm text-gray-900 dark:text-white">{tx.reason}</p>
                        <p className="text-xs text-gray-500">{fmtDateTime(tx.created_at)}</p>
                      </div>
                      <span className={`text-sm font-bold ${tx.amount >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                        {tx.amount >= 0 ? '+' : ''}{tx.amount}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Claimed Bonuses */}
            <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-glass">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <GiftIcon className="w-5 h-5 text-pink-500" /> Полученные бонусы ({s.claimed_bonuses.length})
              </h3>
              {s.claimed_bonuses.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">Нет полученных бонусов</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {s.claimed_bonuses.map(b => (
                    <div key={b.id} className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800">
                      <div>
                        <p className="text-sm text-gray-900 dark:text-white">{b.bonus_name}</p>
                        <p className="text-xs text-gray-500">{fmtDateTime(b.claimed_at)}</p>
                      </div>
                      <span className="text-sm font-bold text-pink-500">−{b.points_cost}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Teacher Info */}
      {t && (
        <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-glass">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <BookOpenIcon className="w-5 h-5 text-green-500" /> Преподавательские данные
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
            <div>
              <p className="text-xs text-gray-500 uppercase">Должность</p>
              <p className="font-medium text-gray-900 dark:text-white">{t.position || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Степень</p>
              <p className="font-medium text-gray-900 dark:text-white">{t.degree || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Кафедра</p>
              <p className="font-medium text-gray-900 dark:text-white">{t.department?.name || '—'}</p>
            </div>
          </div>
          {t.subjects.length > 0 && (
            <div>
              <p className="text-xs text-gray-500 uppercase mb-2">Предметы</p>
              <div className="flex flex-wrap gap-2">
                {t.subjects.map(sub => (
                  <span key={sub.id} className="px-3 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-300">
                    {sub.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Audit Log */}
      {profile.audit_log.length > 0 && (
        <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 rounded-2xl p-5 shadow-glass">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <ShieldCheckIcon className="w-5 h-5 text-indigo-500" /> Журнал действий ({profile.audit_log.length})
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {profile.audit_log.map(a => (
              <div key={a.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800">
                <ClipboardDocumentListIcon className="w-4 h-4 text-gray-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-mono text-gray-700 dark:text-gray-300">{a.action}</span>
                  {a.details && <p className="text-xs text-gray-500 truncate">{a.details}</p>}
                </div>
                <span className="text-xs text-gray-400 whitespace-nowrap">{fmtDateTime(a.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  )
}
