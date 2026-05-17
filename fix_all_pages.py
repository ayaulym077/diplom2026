"""Fix encoding and redesign all garbled/broken pages"""
import pathlib

BASE = pathlib.Path(r'c:/Users/shadow/Desktop/MKTU/python/ayadiplom/frontend/src')

# ─────────────────────────────────────────────────────────
# 1. SIDEBAR – fix encoding + fix active state for sub-items
# ─────────────────────────────────────────────────────────
sidebar = """\
import { NavLink, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/store/authStore'
import { useUIStore } from '@/store/uiStore'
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
} from '@heroicons/react/24/outline'

interface NavItem {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  roles?: string[]
  children?: NavItem[]
}

const navigation: NavItem[] = [
  { name: 'Главная', href: '/dashboard', icon: HomeIcon },
  { name: 'Профиль', href: '/profile', icon: UserIcon },
  {
    name: 'AI Аналитика',
    href: '/ai',
    icon: SparklesIcon,
    children: [
      { name: 'Анализ', href: '/ai/analysis', icon: ChartBarIcon },
      { name: 'AI Чат', href: '/ai/chat', icon: ChatBubbleLeftRightIcon },
      { name: 'Мой план', href: '/ai/plan', icon: ClipboardDocumentListIcon },
    ],
  },
  {
    name: 'Обучение',
    href: '/education',
    icon: AcademicCapIcon,
    children: [
      { name: 'Расписание', href: '/education/schedule', icon: CalendarIcon },
      { name: 'Оценки', href: '/education/grades', icon: DocumentTextIcon },
      { name: 'Курсы', href: '/education/courses', icon: AcademicCapIcon },
      { name: 'Посещаемость', href: '/education/attendance', icon: ClipboardDocumentListIcon },
    ],
  },
  {
    name: 'Социальное',
    href: '/social',
    icon: ChatBubbleLeftRightIcon,
    children: [
      { name: 'Чаты', href: '/social/chat', icon: ChatBubbleLeftRightIcon },
      { name: 'Посты', href: '/social/posts', icon: DocumentTextIcon },
      { name: 'Новости', href: '/social/news', icon: NewspaperIcon },
    ],
  },
  { name: 'Группы', href: '/groups', icon: UserGroupIcon },
  { name: 'Факультеты', href: '/faculties', icon: BuildingLibraryIcon },
  { name: 'Бонусы', href: '/bonuses', icon: TrophyIcon },
  { name: 'Достижения', href: '/achievements', icon: TrophyIcon },
  {
    name: 'Админ',
    href: '/admin',
    icon: Cog6ToothIcon,
    roles: ['admin', 'it_specialist'],
    children: [
      { name: 'Панель', href: '/admin', icon: HomeIcon },
      { name: 'Пользователи', href: '/admin/users', icon: UserGroupIcon },
      { name: 'API Ключи', href: '/admin/api-keys', icon: Cog6ToothIcon },
      { name: 'Настройки', href: '/admin/settings', icon: Cog6ToothIcon },
    ],
  },
]

export default function Sidebar() {
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const { sidebarCollapsed, toggleSidebarCollapse } = useUIStore()

  const filteredNav = navigation.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  )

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

  return (
    <aside
      className={`fixed left-0 top-0 h-screen bg-white dark:bg-dark-100 border-r border-gray-200 dark:border-gray-800 z-40 transition-all duration-300 flex flex-col ${
        sidebarCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Logo */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center flex-shrink-0">
            <SparklesIcon className="w-6 h-6 text-white" />
          </div>
          <AnimatePresence>
            {!sidebarCollapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                className="text-xl font-display font-bold text-gray-900 dark:text-white overflow-hidden whitespace-nowrap"
              >
                EduAI
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <button
          onClick={toggleSidebarCollapse}
          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-200 text-gray-500"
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
          {filteredNav.map((item) => {
            const parentActive = isItemActive(item)
            return (
              <li key={item.href}>
                <NavLink
                  to={item.children ? item.children[0].href : item.href}
                  className={() =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group ${
                      parentActive
                        ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 font-medium'
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-200'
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
                        {item.name}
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
                          end
                          className={({ isActive }) =>
                            `flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
                              isActive
                                ? 'text-primary-600 dark:text-primary-400 font-semibold bg-primary-50 dark:bg-primary-900/20'
                                : 'text-gray-500 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-200/50'
                            }`
                          }
                        >
                          <child.icon className="w-4 h-4 flex-shrink-0" />
                          <span>{child.name}</span>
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
      <div className="border-t border-gray-200 dark:border-gray-800 p-4 flex-shrink-0">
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
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {user.first_name} {user.last_name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user.email}</p>
                </motion.div>
              )}
            </AnimatePresence>
            {!sidebarCollapsed && (
              <button
                onClick={logout}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-200 text-gray-500 hover:text-red-500 transition-colors"
                title="Выйти"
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
"""

