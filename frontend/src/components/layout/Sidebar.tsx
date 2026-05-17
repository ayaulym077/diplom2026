import { NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { useUIStore } from '@/store/uiStore'
import { isAdminRole, isTeacherRole, ROLE_LABELS } from '@/types'
import {
  HomeIcon,
  AcademicCapIcon,
  ChartBarIcon,
  CalendarIcon,
  ChatBubbleLeftRightIcon,
  DocumentTextIcon,
  UserGroupIcon,
  TrophyIcon,
  Cog6ToothIcon,
  SparklesIcon,
  BuildingLibraryIcon,
  ClipboardDocumentListIcon,
  NewspaperIcon,
  UserIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowRightOnRectangleIcon,
  PuzzlePieceIcon,
  PencilSquareIcon,
  ClipboardDocumentCheckIcon,
  UsersIcon,
  KeyIcon,
  WrenchScrewdriverIcon,
  BeakerIcon,
  BoltIcon,
  ExclamationTriangleIcon,
  LinkIcon,
  RocketLaunchIcon,
  CpuChipIcon,
  CircleStackIcon,
} from '@heroicons/react/24/outline'

interface NavItem {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
  children?: NavItem[]
}

// ─── STUDENT navigation ─────────────────────────────────────────
const studentNav: NavItem[] = [
  { name: 'Главная', href: '/dashboard', icon: HomeIcon },
  { name: 'Профиль', href: '/profile', icon: UserIcon },
  {
    name: 'Учёба',
    href: '/education',
    icon: AcademicCapIcon,
    children: [
      { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon },
      { name: 'Оценки', href: '/education/grades', icon: ChartBarIcon },
      { name: 'Посещаемость', href: '/education/attendance', icon: ClipboardDocumentListIcon },
      { name: 'Курсы', href: '/education/courses', icon: AcademicCapIcon },
    ],
  },
  {
    name: 'AI Ассистент',
    href: '/ai',
    icon: SparklesIcon,
    children: [
      { name: 'Анализ', href: '/ai/analysis', icon: ChartBarIcon },
      { name: 'AI Чат', href: '/ai/chat', icon: ChatBubbleLeftRightIcon },
      { name: 'Мой план', href: '/ai/plan', icon: ClipboardDocumentListIcon },
    ],
  },
  {
    name: 'Smart Learning',
    href: '/smart',
    icon: CpuChipIcon,
    children: [
      { name: 'Дашборд', href: '/smart', icon: HomeIcon },
      { name: 'Граф знаний', href: '/smart/graph', icon: LinkIcon },
      { name: 'Повторение', href: '/smart/repetition', icon: ArrowRightOnRectangleIcon },
      { name: 'Прогноз', href: '/smart/simulator', icon: RocketLaunchIcon },
      { name: 'Предупреждения', href: '/smart/warnings', icon: ExclamationTriangleIcon },
      { name: 'Стрики', href: '/smart/streaks', icon: BoltIcon },
    ],
  },
  {
    name: 'Общение',
    href: '/social',
    icon: ChatBubbleLeftRightIcon,
    children: [
      { name: 'Чаты', href: '/social/chat', icon: ChatBubbleLeftRightIcon },
      { name: 'Лента', href: '/social/posts', icon: DocumentTextIcon },
      { name: 'Новости', href: '/social/news', icon: NewspaperIcon },
    ],
  },
  { name: 'Группы', href: '/groups', icon: UserGroupIcon },
  { name: 'Бонусы', href: '/bonuses', icon: TrophyIcon },
  { name: 'Достижения', href: '/achievements', icon: TrophyIcon },
  { name: 'Тесты', href: '/quizzes', icon: PuzzlePieceIcon },
]

// ─── TEACHER / CURATOR navigation ───────────────────────────────
const teacherNav: NavItem[] = [
  { name: 'Главная', href: '/dashboard', icon: HomeIcon },
  { name: 'Профиль', href: '/profile', icon: UserIcon },
  {
    name: 'Мои группы',
    href: '/teacher',
    icon: UserGroupIcon,
    children: [
      { name: 'Обзор групп', href: '/teacher/groups', icon: UserGroupIcon },
      { name: 'Журнал оценок', href: '/teacher/grades', icon: PencilSquareIcon },
      { name: 'Посещаемость', href: '/teacher/attendance', icon: ClipboardDocumentCheckIcon },
      { name: 'Мои студенты', href: '/teacher/students', icon: UsersIcon },
      { name: 'Мои предметы', href: '/teacher/subjects', icon: AcademicCapIcon },
    ],
  },
  {
    name: 'Учебный процесс',
    href: '/education',
    icon: AcademicCapIcon,
    children: [
      { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon },
    ],
  },
  {
    name: 'AI Инструменты',
    href: '/ai',
    icon: SparklesIcon,
    children: [
      { name: 'Анализ студентов', href: '/ai/analysis', icon: ChartBarIcon },
      { name: 'AI Ассистент', href: '/ai/chat', icon: ChatBubbleLeftRightIcon },
      { name: 'Создать план', href: '/ai/plan', icon: ClipboardDocumentListIcon },
    ],
  },
  {
    name: 'Общение',
    href: '/social',
    icon: ChatBubbleLeftRightIcon,
    children: [
      { name: 'Чаты', href: '/social/chat', icon: ChatBubbleLeftRightIcon },
      { name: 'Лента', href: '/social/posts', icon: DocumentTextIcon },
      { name: 'Новости', href: '/social/news', icon: NewspaperIcon },
    ],
  },
]

// ─── ADMIN navigation ───────────────────────────────────────────
const adminNav: NavItem[] = [
  { name: 'Главная', href: '/dashboard', icon: HomeIcon },
  {
    name: 'Администрирование',
    href: '/admin',
    icon: Cog6ToothIcon,
    children: [
      { name: 'Панель', href: '/admin', icon: HomeIcon },
      { name: 'Пользователи', href: '/admin/users', icon: UsersIcon },
      { name: 'Факультеты', href: '/admin/faculties', icon: BuildingLibraryIcon },
      { name: 'API & AI', href: '/admin/api-keys', icon: KeyIcon },
      { name: 'База данных', href: '/admin/database', icon: CircleStackIcon },
      { name: 'Настройки', href: '/admin/settings', icon: WrenchScrewdriverIcon },
    ],
  },
  {
    name: 'Мониторинг',
    href: '/education',
    icon: ChartBarIcon,
    children: [
      { name: 'Все группы', href: '/groups', icon: UserGroupIcon },
      { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon },
      { name: 'Оценки', href: '/admin/grades', icon: ChartBarIcon },
      { name: 'Посещаемость', href: '/education/attendance', icon: ClipboardDocumentListIcon },
    ],
  },
  {
    name: 'AI Система',
    href: '/ai',
    icon: SparklesIcon,
    children: [
      { name: 'Анализ', href: '/ai/analysis', icon: BeakerIcon },
      { name: 'AI Чат', href: '/ai/chat', icon: ChatBubbleLeftRightIcon },
    ],
  },
  { name: 'Бонусы', href: '/bonuses', icon: TrophyIcon },
  {
    name: 'Контент',
    href: '/social',
    icon: NewspaperIcon,
    children: [
      { name: 'Чаты', href: '/social/chat', icon: ChatBubbleLeftRightIcon },
      { name: 'Лента', href: '/social/posts', icon: DocumentTextIcon },
      { name: 'Новости', href: '/social/news', icon: NewspaperIcon },
    ],
  },
  { name: 'Профиль', href: '/profile', icon: UserIcon },
]

const navKeyByHref: Record<string, string> = {
  '/dashboard': 'nav.main',
  '/profile': 'nav.profile',
  '/education': 'nav.education',
  '/education/schedule': 'nav.schedule',
  '/education/grades': 'nav.grades',
  '/education/attendance': 'nav.attendance',
  '/education/courses': 'nav.courses',
  '/ai': 'nav.ai_tools',
  '/ai/analysis': 'nav.analysis',
  '/ai/chat': 'nav.ai_chat',
  '/ai/plan': 'nav.my_plan',
  '/smart': 'nav.smart',
  '/smart/graph': 'nav.graph',
  '/smart/repetition': 'nav.repetition',
  '/smart/simulator': 'nav.simulator',
  '/smart/warnings': 'nav.warnings',
  '/smart/streaks': 'nav.streaks',
  '/social': 'nav.communication',
  '/social/chat': 'nav.chats',
  '/social/posts': 'nav.feed',
  '/social/news': 'nav.news',
  '/groups': 'nav.groups',
  '/bonuses': 'nav.bonuses',
  '/achievements': 'nav.achievements',
  '/quizzes': 'nav.quizzes',
  '/teacher': 'nav.my_groups',
  '/teacher/groups': 'nav.group_overview',
  '/teacher/grades': 'nav.gradebook',
  '/teacher/attendance': 'nav.attendance',
  '/teacher/students': 'nav.my_students',
  '/teacher/subjects': 'nav.my_subjects',
  '/admin': 'nav.admin_panel',
  '/admin/users': 'nav.users',
  '/admin/faculties': 'nav.faculties',
  '/admin/database': 'nav.database',
  '/admin/api-keys': 'nav.api_keys',
  '/admin/settings': 'nav.settings',
  '/admin/grades': 'nav.all_grades',
}

export default function Sidebar() {
  const location = useLocation()
  const { t } = useTranslation()
  const { user, logout } = useAuthStore()
  const { sidebarCollapsed, toggleSidebarCollapse } = useUIStore()

  // Choose nav based on role
  let navigation: NavItem[]
  if (isAdminRole(user?.role)) {
    navigation = adminNav
  } else if (isTeacherRole(user?.role)) {
    navigation = teacherNav
  } else {
    navigation = studentNav
  }

  // True if current path matches this item or any of its children
  const isItemActive = (item: NavItem): boolean => {
    if (item.children) {
      return item.children.some(
        (child) =>
          location.pathname === child.href ||
          location.pathname.startsWith(child.href + '/')
      )
    }
    return location.pathname === item.href || location.pathname.startsWith(item.href + '/')
  }

  const labelFor = (item: NavItem) =>
    navKeyByHref[item.href] ? t(navKeyByHref[item.href], { defaultValue: item.name }) : item.name

  return (
    <aside
      className={`fixed left-0 top-0 h-screen bg-white dark:bg-dark-100 border-r border-black dark:border-gray-800 z-40 transition-all duration-300 flex flex-col ${
        sidebarCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Logo */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-black dark:border-gray-800 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center flex-shrink-0">
            <SparklesIcon className="w-6 h-6 text-white" />
          </div>
          <AnimatePresence>
            {!sidebarCollapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                className="overflow-hidden"
              >
                <span className="text-xl font-display font-bold text-black dark:text-white whitespace-nowrap">
                  EduAI
                </span>
                <p className="text-xs text-black whitespace-nowrap">
                  {user?.role ? ROLE_LABELS[user.role] ?? user.role : ''}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <button
          onClick={toggleSidebarCollapse}
          className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-dark-200 text-gray-500"
        >
          {sidebarCollapsed ? (
            <ChevronRightIcon className="w-5 h-5" />
          ) : (
            <ChevronLeftIcon className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        <ul className="space-y-1">
          {navigation.map((item) => {
            const parentActive = isItemActive(item)
            return (
              <li key={item.href}>
                <NavLink
                  to={item.children ? item.children[0].href : item.href}
                  className={() =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group ${
                      parentActive
                        ? 'bg-black text-white dark:bg-primary-900/20 dark:text-primary-400 font-medium shadow-sm'
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-200 hover:text-black'
                    }`
                  }
                >
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  <AnimatePresence>
                    {!sidebarCollapsed && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        className="overflow-hidden whitespace-nowrap flex-1"
                      >
                        {labelFor(item)}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {item.children && !sidebarCollapsed && (
                    <motion.div
                      animate={{ rotate: parentActive ? 90 : 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <ChevronRightIcon className="w-3.5 h-3.5 opacity-60" />
                    </motion.div>
                  )}
                </NavLink>

                {/* Submenu */}
                {item.children && !sidebarCollapsed && parentActive && (
                  <motion.ul
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="ml-8 mt-1 space-y-0.5"
                  >
                    {item.children.map((child) => (
                      <li key={child.href}>
                        <NavLink
                          to={child.href}
                          end={child.href === '/smart' || child.href === '/admin'}
                          className={({ isActive }) =>
                            `flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
                              isActive
                                ? 'text-white bg-black dark:text-primary-400 font-semibold dark:bg-primary-900/20'
                                : 'text-gray-600 dark:text-gray-500 hover:text-black dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-200/50'
                            }`
                          }
                        >
                          <child.icon className="w-4 h-4 flex-shrink-0" />
                          <span>{labelFor(child)}</span>
                        </NavLink>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </li>
            )
          })}
        </ul>
      </nav>

      {/* User section */}
      <div className="border-t border-black dark:border-gray-800 p-4 flex-shrink-0">
        {user && (
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3'}`}>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center flex-shrink-0">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={user.first_name} className="w-full h-full rounded-full object-cover" />
              ) : (
                <span className="text-sm font-medium text-white">
                  {user.first_name[0]}{user.last_name[0]}
                </span>
              )}
            </div>
            <AnimatePresence>
              {!sidebarCollapsed && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  className="flex-1 min-w-0 overflow-hidden"
                >
                  <p className="text-sm font-medium text-black dark:text-white truncate">
                    {user.first_name} {user.last_name}
                  </p>
                  <p className="text-xs text-black dark:text-gray-400 truncate capitalize">{ROLE_LABELS[user.role] ?? user.role}</p>
                </motion.div>
              )}
            </AnimatePresence>
            {!sidebarCollapsed && (
              <button
                onClick={logout}
                className="p-2 rounded-lg hover:bg-white dark:hover:bg-dark-200 text-black hover:text-red-500 transition-colors"
                title={t('header.logout', { defaultValue: 'Выйти' })}
              >
                <ArrowRightOnRectangleIcon className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}
