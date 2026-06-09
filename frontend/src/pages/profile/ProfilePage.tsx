import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/store/authStore'
import { Card, Input } from '@/components/ui'
import { toast } from 'react-hot-toast'
import api from '@/services/api'
import { localizeRuntimeText } from '@/runtimeLocalization'
import { buildProfileShowcase } from '@/utils/profileShowcase'
import { ProfileAvatarImage, ProfileBannerImage } from '@/components/profile/ProfileVisuals'
import {
  CameraIcon,
  PencilIcon,
  PlusIcon,
  LinkIcon,
  DocumentTextIcon,
  DocumentArrowUpIcon,
  XMarkIcon,
  AcademicCapIcon,
  BriefcaseIcon,
  StarIcon,
  TrophyIcon,
  CodeBracketIcon,
  HandThumbUpIcon,
  TrashIcon,
  EyeIcon,
  Cog6ToothIcon,
  UserGroupIcon,
  ServerStackIcon,
  CpuChipIcon,
  ShieldCheckIcon,
  ChartBarIcon,
  WrenchScrewdriverIcon,
  CommandLineIcon,
  UsersIcon,
  BookOpenIcon,
  ChatBubbleLeftRightIcon,
  ClipboardDocumentListIcon,
  BuildingLibraryIcon,
  SignalIcon,
  MapPinIcon,
  EnvelopeIcon,
} from '@heroicons/react/24/outline'
import { CheckBadgeIcon as CheckBadgeSolid } from '@heroicons/react/24/solid'
import { FingerPrintIcon } from '@heroicons/react/24/outline'
import FaceCaptureModal from '@/components/FaceCaptureModal/FaceCaptureModal'

// ============ TYPES ============
interface Project {
  id: number
  title: string
  description: string
  tags: string[]
  link?: string
  endorsed: boolean
  endorsedBy?: string
  endorsedAt?: string
}

interface Certification {
  id: number
  title: string
  issuer: string
  date: string
  link?: string
  verified: boolean
  documentUrl?: string
}

interface Skill {
  id: number
  name: string
  endorsements: number
  endorsedByMe: boolean
}

interface Experience {
  id: number
  title: string
  organization: string
  period: string
  description: string
  type: 'education' | 'work' | 'project' | 'achievement'
}

interface ProfileDashboard {
  student_profile?: {
    gpa?: number | null
    current_course?: string | number | null
    total_credits?: number | null
    education_type?: string | null
    payment_type?: string | null
    scholarship_status?: string | null
  }
  teacher_profile?: {
    position?: string | null
    academic_degree?: string | null
    experience_years?: number | null
    office?: string | null
  }
  group?: { id: number; name: string }
  points?: {
    total_points?: number
    available_points?: number
    level?: number
    xp?: number
    streak?: number
  }
  grades?: unknown[]
  my_subjects?: unknown[]
  curated_groups?: Array<{ id: number; name: string; student_count: number }>
  curated_student_count?: number
}

function getRoleName(role?: string) {
  const roles: Record<string, string> = {
    student: 'Студент', teacher: 'Преподаватель', curator: 'Куратор', dean: 'Декан',
    admin: 'Администратор', super_admin: 'Суперадминистратор', department_head: 'Зав. кафедрой',
    it_specialist: 'IT-специалист', media_specialist: 'Медиа-специалист',
  }
  return role ? localizeRuntimeText(roles[role] || role) : ''
}

const ADMIN_ROLES = ['admin', 'super_admin', 'it_specialist']

function typeIcon(type: Experience['type']) {
  if (type === 'education') return <AcademicCapIcon className="w-4 h-4" />
  if (type === 'work') return <BriefcaseIcon className="w-4 h-4" />
  if (type === 'achievement') return <TrophyIcon className="w-4 h-4" />
  return <CodeBracketIcon className="w-4 h-4" />
}

function typeColor(type: Experience['type']) {
  if (type === 'education') return 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
  if (type === 'work') return 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400'
  if (type === 'achievement') return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400'
  return 'bg-white dark:bg-dark-300 text-black dark:text-gray-400'
}

type CvLang = 'ru' | 'kk' | 'en' | 'tr'

const CV_LABELS: Record<CvLang, Record<string, string>> = {
  ru: {
    title: 'Резюме',
    contact: 'Контакты',
    summary: 'Профиль',
    skills: 'Навыки',
    projects: 'Проекты',
    certifications: 'Сертификаты',
    experience: 'Опыт и достижения',
    documents: 'Документы',
    generated: 'Сгенерировано в EduAI',
    print: 'Печать / сохранить PDF',
    verified: 'подтверждено',
  },
  kk: {
    title: 'Түйіндеме',
    contact: 'Байланыс',
    summary: 'Профиль',
    skills: 'Дағдылар',
    projects: 'Жобалар',
    certifications: 'Сертификаттар',
    experience: 'Тәжірибе және жетістіктер',
    documents: 'Құжаттар',
    generated: 'EduAI платформасында жасалды',
    print: 'Басып шығару / PDF сақтау',
    verified: 'расталған',
  },
  en: {
    title: 'Curriculum Vitae',
    contact: 'Contacts',
    summary: 'Profile',
    skills: 'Skills',
    projects: 'Projects',
    certifications: 'Certifications',
    experience: 'Experience and achievements',
    documents: 'Documents',
    generated: 'Generated in EduAI',
    print: 'Print / save PDF',
    verified: 'verified',
  },
  tr: {
    title: 'Ozgecmis',
    contact: 'Iletisim',
    summary: 'Profil',
    skills: 'Yetenekler',
    projects: 'Projeler',
    certifications: 'Sertifikalar',
    experience: 'Deneyim ve basarilar',
    documents: 'Belgeler',
    generated: 'EduAI icinde olusturuldu',
    print: 'Yazdir / PDF kaydet',
    verified: 'dogrulandi',
  },
}

function currentCvLang(): CvLang {
  const lang = (document.documentElement.lang || 'ru').split('-')[0]
  return (['ru', 'kk', 'en', 'tr'].includes(lang) ? lang : 'ru') as CvLang
}

const UNIVERSITY_NAMES: Record<CvLang, string> = {
  ru: 'Международный казахско-турецкий университет имени Ходжи Ахмеда Ясави',
  kk: 'Қожа Ахмет Ясауи атындағы Халықаралық қазақ-түрік университеті',
  en: 'Khoja Akhmet Yassawi International Kazakh-Turkish University',
  tr: 'Hoca Ahmet Yesevi Uluslararası Türk-Kazak Üniversitesi',
}

function getUniversityName(lang = currentCvLang()) {
  return UNIVERSITY_NAMES[lang]
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function cvText(value?: string) {
  return escapeHtml(localizeRuntimeText(value || ''))
}

function absoluteAssetUrl(url?: string) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url
  return `${window.location.origin}${url.startsWith('/') ? url : `/${url}`}`
}