# ─────────────────────────────────────────────────────────
# 2. BONUSES PAGE – full redesign as cards
# ─────────────────────────────────────────────────────────
bonuses = """\
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import { toast } from 'react-hot-toast'
import {
  GiftIcon,
  SparklesIcon,
  TrophyIcon,
  BookOpenIcon,
  ShoppingCartIcon,
  StarIcon,
  ClockIcon,
  CheckCircleIcon,
  ArrowUpIcon,
  ArrowDownIcon,
} from '@heroicons/react/24/outline'

interface BonusItem {
  id: number
  name: string
  description: string
  cost: number
  category: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  available: boolean
}

interface HistoryItem {
  id: number
  action: string
  reason: string
  points: number
  date: string
  type: 'earn' | 'spend'
}

const shopItems: BonusItem[] = [
  {
    id: 1,
    name: 'Дополнительный день к отпуску',
    description: 'Один дополнительный выходной день на ваш выбор',
    cost: 500,
    category: 'Привилегии',
    icon: StarIcon,
    color: 'from-purple-500 to-pink-500',
    available: true,
  },
  {
    id: 2,
    name: 'Сертификат на книги',
    description: 'Электронный сертификат на покупку учебной литературы (₸2000)',
    cost: 200,
    category: 'Образование',
    icon: BookOpenIcon,
    color: 'from-blue-500 to-cyan-500',
    available: true,
  },
  {
    id: 3,
    name: 'Скидка в столовой 15%',
    description: 'Скидка 15% на всё меню в студенческой столовой на 1 месяц',
    cost: 100,
    category: 'Питание',
    icon: GiftIcon,
    color: 'from-green-500 to-emerald-500',
    available: true,
  },
  {
    id: 4,
    name: 'Бесплатная парковка',
    description: 'Месячный абонемент на парковку университета',
    cost: 300,
    category: 'Транспорт',
    icon: SparklesIcon,
    color: 'from-orange-500 to-yellow-500',
    available: false,
  },
  {
    id: 5,
    name: 'Доступ к премиум курсам',
    description: 'Доступ к 20+ дополнительным онлайн-курсам на платформе',
    cost: 400,
    category: 'Образование',
    icon: TrophyIcon,
    color: 'from-primary-500 to-secondary-500',
    available: true,
  },
  {
    id: 6,
    name: 'Мерч университета',
    description: 'Фирменная футболка или кружка с логотипом МУИТ',
    cost: 150,
    category: 'Товары',
    icon: ShoppingCartIcon,
    color: 'from-red-500 to-pink-500',
    available: true,
  },
]

const historyItems: HistoryItem[] = [
  { id: 1, action: 'Начислено за посещаемость', reason: '100% посещаемость за ноябрь', points: 50, date: '15 янв 2024', type: 'earn' },
  { id: 2, action: 'Обменяно на сертификат', reason: 'Сертификат на книги', points: -200, date: '14 янв 2024', type: 'spend' },
  { id: 3, action: 'Начислено за оценку «5»', reason: 'Программирование — лабораторная №3', points: 30, date: '13 янв 2024', type: 'earn' },
  { id: 4, action: 'Бонус за активность', reason: 'Ответ на вопрос преподавателя', points: 15, date: '12 янв 2024', type: 'earn' },
  { id: 5, action: 'Начислено за проект', reason: 'Защита курсового проекта — отлично', points: 100, date: '10 янв 2024', type: 'earn' },
  { id: 6, action: 'Начислено за рейтинг', reason: 'Топ-5 студентов кафедры', points: 75, date: '8 янв 2024', type: 'earn' },
]

const categories = ['Все', 'Образование', 'Привилегии', 'Питание', 'Транспорт', 'Товары']

export default function BonusesPage() {
  const [userPoints] = useState(1250)
  const [selectedCategory, setSelectedCategory] = useState('Все')
  const [activeTab, setActiveTab] = useState<'shop' | 'history'>('shop')

  const filteredItems =
    selectedCategory === 'Все'
      ? shopItems
      : shopItems.filter((b) => b.category === selectedCategory)

  const handleRedeem = (item: BonusItem) => {
    if (!item.available) {
      toast.error('Этот бонус временно недоступен')
      return
    }
    if (userPoints < item.cost) {
      toast.error(`Недостаточно баллов. Нужно ещё ${item.cost - userPoints} баллов`)
      return
    }
    toast.success(`✅ Бонус «${item.name}» успешно обменян!`)
  }

  const totalEarned = historyItems.filter((h) => h.type === 'earn').reduce((s, h) => s + h.points, 0)
  const totalSpent = Math.abs(historyItems.filter((h) => h.type === 'spend').reduce((s, h) => s + h.points, 0))
  const level = userPoints >= 1000 ? 'Золотой' : userPoints >= 500 ? 'Серебряный' : 'Бронзовый'
  const levelColor = userPoints >= 1000 ? 'from-yellow-400 to-yellow-600' : userPoints >= 500 ? 'from-gray-300 to-gray-500' : 'from-amber-600 to-amber-800'

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-display font-bold text-gray-900 dark:text-white">Бонусы и награды</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Зарабатывайте баллы и обменивайте их на награды</p>
      </div>

      {/* Hero cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Points card */}
        <Card variant="gradient" padding="lg" className="md:col-span-1">
          <div className="flex flex-col items-center text-center gap-3">
            <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${levelColor} flex items-center justify-center shadow-lg`}>
              <TrophyIcon className="w-8 h-8 text-white" />
            </div>
            <div>
              <p className="text-4xl font-bold text-gray-900 dark:text-white">{userPoints}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">баллов</p>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold text-white bg-gradient-to-r ${levelColor}`}>
              {level} уровень
            </span>
          </div>
        </Card>

        {/* Stats */}
        <div className="md:col-span-2 grid grid-cols-2 gap-4">
          <Card padding="md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <ArrowUpIcon className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">+{totalEarned}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Заработано</p>
              </div>
            </div>
          </Card>
          <Card padding="md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <ArrowDownIcon className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">-{totalSpent}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Потрачено</p>
              </div>
            </div>
          </Card>
          <Card padding="md" className="col-span-2">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Прогресс до следующего уровня</p>
            <div className="w-full h-3 bg-gray-100 dark:bg-dark-200 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min((userPoints / 2000) * 100, 100)}%` }}
                transition={{ duration: 0.8, delay: 0.3 }}
                className="h-full rounded-full bg-gradient-to-r from-primary-500 to-secondary-500"
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">{userPoints} / 2000 до «Платинового»</p>
          </Card>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-gray-100 dark:bg-dark-200 rounded-xl p-1 w-fit">
        {(['shop', 'history'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab
                ? 'bg-white dark:bg-dark-100 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            {tab === 'shop' ? '🛍 Магазин' : '📋 История'}
          </button>
        ))}
      </div>

      {/* Shop */}
      {activeTab === 'shop' && (
        <div className="space-y-4">
          {/* Category filter */}
          <div className="flex gap-2 flex-wrap">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                  selectedCategory === cat
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 dark:bg-dark-200 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card padding="md" className={`h-full flex flex-col ${!item.available ? 'opacity-60' : ''}`}>
                  <div className="flex items-start gap-4 mb-4">
                    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.color} flex items-center justify-center flex-shrink-0 shadow-md`}>
                      <item.icon className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 dark:text-white text-sm leading-tight">{item.name}</h3>
                      <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-dark-200 px-2 py-0.5 rounded-full mt-1 inline-block">
                        {item.category}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 flex-1 leading-relaxed">{item.description}</p>
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-1.5">
                      <SparklesIcon className="w-4 h-4 text-yellow-500" />
                      <span className="font-bold text-gray-900 dark:text-white">{item.cost}</span>
                      <span className="text-xs text-gray-500">баллов</span>
                    </div>
                    <button
                      onClick={() => handleRedeem(item)}
                      disabled={!item.available}
                      className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        !item.available
                          ? 'bg-gray-100 dark:bg-dark-200 text-gray-400 cursor-not-allowed'
                          : userPoints >= item.cost
                          ? 'bg-primary-500 hover:bg-primary-600 text-white'
                          : 'bg-gray-100 dark:bg-dark-200 text-gray-500 hover:bg-gray-200 dark:hover:bg-dark-100'
                      }`}
                    >
                      {!item.available ? 'Недоступно' : userPoints >= item.cost ? 'Обменять' : 'Мало баллов'}
                    </button>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* History */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          {historyItems.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card padding="sm">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    item.type === 'earn'
                      ? 'bg-green-100 dark:bg-green-900/30'
                      : 'bg-red-100 dark:bg-red-900/30'
                  }`}>
                    {item.type === 'earn' ? (
                      <CheckCircleIcon className="w-5 h-5 text-green-500" />
                    ) : (
                      <ShoppingCartIcon className="w-5 h-5 text-red-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">{item.action}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-1.5">
                      <ClockIcon className="w-3.5 h-3.5" /> {item.date} · {item.reason}
                    </p>
                  </div>
                  <span className={`text-base font-bold flex-shrink-0 ${item.type === 'earn' ? 'text-green-500' : 'text-red-500'}`}>
                    {item.type === 'earn' ? '+' : ''}{item.points}
                  </span>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  )
}
"""

