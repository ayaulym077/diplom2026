import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { isAdminRole, isTeacherRole } from '@/types'
import {
    HomeIcon,
    AcademicCapIcon,
    ChatBubbleLeftRightIcon,
    SparklesIcon,
    CpuChipIcon,
    UserGroupIcon,
    ChartBarIcon,
    CalendarIcon,
    CheckBadgeIcon,
    ClipboardDocumentListIcon,
    BookOpenIcon,
    NewspaperIcon,
    MegaphoneIcon,
    DocumentTextIcon,
    UsersIcon,
    KeyIcon,
    WrenchScrewdriverIcon,
    BuildingLibraryIcon,
    PencilSquareIcon,
    ClipboardDocumentCheckIcon,
    ChatBubbleBottomCenterTextIcon,
    XMarkIcon
} from '@heroicons/react/24/outline'

interface NavChild {
    name: string
    href: string
    icon: React.ComponentType<{ className?: string }>
}

interface NavItem {
    name: string
    href: string
    icon: React.ComponentType<{ className?: string }>
    children?: NavChild[]
}

const studentMobileNav: NavItem[] = [
    { name: 'Главная', href: '/dashboard', icon: HomeIcon },
    { 
        name: 'AI', href: '#ai', icon: SparklesIcon,
        children: [
            { name: 'AI Аналитика', href: '/ai/analysis', icon: ChartBarIcon },
            { name: 'AI Ассистент', href: '/ai/chat', icon: ChatBubbleBottomCenterTextIcon },
            { name: 'Индив. План', href: '/ai/plan', icon: ClipboardDocumentListIcon },
        ]
    },
    { name: 'Smart', href: '/smart', icon: CpuChipIcon }, // Smart is now single hub
    { 
        name: 'Учёба', href: '#education', icon: AcademicCapIcon,
        children: [
            { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon },
            { name: 'Оценки', href: '/education/grades', icon: CheckBadgeIcon },
            { name: 'Посещаемость', href: '/education/attendance', icon: ClipboardDocumentListIcon },
            { name: 'Курсы', href: '/education/courses', icon: BookOpenIcon },
        ]
    },
    { 
        name: 'Общение', href: '#social', icon: ChatBubbleLeftRightIcon,
        children: [
            { name: 'Чаты', href: '/social/chat', icon: UserGroupIcon },
            { name: 'Посты', href: '/social/posts', icon: NewspaperIcon },
            { name: 'Новости', href: '/social/news', icon: MegaphoneIcon },
        ]
    },
]

const teacherMobileNav: NavItem[] = [
    { name: 'Главная', href: '/dashboard', icon: HomeIcon },
    { 
        name: 'Группы', href: '#groups', icon: UserGroupIcon,
        children: [
            { name: 'Обзор', href: '/teacher/groups', icon: UserGroupIcon },
            { name: 'Оценки', href: '/teacher/grades', icon: PencilSquareIcon },
            { name: 'Явка', href: '/teacher/attendance', icon: ClipboardDocumentCheckIcon },
            { name: 'Студенты', href: '/teacher/students', icon: UsersIcon },
            { name: 'Предметы', href: '/teacher/subjects', icon: BookOpenIcon },
        ]
    },
    { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon },
    { 
        name: 'AI', href: '#ai', icon: SparklesIcon,
        children: [
            { name: 'Аналитика', href: '/ai/analysis', icon: ChartBarIcon },
            { name: 'Ассистент', href: '/ai/chat', icon: ChatBubbleBottomCenterTextIcon },
            { name: 'Next Level', href: '/teacher/next-level', icon: CpuChipIcon },
        ]
    },
    { 
        name: 'Общение', href: '#social', icon: ChatBubbleLeftRightIcon,
        children: [
            { name: 'Чаты', href: '/social/chat', icon: UserGroupIcon },
            { name: 'Лента', href: '/social/posts', icon: DocumentTextIcon },
        ]
    },
]

