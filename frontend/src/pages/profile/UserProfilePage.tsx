import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import api from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { EduAILoader } from '@/components/ui'
import { ProfileAvatarImage } from '@/components/profile/ProfileVisuals'
import { buildProfileShowcase, type ShowcaseExperience } from '@/utils/profileShowcase'
import {
  UserIcon,
  ArrowLeftIcon,
  ChatBubbleLeftRightIcon,
  AcademicCapIcon,
  ShieldCheckIcon,
  ClockIcon,
  RectangleStackIcon,
  PencilSquareIcon,
  StarIcon,
  TrophyIcon,
  CodeBracketIcon,
  BriefcaseIcon,
  LinkIcon,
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

function normalizeProfileError(message?: string) {
  if (!message) return 'Не удалось загрузить социальный профиль'
  if (message === 'Not Found') return 'Маршрут social-profile не найден на backend. Перезапустите сервер.'
  return message
}

function InfoRow({ label, value, icon: Icon }: { label: string; value: string; icon: ComponentType<{ className?: string }> }) {
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/70 px-3.5 py-3 dark:border-white/10 dark:bg-white/[0.035]">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-xl bg-slate-100 p-2 dark:bg-white/8">
          <Icon className="h-4 w-4 text-primary-500" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-1 break-words text-sm font-semibold leading-snug text-slate-900 dark:text-white" data-no-localize="true">{value}</p>
        </div>
      </div>
    </div>
  )
}

function ProfileInfoField({ label, value }: { label: string; value: string }) {
  const valueWrapClass = label === 'Email' ? 'break-all' : 'break-words'
  const valueSizeClass = label === 'Email' ? 'text-sm sm:text-base' : 'text-base sm:text-lg'

  return (
    <div className="min-h-[64px] rounded-2xl border border-slate-200/70 bg-slate-50/60 px-4 py-3 dark:border-white/10 dark:bg-white/[0.035]">
      <p className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">{label}</p>
      <p
        className={`mt-2 ${valueWrapClass} ${valueSizeClass} font-semibold leading-snug text-slate-900 dark:text-white`}
        data-no-localize="true"
      >
        {value}
      </p>
    </div>
  )
}

function typeIcon(type: ShowcaseExperience['type']) {
  if (type === 'education') return <AcademicCapIcon className="h-4 w-4" />
  if (type === 'work') return <BriefcaseIcon className="h-4 w-4" />
  if (type === 'achievement') return <TrophyIcon className="h-4 w-4" />
  return <CodeBracketIcon className="h-4 w-4" />
}