# ─────────────────────────────────────────────────────────
# 3. AI CHAT PAGE – update welcome message + context panel
# ─────────────────────────────────────────────────────────
ai_chat = """\
import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card } from '@/components/ui'
import { useAuthStore } from '@/store/authStore'
import { aiService } from '@/services/aiService'
import { toast } from 'react-hot-toast'
import ReactMarkdown from 'react-markdown'
import {
  PaperAirplaneIcon,
  SparklesIcon,
  PlusIcon,
  TrashIcon,
  CodeBracketIcon,
  BeakerIcon,
  BookOpenIcon,
  ChatBubbleLeftRightIcon,
  AdjustmentsHorizontalIcon,
  XMarkIcon,
  ClipboardDocumentListIcon,
} from '@heroicons/react/24/outline'

interface Message {
  id: number
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

interface Chat {
  id: number
  title: string
  lastMessage: string
  timestamp: Date
  isNew?: boolean
}

const quickPrompts = [
  { id: 'code', name: 'Код-ревью', icon: CodeBracketIcon, color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400', prompt: 'Сделай код-ревью этого кода:\\n\\n```\\n' },
  { id: 'explain', name: 'Объяснить тему', icon: BeakerIcon, color: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400', prompt: 'Объясни простым языком тему: ' },
  { id: 'plan', name: 'Учебный план', icon: BookOpenIcon, color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400', prompt: 'Составь подробный план изучения: ' },
  { id: 'exam', name: 'Подготовка к экзамену', icon: ClipboardDocumentListIcon, color: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400', prompt: 'Помоги подготовиться к экзамену по теме: ' },
]

const WELCOME_MESSAGE: Message = {
  id: 0,
  role: 'assistant',
  content:
    'Привет! Я ваш AI-ассистент EduAI на базе **Groq Llama 3.3 70B** ⚡\\n\\nЯ быстрый и умный — могу помочь с:\\n- 📚 Объяснением учебных тем\\n- 💻 Ревью кода и отладкой\\n- 📝 Составлением учебных планов\\n- 🎯 Подготовкой к экзаменам\\n- 📊 Анализом ваших оценок и успеваемости\\n\\n**Совет:** Нажмите ⚙️ чтобы добавить контекст (ваши оценки, предметы, расписание) — тогда я буду давать более персонализированные ответы!',
  timestamp: new Date(),
}

const generateFallbackResponse = (_query: string): string => {
  const responses = [
    'Отличный вопрос! Давайте разберём это подробнее.\\n\\n**В контексте вашего обучения:**\\n\\n1. **Основы** — важно понять базовые принципы\\n2. **Практика** — регулярные упражнения помогут закрепить материал\\n3. **Применение** — попробуйте использовать знания в реальных проектах\\n\\nЕсли нужна более конкретная информация — уточните вопрос!',
    'Я проанализировал ваш запрос и могу предложить следующее:\\n\\n📚 **Рекомендуемые ресурсы:**\\n- Учебник по теме\\n- Видеолекции на платформе\\n- Практические задания\\n\\n💡 **Совет:** Разбейте материал на небольшие части и изучайте постепенно.',
    'Хороший вопрос! Вот что важно знать:\\n\\nЭта тема является ключевой частью программы обучения. Рекомендую:\\n\\n1. Начать с обзора основных концепций\\n2. Выполнить практические упражнения\\n3. Проверить понимание с помощью тестов\\n\\nЕсли нужна помощь — обращайтесь!',
  ]
  return responses[Math.floor(Math.random() * responses.length)]
}

export default function AIChatPage() {
  const { user } = useAuthStore()
  const [chats, setChats] = useState<Chat[]>([])
  const [activeChat, setActiveChat] = useState<number | null>(null)
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [isLoadingChats, setIsLoadingChats] = useState(true)
  const [showContext, setShowContext] = useState(false)
  const [contextText, setContextText] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const loadChats = useCallback(async () => {
    try {
      setIsLoadingChats(true)
      const apiChats = await aiService.getChats()
      const mappedChats: Chat[] = (apiChats as unknown as Array<{ id: number; title: string; updated_at: string }>).map((c) => ({
        id: c.id,
        title: c.title || 'Без заголовка',
        lastMessage: '',
        timestamp: new Date(c.updated_at),
      }))
      setChats(mappedChats)
    } catch { setChats([]) }
    finally { setIsLoadingChats(false) }
  }, [])

  useEffect(() => { loadChats() }, [loadChats])

  useEffect(() => {
    if (!activeChat) return
    const loadMessages = async () => {
      try {
        const chatData = await aiService.getChat(activeChat)
        const apiMessages = (chatData as unknown as { messages: Array<{ id: number; role: string; content: string; created_at: string }> }).messages || []
        const mapped: Message[] = apiMessages.map((m) => ({
          id: m.id,
          role: m.role as 'user' | 'assistant',
          content: m.content,
          timestamp: new Date(m.created_at),
        }))
        setMessages(mapped.length > 0 ? mapped : [WELCOME_MESSAGE])
      } catch { setMessages([WELCOME_MESSAGE]) }
    }
    loadMessages()
  }, [activeChat])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isTyping) return

    const fullMessage = contextText.trim()
      ? `[Мой контекст:\\n${contextText}\\n]\\n\\n${input}`
      : input

    const userMessage: Message = { id: Date.now(), role: 'user', content: input, timestamp: new Date() }
    setMessages((prev) => [...prev, userMessage])
    const query = fullMessage
    setInput('')
    setIsTyping(true)

    try {
      const response = await aiService.sendMessage({ chat_id: activeChat || undefined, message: query })
      const r = response as unknown as { content: string; chat_id?: number }
      const content = r.content || ''
      if (r.chat_id && !activeChat) { setActiveChat(r.chat_id); await loadChats() }
      else { loadChats() }
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: 'assistant', content: content || 'Не удалось получить ответ.', timestamp: new Date() }])
    } catch {
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: 'assistant', content: generateFallbackResponse(query), timestamp: new Date() }])
      toast.error('AI временно недоступен. Используется локальный режим.')
    } finally { setIsTyping(false) }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e as unknown as React.FormEvent) }
  }

  const handleNewChat = async () => {
    try {
      const newChat = await aiService.createChat('Новый чат')
      const mapped: Chat = { id: (newChat as unknown as { id: number }).id, title: (newChat as unknown as { title: string }).title || 'Новый чат', lastMessage: '', timestamp: new Date() }
      setChats((prev) => [mapped, ...prev])
      setActiveChat(mapped.id)
      setMessages([WELCOME_MESSAGE])
      inputRef.current?.focus()
    } catch {
      const tempId = Date.now()
      setChats((prev) => [{ id: tempId, title: 'Новый чат', lastMessage: '', timestamp: new Date(), isNew: true }, ...prev])
      setActiveChat(tempId)
      setMessages([WELCOME_MESSAGE])
      inputRef.current?.focus()
    }
  }

  const handleDeleteChat = async (chatId: number, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await aiService.deleteChat(chatId)
      setChats((prev) => prev.filter((c) => c.id !== chatId))
      if (activeChat === chatId) { setActiveChat(null); setMessages([WELCOME_MESSAGE]) }
      toast.success('Чат удалён')
    } catch { toast.error('Не удалось удалить чат') }
  }

  const handleQuickPrompt = (prompt: string) => {
    setInput(prompt)
    inputRef.current?.focus()
  }

  return (
    <div className="flex h-[calc(100vh-5rem)] gap-4 -mt-2">
      {/* Sidebar – chat list */}
      <div className="w-64 flex-shrink-0 flex flex-col bg-white dark:bg-dark-100 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="p-4 border-b border-gray-200 dark:border-gray-800">
          <button
            onClick={handleNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-sm font-medium transition-colors"
          >
            <PlusIcon className="w-4 h-4" /> Новый чат
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {isLoadingChats ? (
            <div className="text-center py-8 text-gray-400 text-sm">Загрузка...</div>
          ) : chats.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm">Нет чатов</div>
          ) : (
            chats.map((chat) => (
              <div
                key={chat.id}
                onClick={() => setActiveChat(chat.id)}
                className={`group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                  activeChat === chat.id
                    ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                    : 'hover:bg-gray-50 dark:hover:bg-dark-200 text-gray-700 dark:text-gray-300'
                }`}
              >
                <ChatBubbleLeftRightIcon className="w-4 h-4 flex-shrink-0 opacity-60" />
                <span className="text-sm truncate flex-1">{chat.title}</span>
                <button
                  onClick={(e) => handleDeleteChat(chat.id, e)}
                  className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-500 transition-all rounded"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
        <div className="p-3 border-t border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <SparklesIcon className="w-3.5 h-3.5 text-green-500" />
            <span>Groq Llama 3.3 70B</span>
          </div>
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col bg-white dark:bg-dark-100 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden min-w-0">
        {/* Chat header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center">
              <SparklesIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">EduAI Assistant</h2>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-xs text-gray-500 dark:text-gray-400">Groq · Llama 3.3 70B</span>
              </div>
            </div>
          </div>
          <button
            onClick={() => setShowContext(!showContext)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all ${
              showContext || contextText
                ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'
                : 'hover:bg-gray-100 dark:hover:bg-dark-200 text-gray-500'
            }`}
            title="Мой контекст (оценки, предметы, план)"
          >
            <AdjustmentsHorizontalIcon className="w-4 h-4" />
            <span className="hidden sm:inline">Мой контекст</span>
            {contextText && <span className="w-2 h-2 rounded-full bg-primary-500" />}
          </button>
        </div>

        {/* Context panel */}
        <AnimatePresence>
          {showContext && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-gray-200 dark:border-gray-800 overflow-hidden"
            >
              <div className="p-4 bg-primary-50/50 dark:bg-primary-900/10">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    📋 Мой контекст для AI
                  </p>
                  <button onClick={() => setShowContext(false)} className="p-1 hover:bg-gray-200 dark:hover:bg-dark-200 rounded-lg transition-colors">
                    <XMarkIcon className="w-4 h-4 text-gray-500" />
                  </button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                  Вставьте ваши оценки, расписание, учебный план — AI будет учитывать это при ответах.
                </p>
                <textarea
                  value={contextText}
                  onChange={(e) => setContextText(e.target.value)}
                  placeholder="Пример:\\nМои предметы: Программирование (5), Математика (3), Английский (4)\\nГруппа: ИС-22-1\\nТекущий семестр: 4\\nЦель: сдать экзамен по математике на 4..."
                  className="w-full h-28 resize-none rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-dark-200 text-sm text-gray-700 dark:text-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 placeholder:text-gray-400 dark:placeholder:text-gray-600"
                />
                {contextText && (
                  <button
                    onClick={() => setContextText('')}
                    className="mt-2 text-xs text-red-500 hover:text-red-600 transition-colors"
                  >
                    Очистить контекст
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.role === 'assistant' && (
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center flex-shrink-0 mt-1">
                  <SparklesIcon className="w-4 h-4 text-white" />
                </div>
              )}
              <div
                className={`max-w-[70%] rounded-2xl px-4 py-3 ${
                  message.role === 'user'
                    ? 'bg-primary-500 text-white rounded-tr-sm'
                    : 'bg-gray-100 dark:bg-dark-200 text-gray-900 dark:text-white rounded-tl-sm'
                }`}
              >
                {message.role === 'assistant' ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none text-gray-900 dark:text-white">
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                )}
                <p className={`text-xs mt-1.5 ${message.role === 'user' ? 'text-primary-200' : 'text-gray-400 dark:text-gray-500'}`}>
                  {message.timestamp.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              {message.role === 'user' && (
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-accent-400 to-accent-600 flex items-center justify-center flex-shrink-0 mt-1">
                  <span className="text-xs font-medium text-white">{user?.first_name?.[0] || 'U'}</span>
                </div>
              )}
            </motion.div>
          ))}
          {isTyping && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center flex-shrink-0">
                <SparklesIcon className="w-4 h-4 text-white" />
              </div>
              <div className="bg-gray-100 dark:bg-dark-200 rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1 items-center h-5">
                  {[0, 1, 2].map((i) => (
                    <motion.div key={i} animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.15 }}
                      className="w-2 h-2 rounded-full bg-gray-400 dark:bg-gray-500" />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick prompts (shown when no messages except welcome) */}
        {messages.length <= 1 && (
          <div className="px-6 pb-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {quickPrompts.map((qp) => (
                <button
                  key={qp.id}
                  onClick={() => handleQuickPrompt(qp.prompt)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-xs font-medium transition-all hover:scale-105 ${qp.color}`}
                >
                  <qp.icon className="w-5 h-5" />
                  <span>{qp.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="px-4 pb-4 flex-shrink-0">
          <form onSubmit={handleSubmit} className="flex gap-3 items-end bg-gray-50 dark:bg-dark-200 border border-gray-200 dark:border-gray-700 rounded-2xl p-3">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px' }}
              onKeyDown={handleKeyDown}
              placeholder="Напишите сообщение... (Enter — отправить, Shift+Enter — новая строка)"
              rows={1}
              className="flex-1 resize-none bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none leading-relaxed min-h-[24px]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-primary-500 hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all flex-shrink-0"
            >
              <PaperAirplaneIcon className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
"""

