import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'react-hot-toast'
import {
  MagnifyingGlassIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
  CheckIcon,
  UserIcon,
  UsersIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FunnelIcon,
} from '@heroicons/react/24/outline'
import api from '@/services/api'

interface UserItem {
  id: number
  first_name: string
  last_name: string
  middle_name?: string
  email?: string
  phone?: string
  iin?: string
  role: string
  avatar_url?: string
  is_active: boolean
  verification_status: string
  last_seen?: string
  created_at?: string
}

const roleLabels: Record<string, string> = {
  student: 'Студент',
  teacher: 'Преподаватель',
  curator: 'Куратор',
  dean: 'Декан',
  department_head: 'Зав. кафедрой',
  admin: 'Админ',
  super_admin: 'Суперадмин',
  it_specialist: 'IT специалист',
  media_specialist: 'Медиа специалист',
}

const roleColors: Record<string, string> = {
  student: 'bg-blue-500/10 text-blue-500 border border-blue-500/20',
  teacher: 'bg-green-500/10 text-green-500 border border-green-500/20',
  curator: 'bg-purple-500/10 text-purple-500 border border-purple-500/20',
  dean: 'bg-orange-500/10 text-orange-500 border border-orange-500/20',
  department_head: 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20',
  admin: 'bg-red-500/10 text-red-500 border border-red-500/20',
  super_admin: 'bg-red-600/10 text-red-600 border border-red-600/20',
  it_specialist: 'bg-cyan-500/10 text-cyan-500 border border-cyan-500/20',
  media_specialist: 'bg-pink-500/10 text-pink-500 border border-pink-500/20',
}

const roleGradients: Record<string, string> = {
  student: 'from-blue-500/80 to-blue-700/80',
  teacher: 'from-green-500/80 to-green-700/80',
  curator: 'from-purple-500/80 to-purple-700/80',
  dean: 'from-orange-500/80 to-orange-700/80',
  department_head: 'from-yellow-500/80 to-yellow-700/80',
  admin: 'from-red-500/80 to-red-700/80',
  super_admin: 'from-red-600/80 to-red-800/80',
  it_specialist: 'from-cyan-500/80 to-cyan-700/80',
  media_specialist: 'from-pink-500/80 to-pink-700/80',
}

function fmtDate(iso?: string) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
}