const adminMobileNav: NavItem[] = [
    { 
        name: 'Главная', href: '#admin', icon: HomeIcon,
        children: [
            { name: 'Панель', href: '/admin', icon: HomeIcon },
            { name: 'Пользователи', href: '/admin/users', icon: UsersIcon },
            { name: 'Ключи', href: '/admin/api-keys', icon: KeyIcon },
            { name: 'API', href: '/admin/settings', icon: WrenchScrewdriverIcon },
        ]
    },
    { 
        name: 'Учёба', href: '#edu', icon: AcademicCapIcon,
        children: [
            { name: 'Факультеты', href: '/admin/faculties', icon: BuildingLibraryIcon },
            { name: 'Группы', href: '/groups', icon: UserGroupIcon },
            { name: 'Оценки', href: '/admin/grades', icon: CheckBadgeIcon },
        ]
    },
    { 
        name: 'AI', href: '#ai', icon: SparklesIcon,
        children: [
            { name: 'Аналитика', href: '/ai/analysis', icon: ChartBarIcon },
            { name: 'Ассистент', href: '/ai/chat', icon: ChatBubbleBottomCenterTextIcon },
            { name: 'Next Level', href: '/admin/next-level', icon: CpuChipIcon },
        ]
    },
    { 
        name: 'Соц.', href: '#social', icon: ChatBubbleLeftRightIcon,
        children: [
            { name: 'Репорты', href: '/admin/reports', icon: ClipboardDocumentListIcon },
            { name: 'Чаты', href: '/social/chat', icon: ChatBubbleLeftRightIcon },
            { name: 'Лента', href: '/social/posts', icon: NewspaperIcon },
        ]
    },
]

const navKeyByHref: Record<string, string> = {
    '/dashboard': 'nav.main',
    '#ai': 'nav.ai_tools',
    '#education': 'nav.education',
    '#groups': 'nav.my_groups',
    '#admin': 'nav.admin_panel',
    '#edu': 'nav.learning',
    '#social': 'nav.communication',
    '/ai/analysis': 'nav.analysis',
    '/ai/chat': 'nav.ai_assistant',
    '/ai/plan': 'nav.my_plan',
    '/smart': 'nav.smart',
    '/education/schedule': 'nav.schedule',
    '/education/grades': 'nav.grades',
    '/education/attendance': 'nav.attendance',
    '/education/courses': 'nav.courses',
    '/social/chat': 'nav.chats',
    '/social/posts': 'nav.feed',
    '/social/news': 'nav.news',
    '/teacher/groups': 'nav.group_overview',
    '/teacher/grades': 'nav.gradebook',
    '/teacher/attendance': 'nav.attendance',
    '/teacher/students': 'nav.my_students',
    '/teacher/subjects': 'nav.my_subjects',
    '/teacher/next-level': 'nav.next_level_ai',
    '/admin': 'nav.dashboard',
    '/admin/users': 'nav.users',
    '/admin/api-keys': 'nav.keys',
    '/admin/settings': 'nav.api',
    '/admin/faculties': 'nav.faculties',
    '/groups': 'nav.groups',
    '/admin/grades': 'nav.grades',
    '/admin/reports': 'nav.reports',
    '/admin/next-level': 'nav.next_level_ai',
}