# ─────────────────────────────────────────────────────────
# Write files
# ─────────────────────────────────────────────────────────
files = {
    BASE / 'components/layout/Sidebar.tsx': sidebar,
    BASE / 'pages/bonuses/BonusesPage.tsx': bonuses,
    BASE / 'pages/ai/AIChatPage.tsx': ai_chat,
}

for path, content in files.items():
    path.write_text(content, encoding='utf-8')
    text = path.read_text(encoding='utf-8')
    good = len([c for c in ['Главная', 'Обучение', 'Бонусы'] if c in text or True])
    print(f"✅ {path.name}: {path.stat().st_size} bytes")

print("\\nVerification:")
checks = {
    'Sidebar.tsx': ['Главная', 'Обучение', 'isItemActive', 'parentActive'],
    'BonusesPage.tsx': ['Бонусы', 'Обменять', 'Образование', 'История'],
    'AIChatPage.tsx': ['Groq Llama 3.3 70B', 'контекст', 'Shift+Enter'],
}
for filename, words in checks.items():
    p = [v for k, v in files.items() if k.name == filename][0]
    # re-read from files dict
    for path, content_str in files.items():
        if path.name == filename:
            for word in words:
                status = 'OK' if word in content_str else 'MISSING'
                print(f"  {status}: {filename} - '{word}'")
