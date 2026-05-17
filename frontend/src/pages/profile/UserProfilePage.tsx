import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import api from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import {
  UserIcon,
  ArrowLeftIcon,
  ChatBubbleLeftRightIcon,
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
}

interface UserData {
  id: number
  email: string
  first_name: string
  last_name: string
  role: string
  is_active: boolean
  created_at: string
}

export default function UserProfilePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user: currentUser } = useAuthStore()
  const [user, setUser] = useState<UserData | null>(null)
  const [loading, setLoading] = useState(true)
  const [startingChat, setStartingChat] = useState(false)

  useEffect(() => {
    if (!id) return
    if (currentUser?.id === Number(id)) {
      navigate('/profile', { replace: true })
      return
    }

    setLoading(true)
    const fetchUser = async () => {
      try {
        // Try getting full public info or search api
        const data = await api.get<{ items: UserData[] }>(`/users/?search=${id}&limit=1`)
        const found = data.items?.find(u => u.id === Number(id))
        if (found) {
          setUser(found)
        } else {
          // Fallback direct fetch if the ID doesn't show in search
          const directData = await api.get<UserData>(`/users/${id}`)
          setUser(directData)
        }
      } catch (err) {
        toast.error('Не удалось загрузить профиль пользователя')
      } finally {
        setLoading(false)
      }
    }
    fetchUser()
  }, [id, currentUser, navigate])

  const handleMessage = async () => {
    if (!user) return
    setStartingChat(true)
    try {
      // Logic from ChatPage to start a private chat
      await api.post<{ id: number }>('/chat/', { user_id: user.id })
      navigate('/social/chat') // Navigate to Chat page, it will load the active chats
    } catch {
      toast.error('Не удалось начать чат')
    } finally {
      setStartingChat(false)
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
    </div>
  )

  if (!user) return (
    <div className="text-center py-20 text-gray-500 bg-white/50 dark:bg-dark-100/50 backdrop-blur-xl rounded-[2rem] max-w-2xl mx-auto shadow-glass">
      <UserIcon className="w-16 h-16 mx-auto mb-4 opacity-30 text-primary-500" />
      <p className="text-lg font-medium">Пользователь не найден</p>
      <button onClick={() => navigate(-1)} className="mt-6 text-primary-500 hover:text-primary-600 transition-colors bg-white dark:bg-dark-200 px-6 py-2.5 rounded-xl shadow-md font-semibold">
        Вернуться назад
      </button>
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-3xl mx-auto pb-10">
      {/* Back Button */}
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-primary-500 bg-white/70 dark:bg-dark-100/70 backdrop-blur-md px-4 py-2.5 rounded-xl shadow-sm transition-all hover:shadow-md w-fit">
        <ArrowLeftIcon className="w-4.5 h-4.5" /> Назад
      </button>

      {/* Profile Card */}
      <div className="bg-white/70 dark:bg-dark-100/70 backdrop-blur-3xl border border-white/60 dark:border-white/10 rounded-[2.5rem] p-8 sm:p-12 shadow-[0_8px_40px_rgba(0,0,0,0.06)] dark:shadow-[0_8px_40px_rgba(0,0,0,0.4)] relative overflow-hidden group">

        {/* Decorative Glow elements */}
        <div className="absolute -top-20 -right-20 w-64 h-64 bg-primary-500/10 blur-[80px] rounded-full pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-accent-500/10 blur-[80px] rounded-full pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center sm:flex-row sm:items-start gap-8">

          {/* Avatar Area */}
          <div className="flex flex-col items-center">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1, type: "spring", stiffness: 150 }}
              className="w-32 h-32 sm:w-40 sm:h-40 rounded-[2.5rem] bg-gradient-to-br from-primary-400 to-secondary-500 flex items-center justify-center text-white text-5xl font-extrabold shadow-[0_10px_30px_rgba(0,0,0,0.15)] ring-4 ring-white dark:ring-dark-100"
            >
              {user.first_name?.charAt(0)}{user.last_name?.charAt(0)}
            </motion.div>
          </div>

          {/* Info Area */}
          <div className="flex-1 text-center sm:text-left flex flex-col justify-center min-w-0 mt-4 sm:mt-0">
            <motion.div initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.2 }}>
              <div className="flex flex-col sm:flex-row items-center sm:items-end gap-3 mb-2 flex-wrap justify-center sm:justify-start">
                <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-gray-900 dark:text-white tracking-tight leading-none truncate max-w-full">
                  {user.first_name} {user.last_name}
                </h1>
                <span className={`px-4 py-1.5 rounded-full text-[13px] font-bold uppercase tracking-wider ${roleBadgeColors[user.role] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'} mb-0.5`}>
                  {roleLabels[user.role] || user.role}
                </span>
              </div>

              <p className="text-gray-500 dark:text-gray-400 font-medium tracking-wide mb-6">{user.email}</p>

              {/* Action Buttons */}
              <div className="flex gap-4 justify-center sm:justify-start mt-8">
                <button
                  onClick={handleMessage}
                  disabled={startingChat}
                  className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-8 py-3.5 bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 text-white font-bold rounded-2xl shadow-lg shadow-primary-500/30 transition-all hover:scale-[1.03] disabled:opacity-50 disabled:hover:scale-100"
                >
                  {startingChat ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <ChatBubbleLeftRightIcon className="w-5 h-5" />
                      Написать сообщение
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
