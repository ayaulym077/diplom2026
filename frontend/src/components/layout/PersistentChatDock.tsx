import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import api from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import {
  ArrowTopRightOnSquareIcon,
  ChatBubbleLeftRightIcon,
  MagnifyingGlassIcon,
  PaperAirplaneIcon,
  UserPlusIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'

interface ChatItem {
  id: number
  name: string
  chat_type: 'private' | 'group'
  other_user?: { id: number; first_name: string; last_name: string; avatar_url?: string | null } | null
  last_message?: { content: string; created_at: string; sender_id: number } | null
  unread_count: number
  is_muted?: boolean
  is_pinned?: boolean
  member_count?: number
}

interface MessageItem {
  id: number
  content: string
  created_at: string
  is_mine?: boolean
  sender?: { id: number; first_name: string; last_name: string; avatar_url?: string | null } | null
}

interface UserResult {
  id: number
  first_name: string
  last_name: string
  role: string
  email: string
  avatar_url?: string | null
}

function initials(name: string) {
  return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}

function formatTime(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function normalizeDockMessage(raw: unknown, myId?: number, fallback?: Partial<MessageItem>): MessageItem | null {
  const item = raw && typeof raw === 'object' ? raw as Record<string, any> : {}
  const content = typeof item.content === 'string' ? item.content : fallback?.content
  if (!content) return null
  const id = Number(item.id ?? fallback?.id ?? Date.now())
  const sender = (item.sender ?? fallback?.sender ?? null) as MessageItem['sender']
  return {
    id: Number.isFinite(id) ? id : Date.now(),
    content,
    created_at: typeof item.created_at === 'string' ? item.created_at : fallback?.created_at ?? new Date().toISOString(),
    is_mine: typeof item.is_mine === 'boolean'
      ? item.is_mine
      : sender?.id != null
        ? sender.id === myId
        : fallback?.is_mine ?? false,
    sender,
  }
}

function normalizeDockMessages(data: unknown, myId?: number) {
  return (Array.isArray(data) ? data : [])
    .map(item => normalizeDockMessage(item, myId))
    .filter((item): item is MessageItem => Boolean(item))
}

export default function PersistentChatDock() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const myId = (user as any)?.id as number | undefined

  const [open, setOpen] = useState(false)
  const [chats, setChats] = useState<ChatItem[]>([])
  const [activeChat, setActiveChat] = useState<ChatItem | null>(null)
  const [browseContacts, setBrowseContacts] = useState(false)
  const [messages, setMessages] = useState<MessageItem[]>([])
  const [input, setInput] = useState('')
  const [contactSearch, setContactSearch] = useState('')
  const [contacts, setContacts] = useState<UserResult[]>([])
  const [loadingContacts, setLoadingContacts] = useState(false)
  const [startingUserId, setStartingUserId] = useState<number | null>(null)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const unreadTotal = useMemo(
    () => chats.reduce((sum, chat) => sum + Number(chat.unread_count || 0), 0),
    [chats]
  )

  const suggestedChat = useMemo(
    () => chats.find((chat) => chat.unread_count > 0) ?? chats[0] ?? null,
    [chats]
  )

  const loadChats = useCallback(async () => {
    if (!user?.id) return
    try {
      const data = await api.get<ChatItem[]>('/chat/enhanced')
      setChats(Array.isArray(data) ? data : [])
    } catch {
      try {
        const data = await api.get<any[]>('/chat/')
        setChats((Array.isArray(data) ? data : []).map((chat) => ({
          ...chat,
          unread_count: Number(chat.unread_count || 0),
          is_muted: Boolean(chat.is_muted),
          is_pinned: Boolean(chat.is_pinned),
          member_count: Number(chat.member_count || 0),
        })))
      } catch {
        setChats([])
      }
    }
  }, [user?.id])

  const loadMessages = useCallback(async (chatId: number, silent = false) => {
    if (!silent) setLoadingMessages(true)
    try {
      const data = await api.get<MessageItem[]>(`/chat/${chatId}/messages/enhanced?limit=40`)
      const normalized = normalizeDockMessages(data, myId)
      setMessages(prev => silent && normalized.length === 0 ? prev : normalized)
    } catch {
      try {
        const data = await api.get<MessageItem[]>(`/chat/${chatId}/messages`)
        const normalized = normalizeDockMessages(data, myId)
        setMessages(prev => silent && normalized.length === 0 ? prev : normalized)
      } catch {
        if (!silent) setMessages([])
      }
    } finally {
      if (!silent) setLoadingMessages(false)
    }
  }, [myId])

  const markRead = useCallback(async (chatId: number) => {
    try {
      await api.post(`/chat/${chatId}/read`, {})
    } catch {
      // The dock should stay responsive even if the read marker fails.
    }
  }, [])

  const loadContacts = useCallback(async (query = '') => {
    if (!user?.id) return
    setLoadingContacts(true)
    try {
      const url = query.trim()
        ? `/users/?search=${encodeURIComponent(query.trim())}&limit=10`
        : '/users/?limit=10'
      const data = await api.get<{ items: UserResult[] }>(url)
      setContacts((data.items || []).filter((item) => item.id !== myId))
    } catch {
      setContacts([])
    } finally {
      setLoadingContacts(false)
    }
  }, [myId, user?.id])

  const openChat = useCallback(async (chat: ChatItem) => {
    setActiveChat(chat)
    setBrowseContacts(false)
    setOpen(true)
    await loadMessages(chat.id)
    await markRead(chat.id)
    setChats((prev) => prev.map((item) => item.id === chat.id ? { ...item, unread_count: 0 } : item))
  }, [loadMessages, markRead])

  const startChatWith = useCallback(async (target: UserResult) => {
    setStartingUserId(target.id)
    try {
      const result = await api.post<{ id: number }>('/chat/', { user_id: target.id })
      const chat: ChatItem = {
        id: result.id,
        name: `${target.first_name} ${target.last_name}`,
        chat_type: 'private',
        other_user: {
          id: target.id,
          first_name: target.first_name,
          last_name: target.last_name,
          avatar_url: target.avatar_url,
        },
        last_message: null,
        unread_count: 0,
        is_muted: false,
        is_pinned: false,
        member_count: 0,
      }
      setChats((prev) => prev.some((item) => item.id === chat.id) ? prev : [chat, ...prev])
      await openChat(chat)
      await loadChats()
    } finally {
      setStartingUserId(null)
    }
  }, [loadChats, openChat])

  useEffect(() => {
    loadChats()
    const timer = window.setInterval(loadChats, 8000)
    return () => window.clearInterval(timer)
  }, [loadChats])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      loadContacts(contactSearch)
    }, contactSearch ? 250 : 0)
    return () => window.clearTimeout(timer)
  }, [contactSearch, loadContacts, open])

  useEffect(() => {
    if (!open || !suggestedChat || activeChat || browseContacts) return
    openChat(suggestedChat)
  }, [activeChat, browseContacts, open, openChat, suggestedChat])

  useEffect(() => {
    if (!activeChat || !open) return
    const timer = window.setInterval(async () => {
      await loadMessages(activeChat.id, true)
      await markRead(activeChat.id)
      await loadChats()
    }, 5000)
    return () => window.clearInterval(timer)
  }, [activeChat, loadChats, loadMessages, markRead, open])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  const handleDockClick = () => {
    if (open) {
      setOpen(false)
      return
    }
    setOpen(true)
    setBrowseContacts(false)
    if (suggestedChat) openChat(suggestedChat)
  }

  const showContactBrowser = () => {
    setBrowseContacts(true)
    setActiveChat(null)
    setMessages([])
    setContactSearch('')
    loadContacts('')
  }

  const openUserProfile = (userId?: number) => {
    if (!userId) return
    navigate(`/users/${userId}`)
    setOpen(false)
  }

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!activeChat || !input.trim() || sending) return
    const text = input.trim()
    setInput('')
    setSending(true)
    const tempId = -Date.now()
    const optimistic = normalizeDockMessage({
      id: tempId,
      content: text,
      created_at: new Date().toISOString(),
      is_mine: true,
    }, myId)
    if (optimistic) setMessages((prev) => [...prev, optimistic])
    try {
      const msg = await api.post<MessageItem>(`/chat/${activeChat.id}/messages/enhanced`, {
        content: text,
        message_type: 'text',
      })
      const normalized = normalizeDockMessage(msg, myId, optimistic ?? undefined)
      if (normalized) {
        setMessages((prev) => prev.map((item) => item.id === tempId ? normalized : item))
      }
      setChats((prev) => prev.map((chat) => chat.id === activeChat.id
        ? { ...chat, last_message: { content: text, created_at: new Date().toISOString(), sender_id: myId || 0 } }
        : chat
      ))
    } catch {
      setMessages((prev) => prev.filter((item) => item.id !== tempId))
      setInput(text)
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <div className="hidden lg:flex fixed left-5 top-1/2 -translate-y-1/2 z-[145] flex-col items-center gap-3">
        <motion.button
          type="button"
          onClick={handleDockClick}
          animate={open ? { y: 0 } : { y: [0, -4, 0] }}
          transition={open ? { duration: 0.2 } : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.95 }}
          className={`relative w-14 h-14 rounded-2xl border backdrop-blur-2xl shadow-xl transition-all flex items-center justify-center ${
            open
              ? 'bg-primary-500 text-white border-primary-300 shadow-primary-950/30'
              : 'bg-gradient-to-br from-primary-500/95 to-cyan-500/95 text-white border-white/70 dark:border-white/20 shadow-[0_0_28px_rgba(14,165,233,0.38)] hover:border-white'
          }`}
          title="Сообщения"
        >
          {!open && <span className="absolute inset-0 rounded-2xl bg-primary-400/30 blur-lg" />}
          <ChatBubbleLeftRightIcon className="w-6 h-6" />
          {unreadTotal > 0 && (
            <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center justify-center ring-4 ring-white dark:ring-dark-200">
              {unreadTotal > 99 ? '99+' : unreadTotal}
            </span>
          )}
        </motion.button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ opacity: 0, x: -18, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -18, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="hidden lg:flex fixed left-24 top-28 bottom-8 z-[145] w-[360px] flex-col overflow-hidden rounded-3xl border border-gray-200/80 dark:border-white/10 bg-white/95 dark:bg-dark-100/95 backdrop-blur-3xl shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-gray-100 dark:border-white/10 flex items-center gap-3">
              <button
                type="button"
                onClick={() => openUserProfile(activeChat?.other_user?.id)}
                className="w-10 h-10 rounded-2xl bg-primary-50 dark:bg-primary-900/25 text-primary-600 dark:text-primary-300 flex items-center justify-center text-sm font-bold flex-shrink-0"
              >
                {activeChat ? initials(activeChat.name) : <ChatBubbleLeftRightIcon className="w-5 h-5" />}
              </button>
              <div className="min-w-0 flex-1">
                {activeChat?.other_user ? (
                  <button
                    type="button"
                    onClick={() => openUserProfile(activeChat.other_user?.id)}
                    className="block max-w-full text-left text-sm font-bold text-gray-900 dark:text-white truncate hover:text-primary-500"
                  >
                    {activeChat.name}
                  </button>
                ) : (
                  <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                    {browseContacts ? 'Найти пользователя' : activeChat?.name || 'Сообщения'}
                  </p>
                )}
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {activeChat ? (activeChat.chat_type === 'group' ? 'Групповой чат' : 'Личное сообщение') : 'Быстрый доступ'}
                </p>
              </div>
              <button
                type="button"
                onClick={showContactBrowser}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500 dark:text-gray-300"
                title="Найти пользователя"
              >
                <UserPlusIcon className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/social/chat')}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500 dark:text-gray-300"
                title="Открыть все сообщения"
              >
                <ArrowTopRightOnSquareIcon className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500 dark:text-gray-300"
                title="Закрыть"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {chats.length > 1 && (
              <div className="px-3 py-2 border-b border-gray-100 dark:border-white/10 flex gap-2 overflow-x-auto">
                {chats.slice(0, 8).map((chat) => (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => openChat(chat)}
                    className={`relative px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                      activeChat?.id === chat.id
                        ? 'bg-primary-500 text-white border-primary-500'
                        : 'bg-gray-50 dark:bg-white/5 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-white/10 hover:border-primary-300'
                    }`}
                  >
                    {chat.name}
                    {chat.unread_count > 0 && (
                      <span className="ml-1 text-[10px] font-bold">{chat.unread_count}</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {browseContacts || !activeChat ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-primary-200/70 dark:border-primary-500/20 bg-primary-50/70 dark:bg-primary-500/10 p-4">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Быстрый чат</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                      Найдите куратора, одногруппника или преподавателя и начните личный диалог.
                    </p>
                  </div>
                  <div className="relative">
                    <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      value={contactSearch}
                      onChange={(event) => setContactSearch(event.target.value)}
                      placeholder="Поиск людей..."
                      className="w-full rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 py-2.5 pl-9 pr-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500/40"
                    />
                  </div>
                  {loadingContacts ? (
                    <div className="flex justify-center py-6">
                      <div className="w-6 h-6 rounded-full border-2 border-primary-500/20 border-t-primary-500 animate-spin" />
                    </div>
                  ) : contacts.length === 0 ? (
                    <div className="text-center py-6 text-sm text-gray-500 dark:text-gray-400">
                      Контакты не найдены
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {contacts.map((contact) => {
                        const name = `${contact.first_name} ${contact.last_name}`
                        return (
                          <div
                            key={contact.id}
                            className="w-full flex items-center gap-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] p-3 text-left hover:border-primary-300 dark:hover:border-primary-500/40 transition-all"
                          >
                            <button
                              type="button"
                              onClick={() => openUserProfile(contact.id)}
                              className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary-500 to-cyan-500 text-white flex items-center justify-center text-sm font-bold overflow-hidden flex-shrink-0"
                              title="Открыть профиль"
                            >
                              {contact.avatar_url ? (
                                <img src={contact.avatar_url} alt="" className="w-full h-full object-cover" />
                              ) : initials(name)}
                            </button>
                            <button
                              type="button"
                              onClick={() => openUserProfile(contact.id)}
                              className="min-w-0 flex-1 text-left"
                              title="Открыть профиль"
                            >
                              <p className="text-sm font-bold text-gray-900 dark:text-white truncate" data-no-localize="true">{name}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400 truncate" data-no-localize="true">{contact.role} · {contact.email}</p>
                            </button>
                            {startingUserId === contact.id ? (
                              <div className="w-5 h-5 rounded-full border-2 border-primary-500/20 border-t-primary-500 animate-spin" />
                            ) : (
                              <button
                                type="button"
                                onClick={() => startChatWith(contact)}
                                className="p-2 rounded-xl text-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/20"
                                title="Написать"
                              >
                                <ChatBubbleLeftRightIcon className="w-5 h-5" />
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('/social/chat')}
                    className="w-full rounded-2xl border border-dashed border-primary-300/70 dark:border-primary-700/60 py-2.5 text-sm font-semibold text-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-colors"
                  >
                    Открыть все сообщения
                  </button>
                </div>
              ) : loadingMessages ? (
                <div className="h-full flex items-center justify-center">
                  <div className="w-7 h-7 rounded-full border-2 border-primary-500/20 border-t-primary-500 animate-spin" />
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">
                  Сообщений пока нет
                </div>
              ) : (
                messages.map((message) => {
                  const isMine = Boolean(message.is_mine) || message.sender?.id === myId
                  return (
                    <div key={message.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
                        isMine
                          ? 'bg-primary-500 text-white rounded-br-md'
                          : 'bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white rounded-bl-md'
                      }`}>
                        <p className="leading-relaxed" data-no-localize="true">{message.content}</p>
                        <p className={`mt-1 text-[10px] ${isMine ? 'text-white/70' : 'text-gray-400'}`}>
                          {formatTime(message.created_at)}
                        </p>
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {activeChat && (
              <form onSubmit={handleSend} className="p-3 border-t border-gray-100 dark:border-white/10">
                <div className="flex items-center gap-2 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 px-3 py-2">
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder="Написать сообщение..."
                    className="min-w-0 flex-1 bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || sending}
                    className="w-9 h-9 rounded-full bg-primary-500 text-white flex items-center justify-center disabled:opacity-40 hover:bg-primary-600 transition-colors"
                  >
                    {sending ? (
                      <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    ) : (
                      <PaperAirplaneIcon className="w-4 h-4 -ml-0.5" />
                    )}
                  </button>
                </div>
              </form>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}