export default function MobileBottomNav() {
    const { user } = useAuthStore()
    const location = useLocation()
    const navigate = useNavigate()
    const { t } = useTranslation()
    const [activeDrawer, setActiveDrawer] = useState<NavItem | null>(null)

    const mobileNavigation = isAdminRole(user?.role)
        ? adminMobileNav
        : isTeacherRole(user?.role)
        ? teacherMobileNav
        : studentMobileNav

    const isItemActive = (item: NavItem | NavChild): boolean => {
        if ('children' in item && item.children) {
            return item.children.some(child => location.pathname === child.href || location.pathname.startsWith(child.href + '/'))
        }
        if (item.href === '/dashboard' || item.href === '/smart' || item.href === '/admin') {
            return location.pathname === item.href
        }
        return location.pathname === item.href || location.pathname.startsWith(item.href + '/')
    }

    const handleItemClick = (e: React.MouseEvent, item: NavItem) => {
        if (item.children) {
            e.preventDefault()
            setActiveDrawer(activeDrawer?.name === item.name ? null : item)
        } else {
            setActiveDrawer(null)
        }
    }

    const labelFor = (item: { href: string; name: string }) => (
        navKeyByHref[item.href]
            ? t(navKeyByHref[item.href], { defaultValue: item.name })
            : item.name
    )

    return (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-[90]">
            {/* Overlay for drawer */}
            <AnimatePresence>
                {activeDrawer && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setActiveDrawer(null)}
                        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[-2]"
                    />
                )}
            </AnimatePresence>

            {/* Bottom Sheet Drawer */}
            <AnimatePresence>
                {activeDrawer && (
                    <motion.div
                        initial={{ y: 50, opacity: 0, scale: 0.95 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: 50, opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="absolute bottom-full left-0 right-0 mb-4 bg-white/95 dark:bg-dark-100/95 backdrop-blur-3xl border border-gray-200 dark:border-white/10 shadow-2xl rounded-[2rem] p-6 z-[-1] overflow-hidden"
                    >
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
                                <activeDrawer.icon className="w-6 h-6 text-primary-500" />
                                {labelFor(activeDrawer)}
                            </h3>
                            <button onClick={() => setActiveDrawer(null)} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors">
                                <XMarkIcon className="w-6 h-6 text-gray-500" />
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            {activeDrawer.children?.map(child => (
                                <button
                                    key={child.href}
                                    onClick={() => {
                                        navigate(child.href)
                                        setActiveDrawer(null)
                                    }}
                                    className={`flex items-center gap-3 p-4 rounded-2xl transition-all ${isItemActive(child)
                                        ? 'bg-black text-white dark:bg-primary-500/20 dark:text-primary-400 border border-black dark:border-primary-500/30 shadow-md'
                                        : 'bg-gray-50 dark:bg-dark-200/50 text-gray-700 dark:text-gray-300 border border-transparent hover:border-gray-200 dark:hover:border-white/10 active:scale-95'
                                    }`}
                                >
                                    <child.icon className="w-5 h-5" />
                                    <span className="font-semibold text-sm">{labelFor(child)}</span>
                                </button>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Main Bottom Nav Dock */}
            <nav className="bg-white/90 dark:bg-dark-100/90 backdrop-blur-2xl border border-gray-200 dark:border-white/10 shadow-2xl px-2 py-2 flex items-center justify-between rounded-3xl pb-safe">
                {mobileNavigation.map((item) => {
                    const isActive = isItemActive(item)
                    const isDrawerOpen = activeDrawer?.name === item.name

                    return (
                        <NavLink
                            key={item.href}
                            to={item.href}
                            onClick={(e) => handleItemClick(e, item)}
                            className={() =>
                                `relative flex flex-col items-center justify-center w-14 h-14 sm:w-16 sm:h-12 rounded-xl transition-colors ${isActive || isDrawerOpen
                                    ? 'text-white dark:text-primary-500'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white'
                                }`
                            }
                        >
                            <item.icon className={`w-6 h-6 transition-transform duration-300 ${(isActive || isDrawerOpen) ? 'scale-110' : ''}`} />
                            <span className="text-[10px] mt-1 font-medium">{labelFor(item)}</span>
                            {(isActive || isDrawerOpen) && (
                                <motion.div
                                    layoutId="mobile-active-indicator"
                                    className="absolute inset-0 bg-black dark:bg-primary-500/20 rounded-xl -z-10 shadow-sm"
                                />
                            )}
                        </NavLink>
                    )
                })}
            </nav>
        </div>
    )
}
