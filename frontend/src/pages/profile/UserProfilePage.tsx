import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import api from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { ProfileAvatarImage, ProfileBannerImage } from '@/components/profile/ProfileVisuals'
import {
  UserIcon,
  ArrowLeftIcon,
  ChatBubbleLeftRightIcon,
  AcademicCapIcon,
  ShieldCheckIcon,
  ClockIcon,
  RectangleStackIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/outline'
import { CheckBadgeIcon as CheckBadgeSolid } from '@heroicons/react/24/solid'

const roleLabels: Record<string, string> = {
  student: 'Студент',
  teacher: 'Преподаватель',
  curator: 'Куратор',
  dean: 'Декан',
  department_head: 'Зав. кафедрой',
  admin: 'Админ',
  super_admin: 'Супер-админ',
  it_specialist: 'IT-специалист',
  media_specialist: 'Медиа',
}

const roleBadgeColors: Record<string, string> = {
  student: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  teacher: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  curator: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300',
  admin: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
}

interface UserData {
  id: number
  email?: string | null
  first_name: string
  last_name: string
  role: string
  avatar_url?: string | null
  banner_url?: string | null
  is_active: boolean
  is_online?: boolean
  last_seen?: string | null
  created_at?: string | null
}

interface ActivityItem {
  type: string
  title: string
  description?: string | null
  page_url?: string | null
  metadata?: Record<string, unknown>
  created_at?: string | null
}

interface SocialProfileResponse {
  user: UserData
  student_profile?: {
    student_id?: string | null
    gpa?: number | null
    current_course?: string | number | null
    education_type?: string | null
    payment_type?: string | null
    scholarship_status?: string | null
    total_credits?: number | null
  } | null
  teacher_profile?: {
    position?: string | null
    academic_degree?: string | null
    experience_years?: number | null
    office?: string | null
  } | null
  group?: { id: number; name: string } | null
  stats: {
    posts_count: number
    messages_count: number
    chats_count: number
    activity_count_14d: number
  }
  recent_activities: ActivityItem[]
}

type ProfileInfoItem = {
  label: string
  value: string
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' })
}

function formatDateTime(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function pageLabel(path?: string | null) {
  if (!path) return 'Платформа EduAI'

  const labels: Array<[string, string]> = [
    ['/dashboard', 'Дашборд'],
    ['/profile', 'Профиль'],
    ['/social/chat', 'Сообщения'],
    ['/social/posts', 'Лента'],
    ['/education/grades', 'Оценки'],
    ['/education/schedule', 'Расписание'],
    ['/education/courses', 'Курсы'],
    ['/smart/graph', 'Граф знаний'],
    ['/smart/cognitive', 'Когнитивный модуль'],
    ['/ai/chat', 'AI-чат'],
    ['/teacher/students', 'Студенты'],
  ]

  const match = labels.find(([prefix]) => path.startsWith(prefix))
  return match ? match[1] : path
}

function activityTitle(item: ActivityItem) {
  if (item.type === 'post') return 'Опубликовал запись'

  const eventType = item.title
  if (eventType === 'page_view') return `Открыл страницу «${pageLabel(item.page_url)}»`
  if (eventType === 'open_chat') return 'Открыл чат'
  if (eventType === 'frontend_error') return 'Произошла ошибка интерфейса'
  if (eventType === 'frontend_rejection') return 'Система поймала ошибку запроса'
  return `Активность: ${eventType}`
}

function activityDescription(item: ActivityItem) {
  if (item.type === 'post') {
    return item.description || 'Пост без описания'
  }

  if (item.page_url) {
    return `Раздел: ${pageLabel(item.page_url)}`
  }

  return item.description || 'Системное событие'
}

function normalizeProfileError(message?: string) {
  if (!message) return 'Не удалось загрузить социальный профиль'
  if (message === 'Not Found') return 'Маршрут social-profile не найден на backend. Перезапустите сервер.'
  return message
}

function InfoRow({ label, value, icon: Icon }: { label: string; value: string; icon: ComponentType<{ className?: string }> }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-xl bg-slate-100 p-2 dark:bg-white/10">
          <Icon className="h-4 w-4 text-primary-500" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-1 break-words text-sm font-medium text-slate-900 dark:text-white" data-no-localize="true">{value}</p>
        </div>
      </div>
    </div>
  )
}

function ProfileInfoField({ label, value }: { label: string; value: string }) {
  const valueWrapClass = label === 'Email' ? 'break-all' : 'break-words'

  return (
    <div className="min-h-[90px]">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{label}</p>
      <p
        className={`mt-2 ${valueWrapClass} text-base font-semibold leading-tight text-slate-900 dark:text-white sm:text-[1.9rem]`}
        data-no-localize="true"
      >
        {value}
      </p>
    </div>
  )
}

export default function UserProfilePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user: currentUser } = useAuthStore()
  const [profile, setProfile] = useState<SocialProfileResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [startingChat, setStartingChat] = useState(false)

  useEffect(() => {
    if (!id) return
    if (currentUser?.id === Number(id)) {
      navigate('/profile', { replace: true })
      return
    }

    setLoading(true)
    setError(null)
    api.get<SocialProfileResponse>(`/users/${id}/social-profile`)
      .then(setProfile)
      .catch((err) => {
        const message = normalizeProfileError(err instanceof Error ? err.message : undefined)
        setProfile(null)
        setError(message)
        if (message) {
          toast.error(message)
          return
        }
        toast.error('Не удалось загрузить социальный профиль')
      })
      .finally(() => setLoading(false))
  }, [currentUser, id, navigate])

  const handleMessage = async () => {
    if (!profile) return
    setStartingChat(true)
    try {
      await api.post<{ id: number }>('/chat/', { user_id: profile.user.id })
      navigate('/social/chat')
    } catch {
      toast.error('Не удалось начать чат')
    } finally {
      setStartingChat(false)
    }
  }

  const infoRows = useMemo<ProfileInfoItem[]>(() => {
    if (!profile) return []

    const rows = [
      { label: 'Email', value: profile.user.email || '—' },
      { label: 'Локация', value: 'Туркестан, Казахстан' },
      { label: 'В системе с', value: formatDate(profile.user.created_at) },
      {
        label: 'Статус',
        value: profile.user.is_online ? 'Онлайн сейчас' : (profile.user.last_seen ? `Был(а) в сети ${formatDateTime(profile.user.last_seen)}` : 'Неактивен'),
      },
    ]

    if (profile.student_profile) {
      rows.push(
        { label: 'Группа', value: profile.group?.name || '—' },
        { label: 'Курс', value: profile.student_profile.current_course ? `${profile.student_profile.current_course}` : '—' },
        { label: 'GPA', value: typeof profile.student_profile.gpa === 'number' ? profile.student_profile.gpa.toFixed(2) : '—' },
        { label: 'Кредиты', value: profile.student_profile.total_credits != null ? String(profile.student_profile.total_credits) : '—' },
      )
    }

    if (profile.teacher_profile) {
      rows.push(
        { label: 'Должность', value: profile.teacher_profile.position || '—' },
        { label: 'Степень', value: profile.teacher_profile.academic_degree || '—' },
        { label: 'Кабинет', value: profile.teacher_profile.office || '—' },
      )
    }

    return rows
  }, [profile])

  const infoRowPairs = useMemo<ProfileInfoItem[][]>(() => {
    const pairs: ProfileInfoItem[][] = []
    for (let index = 0; index < infoRows.length; index += 2) {
      pairs.push(infoRows.slice(index, index + 2))
    }
    return pairs
  }, [infoRows])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl rounded-[2rem] bg-white/50 py-20 text-center text-gray-500 shadow-glass dark:bg-dark-100/50">
        <UserIcon className={`mx-auto mb-4 h-16 w-16 opacity-30 ${error ? 'text-red-500' : 'text-primary-500'}`} />
        <p className="text-lg font-medium">Пользователь не найден</p>
        {error && (
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {error}
          </p>
        )}
        <button onClick={() => navigate(-1)} className="mt-6 rounded-xl bg-white px-6 py-2.5 font-semibold text-primary-500 shadow-md transition-colors hover:text-primary-600 dark:bg-dark-200">
          Вернуться назад
        </button>
      </div>
    )
  }

  const { user, stats, recent_activities: recentActivities } = profile
  const fullName = `${user.first_name} ${user.last_name}`.trim()

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-6xl space-y-6 pb-10">
      <button onClick={() => navigate(-1)} className="flex w-fit items-center gap-2 rounded-xl bg-white/70 px-4 py-2.5 text-sm font-semibold text-gray-500 shadow-sm transition-all hover:text-primary-500 hover:shadow-md dark:bg-dark-100/70">
        <ArrowLeftIcon className="h-4.5 w-4.5" /> Назад
      </button>

      <div className="overflow-hidden rounded-[2rem] border border-white/60 bg-white/80 shadow-sm dark:border-white/10 dark:bg-dark-100/80">
        <div className="relative h-48 overflow-hidden bg-slate-100 dark:bg-slate-900">
          <ProfileBannerImage src={user.banner_url} alt="Cover" className="absolute inset-0 h-full w-full object-cover" />
        </div>

        <div className="relative z-10 -mt-14 grid gap-6 p-5 sm:p-7 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-lg dark:border-white/10 dark:bg-dark-100">
            <div className="aspect-[4/5] overflow-hidden rounded-2xl">
              <ProfileAvatarImage src={user.avatar_url} alt={fullName} className="h-full w-full object-cover" />
            </div>
            <div className="pt-4">
              <div className="flex items-start gap-2" data-no-localize="true">
                <h1 className="min-w-0 flex-1 text-2xl font-black leading-tight text-black dark:text-white">{fullName}</h1>
                <CheckBadgeSolid className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-500" />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${roleBadgeColors[user.role] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'}`}>
                  {roleLabels[user.role] || user.role}
                </span>
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${user.is_online ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                  {user.is_online ? 'Онлайн' : 'Оффлайн'}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-5 pt-1">
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_240px]">
              <div className="space-y-4">
                <div>
                  <p className="flex items-center gap-2 text-base font-bold text-slate-800 dark:text-slate-100">
                    <AcademicCapIcon className="h-5 w-5 text-primary-500" />
                    Международный казахско-турецкий университет имени Ходжи Ахмеда Ясави
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Социальный профиль показывает базовые данные, учебный контекст и недавнюю активность пользователя в платформе.
                  </p>
                </div>

                <div className="divide-y divide-slate-200/80 dark:divide-white/10">
                  {infoRowPairs.map((pair, pairIndex) => (
                    <div key={`${pair[0]?.label || pairIndex}-${pairIndex}`} className="grid gap-x-8 gap-y-4 py-4 md:grid-cols-2">
                      {pair.map((item) => (
                        <ProfileInfoField key={item.label} label={item.label} value={item.value} />
                      ))}
                      {pair.length < 2 && <div className="hidden md:block" aria-hidden="true" />}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={handleMessage}
                  disabled={startingChat}
                  className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-primary-500 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-600 disabled:opacity-50"
                >
                  {startingChat ? (
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  ) : (
                    <>
                      <ChatBubbleLeftRightIcon className="h-5 w-5" />
                      Написать сообщение
                    </>
                  )}
                </button>

                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Последний вход</p>
                  <p className="mt-2 text-sm font-medium text-slate-900 dark:text-white">{formatDateTime(user.last_seen)}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Время обновляется по реальной активности пользователя в EduAI.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/10 dark:bg-dark-100/70">
            <h2 className="mb-4 flex items-center gap-2 font-bold text-gray-900 dark:text-white">
              <ShieldCheckIcon className="h-5 w-5 text-primary-500" />
              Сводка активности
            </h2>
            <div className="space-y-3">
              <InfoRow label="Посты" value={String(stats.posts_count)} icon={PencilSquareIcon} />
              <InfoRow label="Сообщения" value={String(stats.messages_count)} icon={ChatBubbleLeftRightIcon} />
              <InfoRow label="Чаты" value={String(stats.chats_count)} icon={RectangleStackIcon} />
              <InfoRow label="Активность за 14 дней" value={String(stats.activity_count_14d)} icon={ClockIcon} />
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/10 dark:bg-dark-100/70">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-gray-900 dark:text-white">
            <ClockIcon className="h-5 w-5 text-amber-500" />
            Недавние активности
          </h2>

          {recentActivities.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
              Пока нет записанной активности для отображения.
            </div>
          ) : (
            <div className="space-y-3">
              {recentActivities.map((item, index) => (
                <div key={`${item.type}-${item.created_at || index}`} className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{activityTitle(item)}</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{activityDescription(item)}</p>
                      {item.page_url && (
                        <p className="mt-2 text-xs font-medium text-primary-600 dark:text-primary-300">
                          Раздел: {pageLabel(item.page_url)}
                        </p>
                      )}
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-300">
                      {formatDateTime(item.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