function typeColor(type: ShowcaseExperience['type']) {
  if (type === 'education') return 'bg-blue-500/10 text-blue-500'
  if (type === 'work') return 'bg-purple-500/10 text-purple-500'
  if (type === 'achievement') return 'bg-amber-500/10 text-amber-500'
  return 'bg-slate-500/10 text-slate-500'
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

  const showcase = useMemo(() => profile ? buildProfileShowcase(profile.user) : null, [profile])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EduAILoader label="EduAI загружает профиль" />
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
  const publicActivities = recentActivities.filter((item) => item.type === 'post').slice(0, 3)
  const publicStats = [
    { label: 'Посты', value: String(stats.posts_count), icon: PencilSquareIcon },
    { label: 'Проекты', value: String(showcase?.projects.length ?? 0), icon: CodeBracketIcon },
    { label: 'Сертификаты', value: String(showcase?.certs.length ?? 0), icon: TrophyIcon },
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-7xl space-y-6 pb-10">
      <button onClick={() => navigate(-1)} className="flex w-fit items-center gap-2 rounded-xl bg-white/70 px-4 py-2.5 text-sm font-semibold text-gray-500 shadow-sm transition-all hover:text-primary-500 hover:shadow-md dark:bg-dark-100/70">
        <ArrowLeftIcon className="h-4.5 w-4.5" /> Назад
      </button>

      <div className="overflow-hidden rounded-3xl border border-white/60 bg-white/80 shadow-sm dark:border-white/10 dark:bg-[#151820]/90">
        <div className="relative h-32 overflow-hidden bg-slate-100 dark:bg-[#0f141c]">
          {user.banner_url ? (
            <img src={user.banner_url} alt="" className="absolute inset-0 h-full w-full object-cover" data-no-localize="true" />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_24%_18%,rgba(14,165,233,0.18),transparent_32%),linear-gradient(135deg,rgba(15,23,42,0.95),rgba(20,83,45,0.28),rgba(15,23,42,0.92))]" />
          )}
        </div>

        <div className="relative z-10 -mt-10 grid gap-6 p-5 sm:p-7 lg:grid-cols-[220px_minmax(0,1fr)]">
          <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#171b24]">
            <div className="aspect-[3/4] overflow-hidden rounded-2xl">
              <ProfileAvatarImage src={user.avatar_url} alt={fullName} className="h-full w-full object-cover" />
            </div>
            <div className="pt-4">
              <div className="flex items-start gap-2" data-no-localize="true">
                <h1 className="min-w-0 flex-1 text-xl font-extrabold leading-tight text-black dark:text-white">{fullName}</h1>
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

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {infoRows.map((item) => (
                    <ProfileInfoField key={item.label} label={item.label} value={item.value} />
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
                  <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Последний вход</p>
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
              <InfoRow label="Активность за 14 дней" value={String(stats.activity_count_14d)} icon={ClockIcon} />
              {profile.group && <InfoRow label="Группа" value={profile.group.name} icon={RectangleStackIcon} />}
              {profile.student_profile?.current_course && <InfoRow label="Курс" value={String(profile.student_profile.current_course)} icon={AcademicCapIcon} />}
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/10 dark:bg-dark-100/70">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-gray-900 dark:text-white">
            <ClockIcon className="h-5 w-5 text-amber-500" />
            Публичная активность
          </h2>

          <div className="grid gap-3 sm:grid-cols-3">
            {publicStats.map((item) => (
              <InfoRow key={item.label} label={item.label} value={item.value} icon={item.icon} />
            ))}
          </div>

          {publicActivities.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-200 p-6 text-sm leading-relaxed text-slate-500 dark:border-white/10 dark:text-slate-400">
              Публичных записей пока нет. Служебные действия вроде открытия страниц и чатов скрыты из профиля.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {publicActivities.map((item, index) => (
                <div key={`${item.type}-${item.created_at || index}`} className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">Публикация</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.description || 'Запись без описания'}</p>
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

      {showcase && (
        <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="space-y-5">
            <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/10 dark:bg-dark-100/70">
              <h2 className="mb-4 flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <StarIcon className="h-5 w-5 text-orange-500" />
                Навыки
              </h2>
              <div className="flex flex-wrap gap-2">
                {showcase.skills.map(skill => (
                  <span
                    key={skill.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-primary-500/30 bg-primary-500/10 px-3 py-2 text-sm font-semibold text-primary-600 dark:text-primary-300"
                  >
                    {skill.name}
                    <span className="rounded-lg bg-white/70 px-2 py-0.5 text-xs text-slate-500 dark:bg-white/10 dark:text-slate-300">
                      {skill.endorsements}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/10 dark:bg-dark-100/70">
              <h2 className="mb-4 flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <TrophyIcon className="h-5 w-5 text-amber-500" />
                Сертификаты
              </h2>
              <div className="space-y-3">
                {showcase.certs.map(cert => (
                  <div key={cert.id} className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold text-slate-900 dark:text-white">{cert.title}</p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{cert.issuer} · {cert.date}</p>
                      </div>
                      {cert.verified && <CheckBadgeSolid className="h-5 w-5 shrink-0 text-emerald-500" />}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/10 dark:bg-dark-100/70">
              <h2 className="mb-4 flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <CodeBracketIcon className="h-5 w-5 text-primary-500" />
                Портфолио проектов
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {showcase.projects.map(project => (
                  <div key={project.id} className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words text-base font-bold text-slate-900 dark:text-white">{project.title}</p>
                        {project.endorsed && (
                          <p className="mt-2 inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-500">
                            <CheckBadgeSolid className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">Одобрено: {project.endorsedBy}</span>
                          </p>
                        )}
                      </div>
                      {project.link && (
                        <a href={project.link} target="_blank" rel="noopener noreferrer" className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white hover:text-primary-500 dark:hover:bg-white/10">
                          <LinkIcon className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                    <p className="mt-3 break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">{project.description}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {project.tags.map(tag => (
                        <span key={tag} className="rounded-lg bg-primary-500/10 px-2 py-1 text-xs font-semibold text-primary-500">{tag}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/60 bg-white/70 p-5 shadow-sm dark:border-white/10 dark:bg-dark-100/70">
              <h2 className="mb-4 flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <BriefcaseIcon className="h-5 w-5 text-purple-500" />
                Опыт и достижения
              </h2>
              <div className="space-y-4">
                {showcase.experiences.map((exp, index) => (
                  <div key={exp.id} className="grid grid-cols-[32px_minmax(0,1fr)] gap-4">
                    <div className="flex flex-col items-center">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${typeColor(exp.type)}`}>
                        {typeIcon(exp.type)}
                      </div>
                      {index < showcase.experiences.length - 1 && <div className="mt-2 min-h-5 flex-1 border-l border-slate-200 dark:border-white/10" />}
                    </div>
                    <div className="min-w-0 pb-2">
                      <p className="break-words text-sm font-bold text-slate-900 dark:text-white">{exp.title}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{exp.organization} · {exp.period}</p>
                      <p className="mt-2 break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">{exp.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  )
}