function fmtDateTime(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const diffMin = Math.floor(diff / 60000)
  if (diffMin < 60) return `${diffMin}м назад`
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return `${diffH}ч назад`
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

export default function UsersManagementPage() {
  const [users, setUsers] = useState<UserItem[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [editingUser, setEditingUser] = useState<UserItem | null>(null)
  const [editForm, setEditForm] = useState({
    first_name: '',
    last_name: '',
    middle_name: '',
    email: '',
    phone: '',
    role: 'student',
    is_active: true,
  })
  const limit = 25 // Increased density allows more items

  const loadUsers = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, unknown> = { skip: page * limit, limit }
      if (roleFilter !== 'all') params.role = roleFilter
      if (search) params.search = search
      const data = await api.get<{ items: UserItem[]; total: number }>('/admin/users', params)
      setUsers(data.items)
      setTotal(data.total)
    } catch {
      toast.error('Ошибка загрузки пользователей')
    } finally {
      setLoading(false)
    }
  }, [page, roleFilter, search])

  useEffect(() => { loadUsers() }, [loadUsers])

  const handleDelete = async (userId: number) => {
    if (!confirm('Деактивировать пользователя?')) return
    try {
      await api.delete(`/admin/users/${userId}`)
      toast.success('Пользователь деактивирован')
      loadUsers()
    } catch {
      toast.error('Ошибка')
    }
  }

  const openEdit = (user: UserItem) => {
    setEditingUser(user)
    setEditForm({
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      middle_name: user.middle_name || '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role || 'student',
      is_active: user.is_active,
    })
  }

  const handleSaveUser = async () => {
    if (!editingUser) return
    try {
      await api.put(`/admin/users/${editingUser.id}`, editForm)
      toast.success('Пользователь обновлён')
      setEditingUser(null)
      loadUsers()
    } catch {
      toast.error('Ошибка обновления пользователя')
    }
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      {/* Header & Filters (Ultra-Compact Glassmorphic) */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl p-3">
        
        {/* Title Area */}
        <div className="flex items-center gap-3 shrink-0 px-2">
          <div className="p-2 bg-primary-500/20 rounded-xl">
            <UsersIcon className="w-5 h-5 text-primary-400" />
          </div>
          <div>
            <h1 className="text-base font-display font-bold text-gray-900 dark:text-white leading-tight">Управление пользователями</h1>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">Всего: {total} аккаунтов</p>
          </div>
        </div>

        {/* Compact Filters Area */}
        <div className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-64">
            <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Поиск по БД..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0) }}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white focus:ring-1 focus:ring-primary-500/50 text-xs outline-none placeholder:text-gray-500"
            />
          </div>
          
          <div className="relative shrink-0">
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setPage(0) }}
              className="appearance-none pl-8 pr-8 py-1.5 rounded-xl bg-white/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-gray-300 focus:ring-1 focus:ring-primary-500/50 text-xs outline-none cursor-pointer"
            >
              <option value="all" className="bg-dark-100">Все роли</option>
              {Object.entries(roleLabels).map(([k, v]) => (
                <option key={k} value={k} className="bg-dark-100">{v}</option>
              ))}
            </select>
            <FunnelIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* High-Density Glassmorphic Table */}
      <div className="bg-white/70 dark:bg-dark-200/20 backdrop-blur-md border border-gray-200 dark:border-white/5 rounded-2xl overflow-hidden shadow-glass">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500" />
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <UserIcon className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Аккаунты не найдены</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-white/50 dark:bg-dark-300/30 border-b border-gray-200 dark:border-white/10 text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  <th className="px-4 py-2 font-semibold">Пользователь</th>
                  <th className="px-4 py-2 font-semibold">Роль</th>
                  <th className="px-4 py-2 font-semibold hidden md:table-cell">Контакты</th>
                  <th className="px-4 py-2 font-semibold hidden lg:table-cell">Создан / Был</th>
                  <th className="px-4 py-2 font-semibold text-center">Статус</th>
                  <th className="px-4 py-2 font-semibold text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {users.map((user) => {
                  const gradient = roleGradients[user.role] || 'from-gray-500/50 to-gray-700/50'
                  
                  return (
                    <motion.tr 
                      key={user.id} 
                      initial={{ opacity: 0 }} 
                      animate={{ opacity: 1 }}
                      className="hover:bg-white/50 dark:hover:bg-white/5 transition-colors group"
                    >
                      {/* Sub-compact User Info */}
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center text-white/90 font-bold text-xs shrink-0 shadow-inner`}>
                            {user.avatar_url ? (
                              <img src={user.avatar_url} alt="" className="w-full h-full rounded-lg object-cover" />
                            ) : (
                              <span>{user.first_name?.charAt(0)}{user.last_name?.charAt(0)}</span>
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-gray-900 dark:text-white text-[13px] leading-tight flex items-center gap-1.5">
                              {user.last_name} {user.first_name}
                              {user.iin && <span className="text-[9px] text-gray-500 font-normal">({user.iin})</span>}
                            </div>
                            {user.middle_name && <div className="text-[11px] text-gray-500">{user.middle_name}</div>}
                          </div>
                        </div>
                      </td>

                      {/* Tag Role */}
                      <td className="px-4 py-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${roleColors[user.role] ?? 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400'}`}>
                          {roleLabels[user.role] ?? user.role}
                        </span>
                      </td>

                      {/* Micro Contacts */}
                      <td className="px-4 py-2 hidden md:table-cell">
                        <div className="text-[11px] text-gray-400 leading-tight">
                          {user.email && <div>{user.email}</div>}
                          {user.phone && <div className="text-gray-500">{user.phone}</div>}
                        </div>
                      </td>

                      {/* Micro Timestamps */}
                      <td className="px-4 py-2 hidden lg:table-cell text-[11px] text-gray-500 leading-tight">
                        <div>{fmtDate(user.created_at)}</div>
                        <div className="text-gray-600 dark:text-gray-500">{fmtDateTime(user.last_seen)}</div>
                      </td>

                      {/* Dot Status */}
                      <td className="px-4 py-2 text-center">
                        <span className="inline-flex items-center gap-1 rounded bg-gray-100 dark:bg-black/20 px-2 py-0.5 border border-gray-200 dark:border-white/5">
                          <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.6)]' : 'bg-red-500'}`} />
                          <span className={`text-[10px] uppercase tracking-wider font-semibold ${user.is_active ? 'text-green-500' : 'text-red-500'}`}>
                            {user.is_active ? 'ON' : 'OFF'}
                          </span>
                        </span>
                      </td>

                      {/* Inline Actions */}
                      <td className="px-4 py-2 text-right">
                        <div className="flex items-center justify-end gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => openEdit(user)}
                            title="Редактировать пользователя"
                            className="p-1.5 rounded-md text-gray-500 hover:text-primary-400 hover:bg-primary-500/10 transition-colors"
                          >
                            <PencilIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(user.id)}
                            title="Деактивировать"
                            className="p-1.5 rounded-md text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AnimatePresence>
        {editingUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              className="w-full max-w-2xl rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-dark-200"
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-gray-900 dark:text-white">Редактировать пользователя</h2>
                  <p className="text-xs text-gray-500">Админ меняет официальные данные аккаунта. Студент сам эти поля не редактирует.</p>
                </div>
                <button onClick={() => setEditingUser(null)} className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/5 dark:hover:text-white">
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[
                  ['last_name', 'Фамилия'],
                  ['first_name', 'Имя'],
                  ['middle_name', 'Отчество'],
                  ['email', 'Email'],
                  ['phone', 'Телефон'],
                ].map(([key, label]) => (
                  <label key={key} className="block">
                    <span className="mb-1 block text-[11px] font-black uppercase tracking-wider text-gray-500">{label}</span>
                    <input
                      value={String(editForm[key as keyof typeof editForm] ?? '')}
                      onChange={(e) => setEditForm(prev => ({ ...prev, [key]: e.target.value }))}
                      className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-primary-500/40 dark:border-white/10 dark:bg-black/30 dark:text-white"
                    />
                  </label>
                ))}

                <label className="block">
                  <span className="mb-1 block text-[11px] font-black uppercase tracking-wider text-gray-500">Роль</span>
                  <select
                    value={editForm.role}
                    onChange={(e) => setEditForm(prev => ({ ...prev, role: e.target.value }))}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-primary-500/40 dark:border-white/10 dark:bg-black/30 dark:text-white"
                  >
                    {Object.entries(roleLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 dark:border-white/10 dark:bg-black/30">
                  <span>
                    <span className="block text-[11px] font-black uppercase tracking-wider text-gray-500">Активность</span>
                    <span className="text-xs text-gray-500">Может входить на платформу</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={editForm.is_active}
                    onChange={(e) => setEditForm(prev => ({ ...prev, is_active: e.target.checked }))}
                    className="h-5 w-5 rounded border-gray-300 text-primary-500 focus:ring-primary-500"
                  />
                </label>
              </div>

              <div className="mt-5 flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-white/10">
                <button onClick={() => setEditingUser(null)} className="rounded-xl px-4 py-2 text-sm font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5">
                  Отмена
                </button>
                <button onClick={handleSaveUser} className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2 text-sm font-bold text-white hover:bg-primary-500">
                  <CheckIcon className="h-4 w-4" />
                  Сохранить
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pagination Micro */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-[11px] text-gray-500 tracking-wide">ПОКАЗАНО {users.length} ИЗ {total}</p>
          <div className="flex items-center gap-1">
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
              className="p-1 rounded-md bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 hover:bg-gray-200 dark:hover:bg-white/10 disabled:opacity-30 transition-colors">
              <ChevronLeftIcon className="w-4 h-4 text-gray-400" />
            </button>
            <span className="px-3 py-1 rounded-md bg-primary-500/10 text-primary-400 text-[11px] font-bold border border-primary-500/20">
              {page + 1} / {totalPages}
            </span>
            <button disabled={page + 1 >= totalPages} onClick={() => setPage(p => p + 1)}
              className="p-1 rounded-md bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 hover:bg-gray-200 dark:hover:bg-white/10 disabled:opacity-30 transition-colors">
              <ChevronRightIcon className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}
