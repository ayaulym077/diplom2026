import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import {
  ArrowRightIcon,
  BookOpenIcon,
  ChartBarIcon,
  ClipboardDocumentCheckIcon,
  SparklesIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import { EduAIMark, EduAIWordmark } from '@/components/ui'
import { useAuthStore } from '@/store/authStore'

type LandingCopy = {
  navLogin: string
  navDashboard: string
  badge: string
  title: string
  subtitle: string
  primary: string
  secondary: string
  student: string
  teacher: string
  admin: string
  planTitle: string
  planText: string
  gradebookTitle: string
  gradebookText: string
  rolesTitle: string
  rolesText: string
  metrics: Array<{ value: string; label: string }>
  features: Array<{ title: string; text: string }>
}

const copy: Record<'ru' | 'kk', LandingCopy> = {
  ru: {
    navLogin: 'Войти',
    navDashboard: 'Открыть платформу',
    badge: 'AI платформа для университета',
    title: 'EduAI',
    subtitle: 'Единая платформа, где студент видит личный маршрут подтягивания, а преподаватель быстро понимает, какие темы требуют внимания.',
    primary: 'Перейти ко входу',
    secondary: 'Посмотреть возможности',
    student: 'Студент',
    teacher: 'Преподаватель',
    admin: 'Администратор',
    planTitle: 'Индивидуальный план',
    planText: 'Слабая тема превращается в короткий маршрут: микроурок, практика, мини-тест, повтор и контрольная точка.',
    gradebookTitle: 'Журнал оценок',
    gradebookText: 'Оценки вводятся по неделям, а тема берется из силлабуса автоматически.',
    rolesTitle: 'Роли платформы',
    rolesText: 'Студент, преподаватель и администратор получают разные инструменты без лишних экранов.',
    metrics: [
      { value: '15', label: 'недель силлабуса' },
      { value: '30', label: 'студентов в учебной группе' },
      { value: '4', label: 'преподавателя' },
    ],
    features: [
      { title: 'AI знает контекст', text: 'План строится на оценках, темах, расписании и посещаемости.' },
      { title: 'Учителю меньше кликов', text: 'Журнал работает как таблица: неделя, оценка, автоматическая тема.' },
      { title: 'Студент видит следующий шаг', text: 'На главной странице показывается ближайшее действие из личного плана.' },
    ],
  },
  kk: {
    navLogin: 'Кіру',
    navDashboard: 'Платформаны ашу',
    badge: 'Университетке арналған AI оқу платформасы',
    title: 'EduAI',
    subtitle: 'Студентке жеке оқу маршрутын, ал оқытушыға назар қажет тақырыптарды бір жерден көрсететін бірыңғай платформа.',
    primary: 'Кіру бетіне өту',
    secondary: 'Мүмкіндіктерді көру',
    student: 'Студент',
    teacher: 'Оқытушы',
    admin: 'Әкімші',
    planTitle: 'Жеке жоспар',
    planText: 'Әлсіз тақырып қысқа маршрутқа айналады: микроcабақ, тәжірибе, шағын тест, қайталау және бақылау нүктесі.',
    gradebookTitle: 'Бағалар журналы',
    gradebookText: 'Баға апта бойынша қойылады, ал тақырып силлабустан автоматты түрде анықталады.',
    rolesTitle: 'Платформа рөлдері',
    rolesText: 'Студент, оқытушы және әкімші өзіне қажет құралдарды артық экрансыз қолданады.',
    metrics: [
      { value: '15', label: 'силлабус аптасы' },
      { value: '30', label: 'оқу тобындағы студент' },
      { value: '4', label: 'оқытушы' },
    ],
    features: [
      { title: 'AI оқу контекстін біледі', text: 'Жоспар бағалар, тақырыптар, сабақ кестесі және қатысу деректері негізінде құрылады.' },
      { title: 'Оқытушыға аз әрекет керек', text: 'Журнал кесте сияқты жұмыс істейді: апта, баға, автоматты тақырып.' },
      { title: 'Студент келесі қадамды көреді', text: 'Басты бетте жеке жоспардағы ең жақын әрекет көрсетіледі.' },
    ],
  },
}

function getCopy(language?: string) {
  return copy[(language || '').startsWith('kk') ? 'kk' : 'ru']
}

function PlatformPreview({ t }: { t: LandingCopy }) {
  const weeks = [75, 82, 91, 58, 78, 88]
  const route = t.navLogin === copy.kk.navLogin
    ? ['Микро', 'Тәжірибе', 'Тест', 'Қайталау', 'Бақылау']
    : ['Микро', 'Практика', 'Тест', 'Повтор', 'Контроль']

  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, delay: 0.15 }}
      className="mx-auto mt-10 w-full max-w-6xl rounded-2xl border border-white/10 bg-white/[0.035] p-4 shadow-2xl shadow-black/40 backdrop-blur-xl"
    >
      <div className="grid gap-4 lg:grid-cols-[1.08fr_.92fr]">
        <div className="rounded-xl border border-white/10 bg-black/35 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-white/45">{t.student}</p>
              <h2 className="mt-1 text-xl font-black text-white">{t.planTitle}</h2>
            </div>
            <span className="rounded-full border border-cyan-400/30 px-3 py-1 text-xs font-black text-cyan-200">0/5</span>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-5">
            {route.map((item, index) => (
              <motion.div
                key={item}
                animate={{ opacity: [0.55, 1, 0.55] }}
                transition={{ duration: 2.4, delay: index * 0.14, repeat: Infinity, ease: 'easeInOut' }}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-3"
              >
                <p className="truncate text-xs font-black text-white">{item}</p>
                <div className="mt-3 h-1.5 rounded-full bg-white/10">
                  <div className="h-full w-1/3 rounded-full bg-cyan-300/70" />
                </div>
              </motion.div>
            ))}
          </div>
          <p className="mt-4 text-sm font-medium leading-6 text-white/55">{t.planText}</p>
        </div>

        <div className="grid gap-4">
          <div className="rounded-xl border border-white/10 bg-black/35 p-4">
            <div className="flex items-center gap-3">
              <ClipboardDocumentCheckIcon className="h-6 w-6 text-cyan-300" />
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-white/45">{t.teacher}</p>
                <h3 className="text-lg font-black text-white">{t.gradebookTitle}</h3>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-6 gap-2">
              {weeks.map((value, index) => (
                <div key={index} className={`rounded-lg px-2 py-2 text-center text-xs font-black ${value < 65 ? 'bg-red-500/15 text-red-300' : value >= 85 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-blue-500/15 text-blue-300'}`}>
                  {value}
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm font-medium leading-6 text-white/55">{t.gradebookText}</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/35 p-4">
            <div className="flex items-center gap-3">
              <UserGroupIcon className="h-6 w-6 text-emerald-300" />
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-white/45">{t.admin}</p>
                <h3 className="text-lg font-black text-white">{t.rolesTitle}</h3>
              </div>
            </div>
            <p className="mt-4 text-sm font-medium leading-6 text-white/55">{t.rolesText}</p>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export default function LandingPage() {
  const { i18n } = useTranslation()
  const { isAuthenticated } = useAuthStore()
  const t = getCopy(i18n.resolvedLanguage || i18n.language)
  const target = isAuthenticated ? '/dashboard' : '/auth/login'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050608] text-white" data-no-localize="true">
      <div className="pointer-events-none absolute inset-0 opacity-70 [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,.25)_1px,transparent_0)] [background-size:52px_52px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(5,6,8,.15),rgba(5,6,8,.95))]" />

      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" className="flex items-center gap-3">
          <EduAIMark className="h-11 w-11" animated />
          <EduAIWordmark className="text-[11px]" />
        </Link>
        <Link
          to={target}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2 text-sm font-black text-white transition-colors hover:border-cyan-300/60 hover:bg-white/[0.09]"
        >
          {isAuthenticated ? t.navDashboard : t.navLogin}
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </header>

      <section className="relative z-10 mx-auto flex min-h-[82svh] max-w-7xl flex-col justify-center px-5 pb-12 pt-8 sm:px-8">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/8 px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-cyan-200">
            <SparklesIcon className="h-4 w-4" />
            {t.badge}
          </span>
          <h1 className="mt-7 text-6xl font-black tracking-normal text-white sm:text-7xl lg:text-8xl">{t.title}</h1>
          <p className="mx-auto mt-5 max-w-3xl text-base font-medium leading-8 text-white/58 sm:text-lg">{t.subtitle}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={target} className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-black text-white shadow-lg shadow-cyan-950/40 transition-transform hover:-translate-y-0.5">
              {t.primary}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <a href="#capabilities" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-6 py-3 text-sm font-black text-white/80 transition-colors hover:bg-white/[0.08]">
              {t.secondary}
            </a>
          </div>
        </motion.div>

        <PlatformPreview t={t} />
      </section>

      <section id="capabilities" className="relative z-10 border-t border-white/10 bg-black/45 px-5 py-12 sm:px-8">
        <div className="mx-auto grid max-w-7xl gap-5 lg:grid-cols-[.78fr_1.22fr]">
          <div className="grid grid-cols-3 gap-3">
            {t.metrics.map(metric => (
              <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <p className="text-3xl font-black text-white">{metric.value}</p>
                <p className="mt-1 text-xs font-bold text-white/45">{metric.label}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {t.features.map((feature, index) => {
              const Icon = index === 0 ? ChartBarIcon : index === 1 ? ClipboardDocumentCheckIcon : BookOpenIcon
              return (
                <div key={feature.title} className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
                  <Icon className="h-7 w-7 text-cyan-300" />
                  <h3 className="mt-4 text-lg font-black text-white">{feature.title}</h3>
                  <p className="mt-2 text-sm font-medium leading-6 text-white/50">{feature.text}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </main>
  )
}
