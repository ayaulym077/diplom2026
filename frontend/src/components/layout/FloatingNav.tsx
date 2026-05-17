import { NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { isAdminRole, isTeacherRole } from '@/types'
import {
    HomeIcon,
    AcademicCapIcon,
    ChatBubbleLeftRightIcon,
    TrophyIcon,
    SparklesIcon,
    BuildingLibraryIcon,
    ChartBarIcon,
    ChatBubbleBottomCenterTextIcon,
    ClipboardDocumentListIcon,
    CalendarIcon,
    CheckBadgeIcon,
    BookOpenIcon,
    UserGroupIcon,
    NewspaperIcon,
    MegaphoneIcon,
    CpuChipIcon,
    MapIcon,
    ArrowPathIcon,
    ExclamationTriangleIcon,
    LightBulbIcon,
    CalculatorIcon,
    UsersIcon,
    KeyIcon,
    WrenchScrewdriverIcon,
    PencilSquareIcon,
    ClipboardDocumentCheckIcon,
    DocumentTextIcon,
    FireIcon,
} from '@heroicons/react/24/outline'

interface NavChild {
    name: string
    href: string
    icon: React.ComponentType<{ className?: string }>
    description: string
}

interface NavItem {
    name: string
    href: string
    icon: React.ComponentType<{ className?: string }>
    children?: NavChild[]
}

// ─── STUDENT nav ────────────────────────────────────────────────
const studentNav: NavItem[] = [
    { name: 'Главная', href: '/dashboard', icon: HomeIcon },
    {
        name: 'AI Инструменты', href: '/ai', icon: SparklesIcon,
        children: [
            { name: 'Аналитика', href: '/ai/analysis', icon: ChartBarIcon, description: 'Глубокий анализ ваших данных' },
            { name: 'AI Чат', href: '/ai/chat', icon: ChatBubbleBottomCenterTextIcon, description: 'Умный помощник для учёбы' },
            { name: 'Мой план', href: '/ai/plan', icon: ClipboardDocumentListIcon, description: 'Индивидуальный путь развития' },
        ],
    },
    {
        name: 'Обучение', href: '/education', icon: AcademicCapIcon,
        children: [
            { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon, description: 'Сетка занятий и пар' },
            { name: 'Оценки', href: '/education/grades', icon: CheckBadgeIcon, description: 'Журнал успеваемости' },
            { name: 'Посещаемость', href: '/education/attendance', icon: ClipboardDocumentListIcon, description: 'История посещений' },
            { name: 'Курсы', href: '/education/courses', icon: BookOpenIcon, description: 'Учебные материалы' },
        ],
    },
    {
        name: 'Общение', href: '/social', icon: ChatBubbleLeftRightIcon,
        children: [
            { name: 'Чаты', href: '/social/chat', icon: UserGroupIcon, description: 'Личные и групповые чаты' },
            { name: 'Посты', href: '/social/posts', icon: NewspaperIcon, description: 'Лента публикаций' },
            { name: 'Новости', href: '/social/news', icon: MegaphoneIcon, description: 'Свежие события' },
        ],
    },
    { name: 'Бонусы', href: '/bonuses', icon: TrophyIcon },
    {
        name: 'Smart', href: '/smart', icon: CpuChipIcon,
        children: [
            { name: 'Обзор', href: '/smart', icon: SparklesIcon, description: 'Сводный дашборд' },
            { name: 'Когнитивное', href: '/smart/cognitive', icon: CpuChipIcon, description: 'Детекция состояния' },
            { name: 'Граф', href: '/smart/graph', icon: MapIcon, description: 'Карта знаний' },
            { name: 'Адаптивность', href: '/smart/difficulty', icon: CalculatorIcon, description: 'Умная сложность' },
            { name: 'Интервалы', href: '/smart/repetition', icon: ArrowPathIcon, description: 'Умное повторение' },
            { name: 'Оповещения', href: '/smart/warnings', icon: ExclamationTriangleIcon, description: 'Раннее предупреждение' },
            { name: 'Рекомендации', href: '/smart/recommendations', icon: LightBulbIcon, description: 'AI Советы' },
            { name: 'Симулятор', href: '/smart/simulator', icon: CalculatorIcon, description: 'Анализ "Что если?"' },
            { name: 'Peer Matching', href: '/smart/peers', icon: UserGroupIcon, description: 'Поиск партнеров' },
            { name: 'Анти-лень', href: '/smart/streaks', icon: FireIcon, description: 'Задания и стрики' },
        ]
    },
]

// ─── TEACHER / CURATOR nav ───────────────────────────────────────
const teacherNav: NavItem[] = [
    { name: 'Главная', href: '/dashboard', icon: HomeIcon },
    {
        name: 'Мои группы', href: '/teacher', icon: UserGroupIcon,
        children: [
            { name: 'Обзор групп', href: '/teacher/groups', icon: UserGroupIcon, description: 'Студенты и успеваемость' },
            { name: 'Журнал оценок', href: '/teacher/grades', icon: PencilSquareIcon, description: 'Выставить и просмотреть оценки' },
            { name: 'Посещаемость', href: '/teacher/attendance', icon: ClipboardDocumentCheckIcon, description: 'Отметить явку на занятие' },
            { name: 'Мои студенты', href: '/teacher/students', icon: UsersIcon, description: 'Полный список с поиском' },
            { name: 'Мои предметы', href: '/teacher/subjects', icon: BookOpenIcon, description: 'Предметы которые я веду' },
        ],
    },
    {
        name: 'Учёба', href: '/education', icon: AcademicCapIcon,
        children: [
            { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon, description: 'Своё расписание занятий' },
        ],
    },
    {
        name: 'AI Инструменты', href: '/ai', icon: SparklesIcon,
        children: [
            { name: 'Анализ студентов', href: '/ai/analysis', icon: ChartBarIcon, description: 'AI аналитика успеваемости' },
            { name: 'AI Ассистент', href: '/ai/chat', icon: ChatBubbleBottomCenterTextIcon, description: 'Помощник преподавателя' },
            { name: 'План обучения', href: '/ai/plan', icon: ClipboardDocumentListIcon, description: 'Создать план для студента' },
        ],
    },
    {
        name: 'Общение', href: '/social', icon: ChatBubbleLeftRightIcon,
        children: [
            { name: 'Чаты', href: '/social/chat', icon: UserGroupIcon, description: 'Написать студентам' },
            { name: 'Лента', href: '/social/posts', icon: DocumentTextIcon, description: 'Объявления и посты' },
            { name: 'Новости', href: '/social/news', icon: NewspaperIcon, description: 'Новости университета' },
        ],
    },
]

// ─── ADMIN nav ───────────────────────────────────────────────────
const adminNav: NavItem[] = [
    {
        name: 'Главная', href: '/admin', icon: HomeIcon,
        children: [
            { name: 'Панель', href: '/admin', icon: HomeIcon, description: 'Сводная панель' },
            { name: 'Пользователи', href: '/admin/users', icon: UsersIcon, description: 'Аккаунты системы' },
            { name: 'Репорты', href: '/admin/reports', icon: ExclamationTriangleIcon, description: 'Жалобы и обращения' },
            { name: 'API & AI ключи', href: '/admin/api-keys', icon: KeyIcon, description: 'Управление ключами' },
            { name: 'Настройки', href: '/admin/settings', icon: WrenchScrewdriverIcon, description: 'Настройки системы' },
        ],
    },
    {
        name: 'Мониторинг', href: '/groups', icon: ChartBarIcon,
        children: [
            { name: 'Все группы', href: '/groups', icon: UserGroupIcon, description: 'Список всех групп' },
            { name: 'Факультеты', href: '/admin/faculties', icon: BuildingLibraryIcon, description: 'Управление факультетами' },
            { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon, description: 'Общее расписание' },
            { name: 'Все оценки', href: '/admin/grades', icon: CheckBadgeIcon, description: 'Успеваемость по всем' },
            { name: 'Посещаемость', href: '/education/attendance', icon: ClipboardDocumentListIcon, description: 'Сводная посещаемость' },
        ],
    },
    {
        name: 'AI Система', href: '/ai', icon: SparklesIcon,
        children: [
            { name: 'Аналитика', href: '/ai/analysis', icon: ChartBarIcon, description: 'AI аналитика по платформе' },
            { name: 'AI Чат', href: '/ai/chat', icon: ChatBubbleBottomCenterTextIcon, description: 'Консоль AI' },
        ],
    },
    {
        name: 'Контент', href: '/social', icon: NewspaperIcon,
        children: [
            { name: 'Чаты', href: '/social/chat', icon: UserGroupIcon, description: 'Сообщения пользователей' },
            { name: 'Лента', href: '/social/posts', icon: DocumentTextIcon, description: 'Посты платформы' },
            { name: 'Новости', href: '/social/news', icon: MegaphoneIcon, description: 'Управление новостями' },
        ],
    },
]

const navKeyByHref: Record<string, string> = {
    '/dashboard': 'nav.main',
    '/ai': 'nav.ai_tools',
    '/ai/analysis': 'nav.analysis',
    '/ai/chat': 'nav.ai_chat',
    '/ai/plan': 'nav.my_plan',
    '/education': 'nav.education',
    '/education/schedule': 'nav.schedule',
    '/education/grades': 'nav.grades',
    '/education/attendance': 'nav.attendance',
    '/education/courses': 'nav.courses',
    '/social': 'nav.communication',
    '/social/chat': 'nav.chats',
    '/social/posts': 'nav.posts',
    '/social/news': 'nav.news',
    '/bonuses': 'nav.bonuses',
    '/smart': 'nav.smart',
    '/smart/cognitive': 'nav.cognitive',
    '/smart/graph': 'nav.graph',
    '/smart/difficulty': 'nav.difficulty',
    '/smart/repetition': 'nav.repetition',
    '/smart/warnings': 'nav.warnings',
    '/smart/recommendations': 'nav.recommendations',
    '/smart/simulator': 'nav.simulator',
    '/smart/peers': 'nav.peers',
    '/smart/streaks': 'nav.streaks',
    '/teacher': 'nav.my_groups',
    '/teacher/groups': 'nav.group_overview',
    '/teacher/grades': 'nav.gradebook',
    '/teacher/attendance': 'nav.attendance',
    '/teacher/students': 'nav.my_students',
    '/teacher/subjects': 'nav.my_subjects',
    '/admin': 'nav.admin_panel',
    '/admin/users': 'nav.users',
    '/admin/reports': 'nav.reports',
    '/admin/api-keys': 'nav.api_keys',
    '/admin/settings': 'nav.settings',
    '/groups': 'nav.all_groups',
    '/admin/faculties': 'nav.faculties',
    '/admin/grades': 'nav.all_grades',
}

export default function FloatingNav() {
    const { user } = useAuthStore()
    const location = useLocation()
    const { t } = useTranslation()
    const [hoveredMenu, setHoveredMenu] = useState<string | null>(null)

    const navigation = isAdminRole(user?.role)
        ? adminNav
        : isTeacherRole(user?.role)
        ? teacherNav
        : studentNav

    const isItemActive = (item: NavItem): boolean => {
        const checkActive = (href: string) => {
            if (['/admin', '/dashboard', '/teacher', '/smart'].includes(href)) {
                return location.pathname === href
            }
            return location.pathname === href || location.pathname.startsWith(href + '/')
        }

        if (item.children) {
            return item.children.some((child) => checkActive(child.href))
        }
        return checkActive(item.href)
    }

    const labelFor = (item: { href: string; name: string }) => (
        navKeyByHref[item.href]
            ? t(navKeyByHref[item.href], { defaultValue: item.name })
            : item.name
    )

    return (
        <div className="hidden lg:flex fixed top-4 left-1/2 -translate-x-1/2 z-50">
            <nav className="bg-white dark:bg-dark-200/40 dark:backdrop-blur-2xl px-2 py-2 flex items-center gap-1 rounded-2xl animate-slide-down border border-black dark:border-white/5 shadow-sm dark:shadow-glass">
                {navigation.map((item) => {
                    const isActive = isItemActive(item)

                    return (
                        <div
                            key={item.href}
                            className="relative"
                            onMouseEnter={() => setHoveredMenu(item.name)}
                            onMouseLeave={() => setHoveredMenu(null)}
                        >
                            <NavLink
                                to={item.children ? item.children[0].href : item.href}
                                className={`relative flex items-center gap-2 px-4 py-2 rounded-xl transition-colors duration-150 font-medium text-sm ${isActive
                                        ? 'bg-black text-white dark:bg-primary-500/20 dark:text-primary-500 shadow-sm dark:shadow-inner-glow'
                                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 hover:text-black dark:hover:bg-dark-100/50'
                                    }`
                                }
                            >
                                <item.icon className="w-5 h-5 flex-shrink-0" />
                                <span className="whitespace-nowrap">{labelFor(item)}</span>
                            </NavLink>

                            <AnimatePresence>
                                {item.children && hoveredMenu === item.name && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                        transition={{ duration: 0.15, ease: "easeOut" }}
                                        className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 bg-white/90 dark:bg-dark-200/80 backdrop-blur-3xl p-2.5 sm:p-3 border border-gray-200/50 dark:border-white/10 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.2)] dark:shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] rounded-3xl z-[60] ${
                                            item.children.length > 5 ? 'w-full max-w-[480px] min-w-[400px]' : 'w-max min-w-[300px]'
                                        }`}
                                    >
                                        <div className={`grid gap-1.5 sm:gap-2 ${item.children.length > 5 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
                                            {item.children.map((child) => (
                                                <NavLink
                                                    key={child.href}
                                                    to={child.href}
                                                    end
                                                    className={({ isActive: childActive }) =>
                                                        `flex flex-col items-start px-3 py-2.5 sm:px-4 sm:py-3 rounded-[1.2rem] transition-all duration-200 group relative overflow-hidden ${childActive
                                                            ? 'bg-primary-50 dark:bg-primary-500/15 ring-1 ring-primary-200 dark:ring-primary-500/30'
                                                            : 'bg-transparent hover:bg-gray-50 hover:dark:bg-white/5'
                                                        }`
                                                    }
                                                >
                                                    {({ isActive: childActive }) => (
                                                        <>
                                                            <div className="flex items-center gap-2.5 sm:gap-3 mb-0.5">
                                                                <div className={`p-1.5 rounded-xl transition-colors ${childActive ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400' : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 group-hover:text-primary-500 group-hover:bg-primary-50 dark:group-hover:bg-primary-500/10'}`}>
                                                                    {child.icon && <child.icon className="w-4 h-4 sm:w-5 sm:h-5" />}
                                                                </div>
                                                                <span className={`text-sm tracking-tight font-bold ${childActive ? 'text-primary-700 dark:text-primary-300' : 'text-gray-700 dark:text-gray-200 group-hover:text-gray-900 group-hover:dark:text-white'}`}>{labelFor(child)}</span>
                                                            </div>
                                                            {/* Compact description: limit lines or hide if taking up too much space */}
                                                            {child.description && item.children!.length <= 8 && (
                                                                <span className={`text-[10px] sm:text-xs leading-tight ml-9 sm:ml-11 ${childActive ? 'text-primary-600/70 dark:text-primary-300/70' : 'text-gray-500 dark:text-gray-500'}`}>
                                                                    {child.description}
                                                                </span>
                                                            )}
                                                            {child.description && item.children!.length > 8 && (
                                                                <span className={`text-[9px] sm:text-[10px] leading-tight ml-[2.2rem] sm:ml-12 truncate w-full pr-2 ${childActive ? 'text-primary-600/70 dark:text-primary-300/70' : 'text-gray-500 dark:text-gray-500'}`}>
                                                                    {child.description}
                                                                </span>
                                                            )}
                                                        </>
                                                    )}
                                                </NavLink>
                                            ))}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )
                })}
            </nav>
        </div>
    )
}