function buildCvHtml(params: {
  fullName: string
  roleName: string
  email?: string
  avatarUrl?: string
  bio: string
  projects: Project[]
  certs: Certification[]
  skills: Skill[]
  experiences: Experience[]
  documents: { name: string; type: string; url: string }[]
}) {
  const lang = currentCvLang()
  const labels = CV_LABELS[lang]
  const locale = lang === 'kk' ? 'kk-KZ' : lang === 'en' ? 'en-US' : lang === 'tr' ? 'tr-TR' : 'ru-RU'
  const topSkills = [...params.skills].sort((a, b) => b.endorsements - a.endorsements).slice(0, 8)
  const verifiedCerts = params.certs.filter((cert) => cert.verified).slice(0, 3)
  const strongAreas = topSkills.map((skill) => skill.name).concat(verifiedCerts.map((cert) => cert.title)).slice(0, 8)
  const generatedSummary = params.bio || `Сильные стороны: ${strongAreas.join(', ')}.`
  const avatar = absoluteAssetUrl(params.avatarUrl)

  const list = (items: string[]) => items.length
    ? `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`
    : '<p class="muted">-</p>'

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(labels.title)} - ${escapeHtml(params.fullName)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Inter, Arial, sans-serif; color: #111827; background: #f3f4f6; }
    .page { max-width: 900px; margin: 0 auto; background: #fff; min-height: 100vh; padding: 36px; }
    .print-bar { display: flex; justify-content: flex-end; margin-bottom: 16px; }
    .print-bar button { border: 0; border-radius: 10px; padding: 10px 14px; background: #0ea5e9; color: #fff; font-weight: 700; cursor: pointer; }
    .hero { display: grid; grid-template-columns: 128px 1fr; gap: 24px; align-items: center; border-bottom: 2px solid #e5e7eb; padding-bottom: 24px; }
    .photo { width: 128px; height: 128px; border-radius: 24px; object-fit: cover; background: linear-gradient(135deg, #0ea5e9, #a855f7); display: flex; align-items: center; justify-content: center; color: #fff; font-size: 42px; font-weight: 800; }
    h1 { margin: 0; font-size: 34px; line-height: 1.08; }
    h2 { margin: 0 0 12px; font-size: 15px; text-transform: uppercase; letter-spacing: .08em; color: #0369a1; }
    .role { margin-top: 8px; color: #4b5563; font-size: 16px; }
    .meta { margin-top: 12px; color: #374151; font-size: 14px; display: flex; gap: 14px; flex-wrap: wrap; }
    .section { padding: 22px 0; border-bottom: 1px solid #e5e7eb; }
    .section:last-child { border-bottom: 0; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
    .item { break-inside: avoid; margin-bottom: 14px; }
    .item-title { font-weight: 800; color: #111827; }
    .item-meta { margin-top: 2px; color: #6b7280; font-size: 13px; }
    .item-desc { margin-top: 6px; color: #374151; line-height: 1.5; font-size: 14px; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip { padding: 6px 10px; border-radius: 999px; background: #e0f2fe; color: #0369a1; font-size: 12px; font-weight: 700; }
    ul { margin: 0; padding-left: 18px; color: #374151; line-height: 1.55; }
    .muted { color: #9ca3af; margin: 0; }
    .footer { margin-top: 28px; color: #6b7280; font-size: 12px; text-align: right; }
    @media print {
      body { background: #fff; }
      .page { padding: 0; max-width: none; }
      .print-bar { display: none; }
      a { color: inherit; text-decoration: none; }
    }
  </style>
</head>
<body>
  <main class="page">
    <div class="print-bar"><button onclick="window.print()">${escapeHtml(labels.print)}</button></div>
    <section class="hero">
      ${avatar
        ? `<img class="photo" src="${escapeHtml(avatar)}" alt="${escapeHtml(params.fullName)}" />`
        : `<div class="photo">${escapeHtml(params.fullName.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase())}</div>`}
      <div>
        <h1>${escapeHtml(params.fullName)}</h1>
        <div class="role">${cvText(params.roleName)}</div>
        <div class="meta">
          ${params.email ? `<span>${escapeHtml(params.email)}</span>` : ''}
          <span>${escapeHtml(getUniversityName(lang))}</span>
          <span>${escapeHtml(new Date().toLocaleDateString(locale))}</span>
        </div>
      </div>
    </section>

    <section class="section">
      <h2>${escapeHtml(labels.summary)}</h2>
      <p class="item-desc">${cvText(generatedSummary)}</p>
    </section>

    <section class="section">
      <h2>${escapeHtml(labels.skills)}</h2>
      <div class="chips">
        ${topSkills.map((skill) => `<span class="chip">${escapeHtml(skill.name)} · ${skill.endorsements}</span>`).join('')}
      </div>
    </section>

    <section class="section">
      <h2>${escapeHtml(labels.certifications)}</h2>
      ${list(params.certs.map((cert) => `${cvText(cert.title)} - ${cvText(cert.issuer)}${cert.date ? `, ${cvText(cert.date)}` : ''}${cert.verified ? ` (${escapeHtml(labels.verified)})` : ''}`))}
    </section>

    <section class="section">
      <h2>${escapeHtml(labels.projects)}</h2>
      <div class="grid">
        ${params.projects.map((project) => `<div class="item">
          <div class="item-title">${cvText(project.title)}</div>
          <div class="item-meta">${project.tags.map(escapeHtml).join(', ')}</div>
          <div class="item-desc">${cvText(project.description)}</div>
        </div>`).join('')}
      </div>
    </section>

    <section class="section">
      <h2>${escapeHtml(labels.experience)}</h2>
      ${params.experiences.map((exp) => `<div class="item">
        <div class="item-title">${cvText(exp.title)}</div>
        <div class="item-meta">${cvText(exp.organization)}${exp.period ? ` · ${cvText(exp.period)}` : ''}</div>
        <div class="item-desc">${cvText(exp.description)}</div>
      </div>`).join('')}
    </section>

    <section class="section">
      <h2>${escapeHtml(labels.documents)}</h2>
      ${list(params.documents.map((doc) => cvText(doc.name)))}
    </section>

    <div class="footer">${escapeHtml(labels.generated)}</div>
  </main>
</body>
</html>`
}

// ============ MODAL WRAPPERS ============
function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
          <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-dark-100 rounded-2xl shadow-lg w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-black dark:border-gray-800">
              <h3 className="font-semibold text-black dark:text-white">{title}</h3>
              <button onClick={onClose} className="p-1.5 hover:bg-white dark:hover:bg-dark-200 rounded-lg transition-colors">
                <XMarkIcon className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ============ ADMIN PROFILE ============
function AdminProfileView() {
  const { user } = useAuthStore()
  const navigate = useNavigate()

  const [stats, setStats] = useState<any>(null)
  const [extStats, setExtStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fullName = user ? `${user.first_name} ${user.last_name}` : '—'


  useEffect(() => {
    const load = async () => {
      try {
        const [dash, ext] = await Promise.all([
          api.get('/admin/dashboard'),
          api.get('/admin/stats/overview'),
        ])
        setStats((dash as any).data)
        setExtStats((ext as any).data)
      } catch (e) { console.error(e) }
      finally { setLoading(false) }
    }
    load()
  }, [])

  const quickLinks = [
    { label: 'Управление пользователями', icon: UsersIcon, href: '/admin/users', color: 'from-blue-400 to-blue-600' },
    { label: 'Настройки системы', icon: WrenchScrewdriverIcon, href: '/admin/settings', color: 'from-purple-400 to-purple-600' },
    { label: 'Панель администратора', icon: ChartBarIcon, href: '/admin', color: 'from-green-400 to-emerald-600' },
    { label: 'API ключи', icon: CommandLineIcon, href: '/admin/api-keys', color: 'from-orange-400 to-orange-600' },
    { label: 'AI Ассистент', icon: CpuChipIcon, href: '/ai/chat', color: 'from-pink-400 to-pink-600' },
    { label: 'Чаты', icon: ChatBubbleLeftRightIcon, href: '/social/chat', color: 'from-teal-400 to-teal-600' },
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-6xl mx-auto space-y-5 pb-10">
      {/* ADMIN HEADER CARD */}
      <Card className="relative overflow-visible">
        <div className="h-40 bg-gradient-to-r from-gray-900 via-indigo-900 to-purple-900 rounded-xl -mx-5 -mt-5 mb-0 flex items-center justify-center redesign:from-slate-900 redesign:via-slate-800 redesign:to-slate-900">
          <ShieldCheckIcon className="w-20 h-20 text-white/20" />
        </div>

        <div className="px-1 -mt-16 flex items-end justify-between">
          <div className="relative">
            <div className="w-32 h-32 rounded-2xl border-4 border-white dark:border-dark-100 bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md overflow-hidden">
              {user?.avatar_url
                ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
                : <span className="text-4xl font-bold text-white">{`${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}` || '?'}</span>}
            </div>
            <div className="absolute -bottom-1 -right-1 w-10 h-10 bg-green-500 rounded-full flex items-center justify-center shadow-sm border-2 border-white dark:border-dark-100">
              <ShieldCheckIcon className="w-5 h-5 text-white" />
            </div>
          </div>

          <div className="mb-1 flex items-center gap-2">
            <button onClick={() => navigate('/admin/settings')}
              className="flex items-center gap-1.5 text-sm px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm rounded-xl transition-colors redesign:bg-slate-900 redesign:hover:bg-slate-800 redesign:dark:bg-white redesign:dark:text-slate-900 redesign:dark:hover:bg-slate-100">
              <WrenchScrewdriverIcon className="w-4 h-4" /> Настройки системы
            </button>
          </div>
        </div>

        <div className="mt-3 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-black dark:text-white">{fullName}</h1>
            <span className="inline-flex items-center gap-1 text-xs bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-full font-semibold">
              <ShieldCheckIcon className="w-3.5 h-3.5" /> {getRoleName(user?.role)}
            </span>
          </div>
          <p className="text-sm text-black dark:text-gray-400 font-medium">{getUniversityName()} · Системное администрирование</p>
          <p className="text-sm text-gray-500">{user?.email}</p>
        </div>
      </Card>

      {/* SYSTEM STATS */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} padding="sm" className="animate-pulse h-24" />
          ))}
        </div>
      ) : stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Пользователи', value: stats.users?.total ?? 0, sub: `Активных: ${stats.users?.active ?? 0}`, color: 'from-blue-400 to-blue-600', icon: UsersIcon },
            { label: 'Студенты', value: stats.students?.total ?? 0, sub: `Групп: ${stats.groups?.total ?? 0}`, color: 'from-green-400 to-emerald-600', icon: UserGroupIcon },
            { label: 'Преподаватели', value: stats.teachers?.total ?? 0, sub: `Предметов: ${stats.subjects?.total ?? 0}`, color: 'from-purple-400 to-purple-600', icon: BookOpenIcon },
            { label: 'Оценки', value: stats.grades?.total ?? 0, sub: `Сообщений: ${stats.messages?.total ?? 0}`, color: 'from-orange-400 to-orange-600', icon: ClipboardDocumentListIcon },
          ].map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
              <Card padding="sm" className="text-center h-full">
                <div className={`w-10 h-10 mx-auto rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center mb-2`}>
                  <s.icon className="w-5 h-5 text-white" />
                </div>
                <p className="text-base font-bold text-black dark:text-white">{s.value}</p>
                <p className="text-xs text-gray-500">{s.label}</p>
                <p className="text-xs text-black dark:text-gray-400 mt-0.5">{s.sub}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-1 space-y-5">
          {/* AI Status */}
          {stats?.ai && (
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                  <CpuChipIcon className="w-5 h-5 text-pink-500" /> AI Провайдер
                </h2>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${stats.ai.status === 'ok' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                  {stats.ai.status === 'ok' ? 'Работает' : 'Ошибка'}
                </span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-black dark:text-gray-400">
                  <span>Активный</span>
                  <span className="font-medium text-black dark:text-white capitalize">{stats.ai_provider ?? '—'}</span>
                </div>
                <div className="flex justify-between text-black dark:text-gray-400">
                  <span>Запросов</span>
                  <span className="font-medium text-black dark:text-white">{stats.ai.total_requests ?? 0}</span>
                </div>
                <div className="flex justify-between text-black dark:text-gray-400">
                  <span>Ошибок</span>
                  <span className="font-medium text-black dark:text-white">{stats.ai.total_errors ?? 0}</span>
                </div>
              </div>
            </Card>
          )}

          {/* Extended stats */}
          {extStats && (
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                  <BuildingLibraryIcon className="w-5 h-5 text-amber-500" /> Платформа
                </h2>
              </div>
              <div className="space-y-2 text-sm">
                {[
                  { label: 'Факультеты', value: extStats.faculties },
                  { label: 'Кафедры', value: extStats.departments },
                  { label: 'AI Анализов', value: extStats.ai_analyses },
                  { label: 'Инд. планов', value: extStats.individual_plans },
                  { label: 'AI Чатов', value: extStats.ai_chats },
                ].map(item => (
                  <div key={item.label} className="flex justify-between text-black dark:text-gray-400">
                    <span>{item.label}</span>
                    <span className="font-medium text-black dark:text-white">{item.value ?? 0}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Role distribution */}
          {stats?.users?.by_role && (
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                  <UserGroupIcon className="w-5 h-5 text-blue-500" /> Распределение ролей
                </h2>
              </div>
              <div className="space-y-2">
                {Object.entries(stats.users.by_role as Record<string, number>).map(([role, count]) => (
                  <div key={role} className="flex items-center justify-between">
                    <span className="text-sm text-black dark:text-gray-400">{getRoleName(role) || role}</span>
                    <span className="text-sm font-semibold text-black dark:text-white bg-white dark:bg-dark-200 px-2 py-0.5 rounded-md">{count}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-2 space-y-5">
          {/* QUICK LINKS */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                <ServerStackIcon className="w-5 h-5 text-indigo-500" /> Быстрые действия
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quickLinks.map((link) => (
                <button key={link.href} onClick={() => navigate(link.href)}
                  className="flex items-center gap-3 p-4 rounded-xl border border-black dark:border-gray-700 hover:border-primary-300 dark:hover:border-primary-700 transition-all hover:shadow-sm text-left group redesign:border-slate-200 redesign:dark:border-white/10 redesign:hover:border-slate-400 redesign:dark:hover:border-white/30 redesign:bg-white redesign:dark:bg-white/5">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${link.color} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform`}>
                    <link.icon className="w-5 h-5 text-white" />
                  </div>
                  <span className="font-medium text-sm text-black dark:text-white">{link.label}</span>
                </button>
              ))}
            </div>
          </Card>

          {/* RECENT USERS */}
          {stats?.recent_users && stats.recent_users.length > 0 && (
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                  <UsersIcon className="w-5 h-5 text-green-500" /> Последние пользователи
                </h2>
                <button onClick={() => navigate('/admin/users')} className="text-sm text-primary-500 hover:text-primary-600 transition-colors">
                  Все пользователи →
                </button>
              </div>
              <div className="space-y-2">
                {stats.recent_users.map((u: any) => (
                  <div key={u.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-white dark:hover:bg-dark-200 transition-colors">
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gray-400 to-gray-600 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-medium text-white">{u.name?.split(' ').map((w: string) => w[0]).join('').slice(0, 2)}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-black dark:text-white truncate">{u.name}</p>
                      <p className="text-xs text-gray-500">{getRoleName(u.role)} · {new Date(u.created_at).toLocaleDateString('ru-RU')}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* SYSTEM STATUS */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                <SignalIcon className="w-5 h-5 text-teal-500" /> Системная информация
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { label: 'Платформа', value: 'EduAI v1.0' },
                { label: 'Backend', value: 'FastAPI + Python' },
                { label: 'Frontend', value: 'React + TypeScript' },
                { label: 'База данных', value: 'SQLite (async)' },
                { label: 'Постов', value: String(stats?.posts?.total ?? 0) },
                { label: 'Чатов', value: String(stats?.chats?.total ?? 0) },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-dark-200">
                  <span className="text-sm text-gray-500">{item.label}</span>
                  <span className="text-sm font-medium text-black dark:text-white">{item.value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </motion.div>
  )
}

export default function ProfilePage() {
  const { user } = useAuthStore()

  // Admin role check — show admin-specific profile
  if (user && ADMIN_ROLES.includes(user.role)) {
    return <AdminProfileView />
  }

  return <StudentTeacherProfile />
}

function StudentTeacherProfile() {
  const { user, updateUser } = useAuthStore()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const bannerInputRef = useRef<HTMLInputElement>(null)
  const docInputRef = useRef<HTMLInputElement>(null)

  const handleBannerChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api.upload<{ banner_url: string }>('/auth/me/banner', fd)
      updateUser({ banner_url: res.banner_url })
      toast.success('Шапка профиля обновлена')
    } catch {
      toast.error('Не удалось загрузить шапку профиля')
    }
  }
  const initialShowcase = buildProfileShowcase(user)
  const [isEditingBio, setIsEditingBio] = useState(false)
  const [bio, setBio] = useState(initialShowcase.bio)
  const [bioEdit, setBioEdit] = useState(bio)
  const [projects, setProjects] = useState<Project[]>(initialShowcase.projects)
  const [certs, setCerts] = useState<Certification[]>(initialShowcase.certs)
  const [skills, setSkills] = useState<Skill[]>(initialShowcase.skills)
  const [experiences, setExperiences] = useState<Experience[]>(initialShowcase.experiences)
  const [documents, setDocuments] = useState<{ name: string; type: string; url: string }[]>(initialShowcase.documents)
  const [profileDashboard, setProfileDashboard] = useState<ProfileDashboard | null>(null)

  // Modals
  const [showAddProject, setShowAddProject] = useState(false)
  const [showAddCert, setShowAddCert] = useState(false)
  const [showAddSkill, setShowAddSkill] = useState(false)
  const [showAddExp, setShowAddExp] = useState(false)

  // Face ID
  const [showFaceRegister, setShowFaceRegister] = useState(false)
  const [faceLoading, setFaceLoading] = useState(false)
  const [faceRegistered, setFaceRegistered] = useState(false)

  // Forms
  const [newProject, setNewProject] = useState({ title: '', description: '', tags: '', link: '' })
  const [newCert, setNewCert] = useState({ title: '', issuer: '', date: '', link: '' })
  const [newSkill, setNewSkill] = useState('')
  const [newExp, setNewExp] = useState({ title: '', organization: '', period: '', description: '', type: 'education' as Experience['type'] })

  const fullName = user ? `${user.first_name} ${user.last_name}` : '—'
  const initials = user ? `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}` : '?'

  useEffect(() => {
    const nextShowcase = buildProfileShowcase(user)
    setBio(nextShowcase.bio)
    setBioEdit(nextShowcase.bio)
    setProjects(nextShowcase.projects)
    setCerts(nextShowcase.certs)
    setSkills(nextShowcase.skills)
    setExperiences(nextShowcase.experiences)
    setDocuments(nextShowcase.documents)
  }, [user?.id])

  useEffect(() => {
    api.get<ProfileDashboard>('/users/me/dashboard')
      .then(setProfileDashboard)
      .catch(() => setProfileDashboard(null))
  }, [])

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api.upload<{ avatar_url: string }>('/auth/me/avatar', fd)
      updateUser({ avatar_url: res.avatar_url })
      toast.success('Аватар обновлён')
    } catch {
      toast.error('Не удалось загрузить аватар')
    }
  }

  const handleAvatarDelete = async () => {
    try {
      await api.delete('/auth/me/avatar')
      updateUser({ avatar_url: null })
      toast.success('Аватар удален')
    } catch {
      toast.error('Не удалось удалить аватар')
    }
  }

  const handleBannerDelete = async () => {
    try {
      await api.delete('/auth/me/banner')
      updateUser({ banner_url: null })
      toast.success('Шапка профиля удалена')
    } catch {
      toast.error('Не удалось удалить шапку профиля')
    }
  }

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api.upload<{ url: string; name: string; type: string }>('/auth/me/document', fd)
      setDocuments((prev) => [...prev, { name: res.name, type: res.type, url: res.url }])
      toast.success('Документ загружен')
    } catch {
      toast.error('Не удалось загрузить документ')
    }
  }

  const endorseSkill = (id: number) => {
    setSkills((prev) => prev.map((s) => s.id === id ? { ...s, endorsedByMe: !s.endorsedByMe, endorsements: s.endorsedByMe ? s.endorsements - 1 : s.endorsements + 1 } : s))
  }

  const addProject = () => {
    if (!newProject.title.trim()) { toast.error('Добавьте название'); return }
    setProjects((prev) => [...prev, { id: Date.now(), title: newProject.title, description: newProject.description, tags: newProject.tags.split(',').map((t) => t.trim()).filter(Boolean), link: newProject.link || undefined, endorsed: false }])
    setNewProject({ title: '', description: '', tags: '', link: '' })
    setShowAddProject(false)
    toast.success('Проект добавлен!')
  }

  const addCert = () => {
    if (!newCert.title.trim() || !newCert.issuer.trim()) { toast.error('Заполните поля'); return }
    setCerts((prev) => [...prev, { id: Date.now(), ...newCert, verified: false }])
    setNewCert({ title: '', issuer: '', date: '', link: '' })
    setShowAddCert(false)
    toast.success('Сертификат добавлен!')
  }

  const addSkill = () => {
    if (!newSkill.trim()) return
    setSkills((prev) => [...prev, { id: Date.now(), name: newSkill.trim(), endorsements: 0, endorsedByMe: false }])
    setNewSkill('')
    setShowAddSkill(false)
    toast.success('Навык добавлен!')
  }

  const addExp = () => {
    if (!newExp.title.trim()) { toast.error('Заполните название'); return }
    setExperiences((prev) => [{ id: Date.now(), ...newExp }, ...prev])
    setNewExp({ title: '', organization: '', period: '', description: '', type: 'education' })
    setShowAddExp(false)
    toast.success('Запись добавлена!')
  }

  const handleFaceRegister = async (imageBase64: string) => {
    setFaceLoading(true)
    try {
      await api.post('/auth/face/register', { image: imageBase64 })
      setFaceRegistered(true)
      setShowFaceRegister(false)
      toast.success('Face ID зарегистрирован! Теперь вы можете входить по лицу.')
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Ошибка регистрации Face ID'
      toast.error(msg)
    } finally {
      setFaceLoading(false)
    }
  }

  const generateCV = () => {
    const html = buildCvHtml({
      fullName,
      roleName: getRoleName(user?.role) || 'Пользователь',
      email: user?.email,
      avatarUrl: user?.avatar_url ?? undefined,
      bio,
      projects,
      certs,
      skills,
      experiences,
      documents,
    })
    const fileName = `CV_${fullName.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'EduAI'}.html`
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
    setDocuments((prev) => [...prev, { name: fileName, type: 'text/html', url }])

    const cvWindow = window.open('', '_blank', 'width=920,height=1100')
    if (!cvWindow) {
      toast.error('Разрешите всплывающее окно для просмотра CV')
      return
    }

    cvWindow.document.open()
    cvWindow.document.write(html)
    cvWindow.document.close()
    cvWindow.focus()
    window.setTimeout(() => cvWindow.print(), 500)
    toast.success('CV сгенерировано')
  }

  const studentProfile = (profileDashboard?.student_profile ?? user?.student_profile) as ProfileDashboard['student_profile'] | undefined
  const teacherProfile = (profileDashboard?.teacher_profile ?? user?.teacher_profile) as ProfileDashboard['teacher_profile'] | undefined
  const gpaValue = typeof studentProfile?.gpa === 'number' ? studentProfile.gpa.toFixed(2) : '—'
  const creditsValue = studentProfile?.total_credits != null ? String(studentProfile.total_credits) : '—'
  const groupValue = profileDashboard?.group?.name ?? '—'
  const pointsValue = profileDashboard?.points?.total_points?.toLocaleString('ru-RU') ?? '0'
  const profileRows = studentProfile
    ? [
        { label: 'Роль', value: getRoleName(user?.role) || 'Пользователь' },
        { label: 'Группа', value: groupValue },
        { label: 'Курс', value: studentProfile.current_course ? `${studentProfile.current_course}` : '—' },
        { label: 'GPA', value: gpaValue },
        { label: 'Кредиты', value: creditsValue },
        { label: 'Бонусы', value: pointsValue },
        { label: 'Формат обучения', value: studentProfile.education_type || '—' },
        { label: 'Email', value: user?.email || '—' },
      ]
    : [
        { label: 'Роль', value: getRoleName(user?.role) || 'Пользователь' },
        { label: 'Должность', value: teacherProfile?.position || '—' },
        { label: 'Степень', value: teacherProfile?.academic_degree || '—' },
        { label: 'Кабинет', value: teacherProfile?.office || '—' },
        { label: 'Предметы', value: String(profileDashboard?.my_subjects?.length ?? 0) },
        { label: 'Группы', value: String(profileDashboard?.curated_groups?.length ?? 0) },
        { label: 'Студенты', value: String(profileDashboard?.curated_student_count ?? 0) },
        { label: 'Email', value: user?.email || '—' },
      ]
  const profileStats = studentProfile
    ? [
        { label: 'GPA', value: gpaValue, sub: 'Из журнала оценок', color: 'from-blue-400 to-blue-600' },
        { label: 'Кредиты', value: creditsValue, sub: studentProfile.current_course ? `${studentProfile.current_course} курс` : 'По профилю студента', color: 'from-green-400 to-emerald-600' },
        { label: 'Группа', value: groupValue, sub: studentProfile.education_type || 'Учебная группа', color: 'from-purple-400 to-purple-600' },
        { label: 'Бонусы', value: pointsValue, sub: profileDashboard?.points?.level ? `Уровень ${profileDashboard.points.level}` : 'Реальные баллы', color: 'from-yellow-400 to-orange-500' },
      ]
    : [
        { label: 'Должность', value: teacherProfile?.position || '—', sub: teacherProfile?.academic_degree || 'Профиль преподавателя', color: 'from-blue-400 to-blue-600' },
        { label: 'Предметы', value: String(profileDashboard?.my_subjects?.length ?? 0), sub: 'Назначенные предметы', color: 'from-green-400 to-emerald-600' },
        { label: 'Группы', value: String(profileDashboard?.curated_groups?.length ?? 0), sub: 'Учебные группы', color: 'from-purple-400 to-purple-600' },
        { label: 'Студенты', value: String(profileDashboard?.curated_student_count ?? 0), sub: 'В закрепленных группах', color: 'from-yellow-400 to-orange-500' },
      ]

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-6xl mx-auto space-y-5 pb-10">

      {/* ===== PROFILE HEADER ===== */}
      <Card className="relative overflow-visible">
        <div className="relative h-52 rounded-xl -mx-5 -mt-5 overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-white/10 group">
          <input ref={bannerInputRef} type="file" accept="image/*" onChange={handleBannerChange} className="hidden" />
          <ProfileBannerImage src={user?.banner_url} alt="Cover" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute right-4 top-4 z-20 flex flex-wrap justify-end gap-2">
            <button onClick={() => bannerInputRef.current?.click()} className="bg-black/55 hover:bg-black/70 text-white px-4 py-2 rounded-xl backdrop-blur-md flex items-center gap-2 transition-all">
              <CameraIcon className="w-5 h-5" /> Изменить шапку
            </button>
            {user?.banner_url && (
              <button onClick={handleBannerDelete} className="bg-white/85 hover:bg-white text-slate-900 px-4 py-2 rounded-xl backdrop-blur-md flex items-center gap-2 transition-all">
                <TrashIcon className="w-4 h-4" /> Удалить
              </button>
            )}
          </div>
          <div className="hidden">
            <button onClick={() => bannerInputRef.current?.click()} className="pointer-events-auto bg-black/55 hover:bg-black/70 text-white px-4 py-2 rounded-xl backdrop-blur-md flex items-center gap-2 transition-all">
              <CameraIcon className="w-5 h-5" /> Изменить шапку
            </button>
          </div>
        </div>

        <div className="relative z-10 -mt-14 px-1 pb-1">
          <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
            <div className="w-full max-w-sm lg:max-w-none">
              <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-dark-100 p-3 shadow-lg">
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-gradient-to-br from-primary-400 to-secondary-500 group">
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
                  <ProfileAvatarImage src={user?.avatar_url} alt={`Avatar ${initials}`} className="h-full w-full object-cover" />
                  <button onClick={() => fileInputRef.current?.click()}
                    className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white opacity-0 shadow-sm backdrop-blur-md transition-all hover:bg-black/65 group-hover:opacity-100">
                    <CameraIcon className="w-5 h-5" />
                  </button>
                </div>
                <div className="pt-4">
                  <div className="flex items-start gap-2" data-no-localize="true">
                    <h1 className="min-w-0 flex-1 text-xl font-black leading-tight text-black dark:text-white">{fullName}</h1>
                    <CheckBadgeSolid className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-500" />
                  </div>
                  <p className="mt-1 text-sm font-semibold text-primary-600 dark:text-primary-300">{getRoleName(user?.role)}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 rounded-xl bg-primary-500 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-600">
                      <CameraIcon className="w-4 h-4" /> Изменить фото
                    </button>
                    {user?.avatar_url && (
                      <button onClick={handleAvatarDelete} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/[0.12]">
                        <TrashIcon className="w-4 h-4" /> Удалить
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-5 pt-1 lg:pt-14">
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_220px] xl:items-start">
                <div className="min-w-0 space-y-4">
                  <div className="space-y-3">
                    <p className="flex items-center gap-2 text-base font-bold text-gray-800 dark:text-gray-100">
                      <AcademicCapIcon className="w-5 h-5 text-primary-500" /> {getUniversityName()}
                    </p>
                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                      {profileRows.map((item) => (
                        <div key={item.label} className="border-b border-slate-200/80 pb-2 last:border-b-0 dark:border-white/10">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{item.label}</p>
                          <p className="mt-1 text-base font-medium text-slate-900 dark:text-white" data-no-localize="true">{item.value}</p>
                        </div>
                      ))}
                      <div className="border-b border-slate-200/80 pb-2 dark:border-white/10">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Локация</p>
                        <p className="mt-1 text-base font-medium text-slate-900 dark:text-white" data-no-localize="true">Туркестан, Казахстан</p>
                      </div>
                    </div>
                    <div className="hidden">
                      <span className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                        <UserGroupIcon className="h-5 w-5 flex-shrink-0 text-primary-500" />
                        <span className="truncate">{getRoleName(user?.role) || 'Пользователь'}</span>
                      </span>
                      {studentProfile && groupValue !== '—' && (
                        <span className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]" data-no-localize="true">
                          <BuildingLibraryIcon className="h-5 w-5 flex-shrink-0 text-primary-500" />
                          <span className="truncate">{groupValue}</span>
                        </span>
                      )}
                      {studentProfile?.current_course && (
                        <span className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                          <StarIcon className="h-5 w-5 flex-shrink-0 text-primary-500" />
                          <span className="truncate">{studentProfile.current_course} курс</span>
                        </span>
                      )}
                      {typeof studentProfile?.gpa === 'number' && (
                        <span className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]" data-no-localize="true">
                          <StarIcon className="h-5 w-5 flex-shrink-0 text-primary-500" />
                          <span className="truncate">GPA {gpaValue}</span>
                        </span>
                      )}
                      {teacherProfile?.position && (
                        <span className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                          <BriefcaseIcon className="h-5 w-5 flex-shrink-0 text-primary-500" />
                          <span className="truncate">{teacherProfile.position}</span>
                        </span>
                      )}
                      <span className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]" data-no-localize="true">
                        <MapPinIcon className="h-5 w-5 flex-shrink-0 text-primary-500" />
                        <span className="truncate">Туркестан, Казахстан</span>
                      </span>
                      {user?.email && (
                        <span className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]" data-no-localize="true">
                          <EnvelopeIcon className="h-5 w-5 flex-shrink-0 text-primary-500" />
                          <span className="truncate">{user.email}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 xl:items-stretch">
                  <button onClick={generateCV}
                    className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-primary-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-600 redesign:bg-slate-900 redesign:hover:bg-slate-800 redesign:dark:bg-white redesign:dark:text-slate-900 redesign:dark:hover:bg-slate-100">
                    <DocumentTextIcon className="w-4 h-4" /> Сгенерировать CV
                  </button>
                  <button onClick={() => setIsEditingBio(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-white dark:hover:bg-white/[0.12] redesign:border-slate-200 redesign:shadow-sm redesign:hover:bg-slate-50 redesign:dark:border-white/10 redesign:dark:hover:bg-white/5">
                    <PencilIcon className="w-4 h-4" /> Редактировать профиль
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.03]">
                {isEditingBio ? (
                  <div className="space-y-3">
                    <textarea value={bioEdit} onChange={(e) => setBioEdit(e.target.value)} rows={4}
                      className="w-full resize-none rounded-xl border border-black bg-white p-3 text-sm text-black focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-gray-700 dark:bg-dark-200 dark:text-white" />
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => { setBio(bioEdit); setIsEditingBio(false); toast.success('Сохранено') }} className="rounded-xl bg-primary-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-600">Сохранить</button>
                      <button onClick={() => { setBioEdit(bio); setIsEditingBio(false) }} className="rounded-xl border border-black px-4 py-2 text-sm text-black transition-colors hover:bg-white dark:border-gray-700 dark:text-gray-300 dark:hover:bg-dark-200">Отмена</button>
                    </div>
                  </div>
                ) : (
                  <div className="group flex items-start gap-2">
                    <p className="flex-1 text-sm leading-relaxed text-black dark:text-gray-300" data-no-localize="true">{bio}</p>
                    <button onClick={() => setIsEditingBio(true)} className="flex-shrink-0 rounded-lg p-1 opacity-0 transition-all hover:bg-white group-hover:opacity-100 dark:hover:bg-dark-200">
                      <PencilIcon className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* ===== STATS ===== */}
      <div className="hidden">
        {profileStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card padding="sm" className="text-center h-full">
              <div className={`w-10 h-10 mx-auto rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center mb-2`}>
                <span className="text-white text-xs font-bold">{String(s.value).replace('#', '').slice(0, 4)}</span>
              </div>
              <p className="text-base font-bold text-black dark:text-white">{s.value}</p>
              <p className="text-xs text-gray-500">{s.label}</p>
              <p className="text-xs text-black dark:text-gray-400 mt-0.5">{s.sub}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-1 space-y-5">
          {/* ===== SETTINGS ===== */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                <Cog6ToothIcon className="w-5 h-5 text-gray-500" /> Настройки профиля
              </h2>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${faceRegistered ? 'bg-green-100 dark:bg-green-900/30' : 'bg-gray-100 dark:bg-gray-800'}`}>
                    <FingerPrintIcon className={`w-5 h-5 ${faceRegistered ? 'text-green-600 dark:text-green-400' : 'text-gray-500'}`} />
                  </div>
                  <div>
                    <p className="font-medium text-sm text-black dark:text-white">Face ID</p>
                    <p className="text-xs text-gray-500">{faceRegistered ? 'Лицо зарегистрировано ✓' : 'Не зарегистрировано'}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowFaceRegister(true)}
                  className="text-xs px-3 py-1.5 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-900/40 rounded-lg font-medium transition-colors"
                >
                  {faceRegistered ? 'Обновить' : 'Настроить'}
                </button>
              </div>
            </div>
          </Card>
          {/* ===== SKILLS ===== */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                <StarIcon className="w-5 h-5 text-orange-500" /> Навыки
              </h2>
              <button onClick={() => setShowAddSkill(true)}
                className="flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 transition-colors">
                <PlusIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {skills.map((s) => (
                <button key={s.id} onClick={() => endorseSkill(s.id)}
                  className={`group flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-medium transition-all redesign:shadow-sm ${s.endorsedByMe ? 'border-primary-400 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 redesign:border-slate-800 redesign:bg-slate-900 redesign:text-white redesign:dark:bg-white redesign:dark:text-slate-900 redesign:dark:border-white' : 'border-black dark:border-gray-700 bg-white dark:bg-dark-200 text-black dark:text-gray-300 hover:border-primary-300 redesign:border-slate-200 redesign:dark:border-white/10 redesign:hover:border-slate-400 redesign:dark:hover:border-white/30 redesign:bg-white redesign:dark:bg-white/5'}`}>
                  <HandThumbUpIcon className={`w-4 h-4 transition-colors ${s.endorsedByMe ? 'text-primary-500' : 'text-black dark:text-gray-400 group-hover:text-primary-400'}`} />
                  {s.name}
                  <span className={`text-xs px-1.5 py-0.5 rounded-md ${s.endorsedByMe ? 'bg-primary-200 dark:bg-primary-800 text-primary-700 dark:text-primary-300' : 'bg-white dark:bg-dark-300 text-gray-500'}`}>{s.endorsements}</span>
                </button>
              ))}
            </div>
          </Card>

          {/* ===== CERTIFICATIONS ===== */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                <TrophyIcon className="w-5 h-5 text-yellow-500" /> Сертификаты
              </h2>
              <button onClick={() => setShowAddCert(true)}
                className="flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 transition-colors">
                <PlusIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              {certs.map((c) => (
                <div key={c.id} className="flex items-start gap-3 p-3 rounded-xl hover:bg-white dark:hover:bg-dark-200 transition-colors group">
                  <div className="w-10 h-10 rounded-xl bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center flex-shrink-0">
                    <TrophyIcon className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm text-black dark:text-white">{c.title}</p>
                      {c.verified && <CheckBadgeSolid className="w-4 h-4 text-primary-500 flex-shrink-0" title="Верифицировано" />}
                    </div>
                    <p className="text-xs text-black dark:text-gray-400 mt-0.5">{c.issuer} · {c.date}</p>
                    {c.link && (
                      <a href={c.link} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-primary-500 hover:text-primary-600 flex items-center gap-0.5 mt-0.5">
                        <LinkIcon className="w-3 h-3" /> Ссылка
                      </a>
                    )}
                  </div>
                  <button onClick={() => setCerts((prev) => prev.filter((x) => x.id !== c.id))}
                    className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all">
                    <TrashIcon className="w-4 h-4 text-black dark:text-gray-400 hover:text-red-500" />
                  </button>
                </div>
              ))}
            </div>
          </Card>

          {/* ===== DOCUMENTS ===== */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                <DocumentArrowUpIcon className="w-5 h-5 text-teal-500" /> Документы и материалы
              </h2>
              <button onClick={() => docInputRef.current?.click()}
                className="flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 transition-colors">
                <PlusIcon className="w-4 h-4" /> Загрузить
              </button>
            </div>
            <input ref={docInputRef} type="file" accept=".pdf,.doc,.docx,.jpg,.png" onChange={handleDocUpload} className="hidden" />

            {documents.length === 0 ? (
              <div className="border-2 border-dashed border-black dark:border-gray-700 rounded-xl p-8 text-center bg-white dark:bg-dark-100/50">
                <DocumentArrowUpIcon className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-500">Загрузите резюме, дипломы, рекомендательные письма</p>
                <button onClick={() => docInputRef.current?.click()}
                  className="mt-3 text-sm text-primary-500 hover:text-primary-600 font-medium">Выбрать файл</button>
              </div>
            ) : (
              <div className="space-y-2">
                {documents.map((doc, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-dark-200 group border border-transparent hover:border-black dark:hover:border-gray-700 transition-all">
                    <div className="w-9 h-9 rounded-lg bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center flex-shrink-0">
                      <DocumentArrowUpIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    </div>
                    <p className="flex-1 text-sm text-black dark:text-white truncate">{doc.name}</p>
                    <a href={doc.url} target="_blank" rel="noopener noreferrer"
                      className="p-1.5 hover:bg-white dark:hover:bg-dark-300 rounded-lg transition-colors">
                      <EyeIcon className="w-4 h-4 text-gray-400" />
                    </a>
                    <button onClick={() => setDocuments((prev) => prev.filter((_, j) => j !== i))}
                      className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100">
                      <TrashIcon className="w-4 h-4 text-black dark:text-gray-400 hover:text-red-500" />
                    </button>
                  </div>
                ))}
                <button onClick={() => docInputRef.current?.click()}
                  className="w-full py-2 text-sm text-primary-500 hover:text-primary-600 border-2 border-dashed border-primary-200 dark:border-primary-800/40 rounded-xl transition-colors hover:bg-primary-50 dark:hover:bg-primary-900/10">
                  + Добавить ещё
                </button>
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-2 space-y-5">
          {/* ===== PORTFOLIO PROJECTS ===== */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                <CodeBracketIcon className="w-5 h-5 text-primary-500" /> Портфолио проектов
              </h2>
              <button onClick={() => setShowAddProject(true)}
                className="flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 transition-colors">
                <PlusIcon className="w-4 h-4" /> Добавить
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {projects.map((p) => (
                <div key={p.id} className="border border-black dark:border-gray-700 rounded-xl p-4 hover:border-primary-300 dark:hover:border-primary-700 transition-colors flex flex-col h-full">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-semibold text-black dark:text-white flex-1">{p.title}</h3>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {p.link && (
                        <a href={p.link} target="_blank" rel="noopener noreferrer"
                          className="p-1.5 hover:bg-white dark:hover:bg-dark-200 rounded-lg transition-colors">
                          <LinkIcon className="w-4 h-4 text-gray-400" />
                        </a>
                      )}
                      <button onClick={() => setProjects((prev) => prev.filter((x) => x.id !== p.id))}
                        className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors">
                        <TrashIcon className="w-4 h-4 text-black dark:text-gray-400 hover:text-red-500" />
                      </button>
                    </div>
                  </div>
                  {p.endorsed && (
                    <div className="mb-2">
                      <span className="inline-flex items-center gap-1 text-xs bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800 px-2 py-0.5 rounded-full">
                        <CheckBadgeSolid className="w-3.5 h-3.5" /> Одобрено: {p.endorsedBy}
                      </span>
                    </div>
                  )}
                  <p className="text-sm text-black dark:text-gray-400 flex-1">{p.description}</p>
                  <div className="flex flex-wrap gap-1.5 mt-4">
                    {p.tags.map((tag) => (
                      <span key={tag} className="text-xs px-2 py-0.5 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 rounded-md">{tag}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* ===== EXPERIENCE & TIMELINE ===== */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-black dark:text-white flex items-center gap-2">
                <BriefcaseIcon className="w-5 h-5 text-purple-500" /> Опыт и достижения
              </h2>
              <button onClick={() => setShowAddExp(true)}
                className="flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 transition-colors">
                <PlusIcon className="w-4 h-4" /> Добавить
              </button>
            </div>
            <div className="relative ml-4 space-y-5">
              {experiences.map((exp, idx) => (
                <div key={exp.id} className="relative flex gap-4 group">
                  <div className="flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 z-10 ${typeColor(exp.type)}`}>
                      {typeIcon(exp.type)}
                    </div>
                    {idx < experiences.length - 1 && <div className="w-0.5 flex-1 bg-white dark:bg-gray-700 mt-1 min-h-4" />}
                  </div>
                  <div className="flex-1 pb-2 border-b border-black dark:border-gray-800 last:border-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold text-sm text-black dark:text-white">{exp.title}</p>
                        <p className="text-xs text-black dark:text-gray-400 mt-0.5">{exp.organization} · {exp.period}</p>
                        {exp.description && <p className="text-sm text-black dark:text-gray-400 mt-1">{exp.description}</p>}
                      </div>
                      <button onClick={() => setExperiences((prev) => prev.filter((x) => x.id !== exp.id))}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all flex-shrink-0 ml-2">
                        <TrashIcon className="w-3.5 h-3.5 text-black dark:text-gray-400 hover:text-red-500" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* ===== MODALS ===== */}

      {/* Add Project */}
      <Modal open={showAddProject} onClose={() => setShowAddProject(false)} title="Добавить проект">
        <div className="space-y-3">
          <Input label="Название проекта *" value={newProject.title} onChange={(e) => setNewProject({ ...newProject, title: e.target.value })} placeholder="Например: Web-приложение на React" />
          <div>
            <label className="text-sm text-black dark:text-gray-400 mb-1 block">Описание</label>
            <textarea value={newProject.description} onChange={(e) => setNewProject({ ...newProject, description: e.target.value })} rows={3} placeholder="О чём проект, что использовали..."
              className="w-full p-3 text-sm border border-black dark:border-gray-700 bg-white dark:bg-dark-200 rounded-xl text-black dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <Input label="Теги (через запятую)" value={newProject.tags} onChange={(e) => setNewProject({ ...newProject, tags: e.target.value })} placeholder="React, Python, API" />
          <Input label="Ссылка (GitHub, Demo)" value={newProject.link} onChange={(e) => setNewProject({ ...newProject, link: e.target.value })} placeholder="https://" />
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowAddProject(false)} className="flex-1 py-2.5 border border-black dark:border-gray-700 rounded-xl text-sm text-black dark:text-gray-400 hover:bg-white dark:hover:bg-dark-200 transition-colors">Отмена</button>
            <button onClick={addProject} className="flex-1 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-sm font-medium transition-colors">Добавить</button>
          </div>
        </div>
      </Modal>

      {/* Add Certification */}
      <Modal open={showAddCert} onClose={() => setShowAddCert(false)} title="Добавить сертификат">
        <div className="space-y-3">
          <Input label="Название сертификата *" value={newCert.title} onChange={(e) => setNewCert({ ...newCert, title: e.target.value })} placeholder="Например: AWS Cloud Practitioner" />
          <Input label="Организация-выдаватель *" value={newCert.issuer} onChange={(e) => setNewCert({ ...newCert, issuer: e.target.value })} placeholder="Amazon, Coursera, IELTS..." />
          <Input label="Дата получения" value={newCert.date} onChange={(e) => setNewCert({ ...newCert, date: e.target.value })} placeholder="Май 2025" />
          <Input label="Ссылка на сертификат" value={newCert.link} onChange={(e) => setNewCert({ ...newCert, link: e.target.value })} placeholder="https://..." />
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowAddCert(false)} className="flex-1 py-2.5 border border-black dark:border-gray-700 rounded-xl text-sm text-black dark:text-gray-400 hover:bg-white dark:hover:bg-dark-200 transition-colors">Отмена</button>
            <button onClick={addCert} className="flex-1 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-sm font-medium transition-colors">Добавить</button>
          </div>
        </div>
      </Modal>

      {/* Add Skill */}
      <Modal open={showAddSkill} onClose={() => setShowAddSkill(false)} title="Добавить навык">
        <div className="space-y-3">
          <Input label="Навык" value={newSkill} onChange={(e) => setNewSkill(e.target.value)} placeholder="Например: Docker, Machine Learning..." onKeyDown={(e) => { if (e.key === 'Enter') addSkill() }} />
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowAddSkill(false)} className="flex-1 py-2.5 border border-black dark:border-gray-700 rounded-xl text-sm text-black dark:text-gray-400 transition-colors">Отмена</button>
            <button onClick={addSkill} className="flex-1 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-sm font-medium transition-colors">Добавить</button>
          </div>
        </div>
      </Modal>

      {/* Face ID Registration */}
      <FaceCaptureModal
        isOpen={showFaceRegister}
        onClose={() => setShowFaceRegister(false)}
        onCapture={handleFaceRegister}
        isLoading={faceLoading}
      />

      {/* Add Experience */}
      <Modal open={showAddExp} onClose={() => setShowAddExp(false)} title="Добавить опыт / достижение">
        <div className="space-y-3">
          <div>
            <label className="text-sm text-black dark:text-gray-400 mb-1 block">Тип *</label>
            <select value={newExp.type} onChange={(e) => setNewExp({ ...newExp, type: e.target.value as Experience['type'] })}
              className="w-full p-2.5 text-sm border border-black dark:border-gray-700 bg-white dark:bg-dark-200 rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="education">🎓 Образование</option>
              <option value="work">💼 Работа / Стажировка</option>
              <option value="achievement">🏆 Достижение</option>
              <option value="project">💻 Проект</option>
            </select>
          </div>
          <Input label="Название *" value={newExp.title} onChange={(e) => setNewExp({ ...newExp, title: e.target.value })} placeholder="Должность, специальность..." />
          <Input label="Организация" value={newExp.organization} onChange={(e) => setNewExp({ ...newExp, organization: e.target.value })} placeholder="Университет, компания..." />
          <Input label="Период" value={newExp.period} onChange={(e) => setNewExp({ ...newExp, period: e.target.value })} placeholder="2023 — 2025" />
          <div>
            <label className="text-sm text-black dark:text-gray-400 mb-1 block">Описание</label>
            <textarea value={newExp.description} onChange={(e) => setNewExp({ ...newExp, description: e.target.value })} rows={3}
              className="w-full p-3 text-sm border border-black dark:border-gray-700 bg-white dark:bg-dark-200 rounded-xl text-black dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowAddExp(false)} className="flex-1 py-2.5 border border-black dark:border-gray-700 rounded-xl text-sm text-black dark:text-gray-400 transition-colors">Отмена</button>
            <button onClick={addExp} className="flex-1 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-sm font-medium transition-colors">Добавить</button>
          </div>
        </div>
      </Modal>
    </motion.div>
  )
}
