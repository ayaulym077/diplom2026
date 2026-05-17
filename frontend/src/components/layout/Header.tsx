import { useCallback, useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { useUIStore } from '@/store/uiStore'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import api from '@/services/api'
import { localizeRuntimeText } from '@/runtimeLocalization'

import {
  MagnifyingGlassIcon,
  BellIcon,
  ChevronDownIcon,
  UserIcon,
  Cog6ToothIcon,
  ArrowRightOnRectangleIcon,
  SunIcon,
  MoonIcon,
} from '@heroicons/react/24/outline'

const pageTitleKeys: Record<string, string> = {
  '/dashboard': 'header.dashboard',
  '/profile': 'header.profile',
  '/ai/analysis': 'header.ai_analysis',
  '/ai/chat': 'header.ai_chat',
  '/ai/plan': 'header.ai_plan',
  '/education/schedule': 'header.schedule',
  '/education/grades': 'header.grades',
  '/education/courses': 'header.courses',
  '/education/attendance': 'header.attendance',
  '/social/chat': 'header.chat',
  '/social/posts': 'header.posts',
  '/social/news': 'header.news',
  '/groups': 'header.groups',
  '/faculties': 'header.faculties',
  '/bonuses': 'header.bonuses',
  '/achievements': 'header.achievements',
  '/admin': 'header.admin',
  '/admin/users': 'header.users',
  '/admin/api-keys': 'header.api_keys',
  '/admin/settings': 'header.settings',
}

interface HeaderNotification {
  id: number
  title: string
  message: string
  notification_type: string
  related_url: string | null
  is_read: boolean
  created_at: string | null
}

interface NotificationsResponse {
  items: HeaderNotification[]
  unread_count: number
}

export default function Header() {
  const navigate = useNavigate()
  const location = useLocation()
  const { t, i18n } = useTranslation()
  const { user, logout } = useAuthStore()
  const { darkMode, toggleDarkMode } = useUIStore()

  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [notifications, setNotifications] = useState<HeaderNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)

  const searchRef = useRef<HTMLDivElement>(null)
  const notificationsRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)

  // Close dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearch(false)
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setShowNotifications(false)
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const currentTitle = pageTitleKeys[location.pathname]
    ? t(pageTitleKeys[location.pathname])
    : 'EduAI'

  const loadNotifications = useCallback(async () => {
    if (!user?.id) {
      setNotifications([])
      setUnreadCount(0)
      return
    }
    try {
      const data = await api.get<NotificationsResponse>('/notifications/')
      setNotifications(Array.isArray(data.items) ? data.items : [])
      setUnreadCount(Number(data.unread_count) || 0)
    } catch {
      setNotifications([])
      setUnreadCount(0)
    }
  }, [user?.id])

  useEffect(() => {
    loadNotifications()
    const timer = window.setInterval(loadNotifications, 10000)
    return () => window.clearInterval(timer)
  }, [loadNotifications])

  const formatNotificationTime = (value: string | null) => {
    if (!value) return ''
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    return new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date)
  }

  const handleNotificationClick = async (notification: HeaderNotification) => {
    try {
      if (!notification.is_read) {
        await api.post(`/notifications/${notification.id}/read`)
      }
    } catch {
      // Local navigation should still work even if the read marker fails.
    } finally {
      setShowNotifications(false)
      loadNotifications()
      if (notification.related_url) {
        navigate(notification.related_url)
      }
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/read-all')
      await loadNotifications()
    } catch {
      // Keep the dropdown usable if the network request fails.
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      // Implement search functionality
      console.log('Searching for:', searchQuery)
    }
  }

  return (
    <header className="fixed top-0 left-0 right-0 h-20 z-40 px-4 pointer-events-none">
      <div className="max-w-[1400px] mx-auto h-full flex items-center justify-between">
        {/* Left side - Title (Hidden on desktop since Nav takes focus, shown on mobile) */}
        <div className="flex items-center gap-4 pointer-events-auto mt-2 lg:hidden">
          <div className="px-4 py-2 rounded-2xl bg-white/80 dark:bg-white/5 backdrop-blur-xl border border-gray-200 dark:border-white/10 shadow-sm">
            <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white leading-none">
              {currentTitle}
            </h1>
          </div>
        </div>

        {/* Right side - Controls */}
          <div className="flex items-center gap-1 sm:gap-2 pointer-events-auto ml-auto mt-2">
          {/* Search */}
          <div ref={searchRef} className="relative">
            <button
              onClick={() => setShowSearch(!showSearch)}
              className="p-2.5 rounded-xl hover:bg-black hover:text-white dark:hover:bg-white/10 text-black dark:text-gray-300 dark:hover:text-white transition-all hover:scale-105"
            >
              <MagnifyingGlassIcon className="w-5 h-5" />
            </button>

            <AnimatePresence>
              {showSearch && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  className="absolute right-0 top-full mt-3 w-72 bg-white/95 dark:bg-dark-100/95 backdrop-blur-2xl p-3 shadow-2xl z-50 rounded-3xl border border-gray-200 dark:border-white/10"
                >
                  <form onSubmit={handleSearch}>
                    <div className="relative flex items-center bg-white dark:bg-dark-200/50 rounded-xl overflow-hidden">
                      <MagnifyingGlassIcon className="absolute left-3 w-5 h-5 text-gray-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t('header.search_placeholder')}
                        className="w-full bg-transparent border-none focus:ring-0 text-black dark:text-white pl-10 pr-4 py-2.5 outline-none text-sm placeholder-gray-500"
                        autoFocus
                      />
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Notifications */}
          <div ref={notificationsRef} className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2.5 rounded-xl hover:bg-black hover:text-white dark:hover:bg-white/10 text-black dark:text-gray-300 dark:hover:text-white transition-all hover:scale-105"
            >
              <BellIcon className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full text-[10px] font-medium text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  className="absolute right-0 top-full mt-2 w-80 bg-white/95 dark:bg-dark-100/95 backdrop-blur-2xl shadow-2xl overflow-hidden rounded-3xl border border-gray-200 dark:border-white/10 z-50"
                >
                  <div className="px-4 py-3 border-b border-gray-100 dark:border-white/5">
                    <h3 className="font-semibold text-black dark:text-white">{t('notifications.title')}</h3>
                  </div>
                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                        {t('notifications.empty')}
                      </div>
                    ) : (
                      notifications.map((notification) => {
                        const title = localizeRuntimeText(notification.title)
                        const message = localizeRuntimeText(notification.message)
                        return (
                        <button
                          type="button"
                          key={notification.id}
                          onClick={() => handleNotificationClick(notification)}
                          className={`w-full text-left px-4 py-3 hover:bg-white dark:hover:bg-dark-200 cursor-pointer transition-colors ${!notification.is_read ? 'bg-primary-50/50 dark:bg-primary-900/10' : ''
                            }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`w-2 h-2 mt-2 rounded-full flex-shrink-0 ${!notification.is_read ? 'bg-primary-500' : 'bg-gray-300'
                              }`} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-black dark:text-white">
                                {title}
                              </p>
                              <p className="text-sm text-black dark:text-gray-400 truncate">
                                {message}
                              </p>
                              <p className="text-xs text-black dark:text-gray-500 mt-1">
                                {formatNotificationTime(notification.created_at)}
                              </p>
                            </div>
                          </div>
                        </button>
                      )})
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <div className="px-4 py-3 border-t border-gray-100 dark:border-white/5">
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-sm text-primary-500 hover:text-primary-600 font-medium"
                      >
                        {t('notifications.mark_all')}
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Theme toggle */}
          <button
            onClick={toggleDarkMode}
            className="p-2.5 rounded-xl hover:bg-black hover:text-white dark:hover:bg-white/10 text-black dark:text-gray-300 dark:hover:text-white transition-all hover:scale-105"
          >
            {darkMode ? (
              <SunIcon className="w-5 h-5" />
            ) : (
              <MoonIcon className="w-5 h-5" />
            )}
          </button>

          <LanguageSwitcher />{/* User menu */}
          <div ref={userMenuRef} className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2 p-1.5 pr-3 rounded-xl hover:bg-black hover:text-white dark:hover:bg-white/10 transition-all"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center">
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.first_name}
                    className="w-full h-full rounded-lg object-cover"
                  />
                ) : (
                  <span className="text-xs font-medium text-white">
                    {user?.first_name?.[0]}{user?.last_name?.[0]}
                  </span>
                )}
              </div>
              <ChevronDownIcon className="w-4 h-4 text-gray-500" />
            </button>

            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  className="absolute right-0 top-full mt-2 w-56 bg-white/95 dark:bg-dark-100/95 backdrop-blur-2xl shadow-2xl overflow-hidden rounded-3xl border border-gray-200 dark:border-white/10 z-50"
                >
                  <div className="px-4 py-3 border-b border-gray-100 dark:border-white/5">
                    <p className="font-medium text-black dark:text-white">
                      {user?.first_name} {user?.last_name}
                    </p>
                    <p className="text-sm text-black dark:text-gray-400 truncate">
                      {user?.email}
                    </p>
                  </div>

                  <div className="py-2">
                    <button
                      onClick={() => {
                        navigate('/profile')
                        setShowUserMenu(false)
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2 text-sm text-black dark:text-gray-300 dark:hover:text-white hover:bg-white dark:hover:bg-dark-200"
                    >
                      <UserIcon className="w-5 h-5" />
                      {t('header.my_profile')}
                    </button>
                    <button
                      onClick={() => {
                        const isAdmin = user?.role && ['admin', 'super_admin', 'it_specialist'].includes(user.role)
                        navigate(isAdmin ? '/admin/settings' : '/profile')
                        setShowUserMenu(false)
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2 text-sm text-black dark:text-gray-300 dark:hover:text-white hover:bg-white dark:hover:bg-dark-200"
                    >
                      <Cog6ToothIcon className="w-5 h-5" />
                      {t('header.settings')}
                    </button>
                  </div>

                  <div className="border-t border-gray-100 dark:border-white/5 py-2">
                    <button
                      onClick={() => {
                        logout()
                        setShowUserMenu(false)
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10"
                    >
                      <ArrowRightOnRectangleIcon className="w-5 h-5" />
                      {t('header.logout')}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  )
}

