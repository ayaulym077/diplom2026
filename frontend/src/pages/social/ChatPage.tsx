import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import api from '@/services/api'
import smartService from '@/services/smartService'
import { useAuthStore } from '@/store/authStore'
import {
  PaperAirplaneIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  XMarkIcon,
  UserGroupIcon,
  ChatBubbleLeftRightIcon,
  FaceSmileIcon,
  ArrowUturnLeftIcon,
  CheckIcon,
  MicrophoneIcon,
  UserPlusIcon,
} from '@heroicons/react/24/outline'
import { CheckIcon as CheckSolid } from '@heroicons/react/24/solid'

/* ─── types ─── */
interface ChatItem {
  id: number
  name: string
  chat_type: 'private' | 'group'
  avatar_url?: string | null
  other_user?: { id: number; first_name: string; last_name: string; role?: string; avatar_url?: string | null } | null
  last_message?: { content: string; created_at: string; sender_id: number } | null
  unread_count: number
  is_muted: boolean
  is_pinned: boolean
  member_count: number
}

interface ReplyTo {
  id: number
  content: string
  sender_name: string
}

interface Reaction {
  emoji: string
  user_id: number
}

interface MessageItem {
  id: number
  content: string
  message_type: string
  created_at: string
  is_mine: boolean
  is_edited: boolean
  reply_to: ReplyTo | null
  reactions: Reaction[]
  read_by_count: number
  sender?: { id: number; first_name: string; last_name: string; role?: string; avatar_url?: string | null } | null
}

interface UserResult {
  id: number
  first_name: string
  last_name: string
  role: string
  email: string
  avatar_url?: string | null
}

/* ─── constants ─── */
const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '👏', '🎉']

const INPUT_EMOJIS = [
  '😀','😃','😄','😁','😆','😅','🤣','😂','😊','😇','🙂','😉','😌','😍','🥰','😘',
  '😗','😙','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨','😐','😑',
  '😶','😏','😒','🙄','😬','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤮',
  '👍','👎','👏','🙌','🤝','💪','❤️','🔥','💯','⭐','🎉','🎊','✅','❌','⚡','💡',
]

/* ─── helpers ─── */
function fmtTime(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  const diff = Math.floor((now.getTime() - d.getTime()) / 86400000)
  if (diff === 0) return d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })
  if (diff === 1) return 'Вчера'
  return d.toLocaleDateString('ru', { day: 'numeric', month: 'short' })
}

function initials(name: string) {
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
}

function groupReactions(reactions: Reaction[]): { emoji: string; count: number; userIds: number[] }[] {
  const map: Record<string, number[]> = {}
  reactions.forEach(r => { (map[r.emoji] ??= []).push(r.user_id) })
  return Object.entries(map).map(([emoji, userIds]) => ({ emoji, count: userIds.length, userIds }))
}

function normalizeMessage(raw: unknown, myId?: number, fallback?: Partial<MessageItem>): MessageItem | null {
  const item = raw && typeof raw === 'object' ? raw as Record<string, any> : {}
  const content = typeof item.content === 'string' ? item.content : fallback?.content
  if (!content) return null
  const id = Number(item.id ?? fallback?.id ?? Date.now())
  const sender = (item.sender ?? fallback?.sender ?? null) as MessageItem['sender']
  return {
    id: Number.isFinite(id) ? id : Date.now(),
    content,
    message_type: typeof item.message_type === 'string' ? item.message_type : fallback?.message_type ?? 'text',
    created_at: typeof item.created_at === 'string' ? item.created_at : fallback?.created_at ?? new Date().toISOString(),
    is_mine: typeof item.is_mine === 'boolean'
      ? item.is_mine
      : sender?.id != null
        ? sender.id === myId
        : fallback?.is_mine ?? false,
    is_edited: Boolean(item.is_edited ?? fallback?.is_edited ?? false),
    reply_to: (item.reply_to ?? fallback?.reply_to ?? null) as ReplyTo | null,
    reactions: Array.isArray(item.reactions) ? item.reactions as Reaction[] : fallback?.reactions ?? [],
    read_by_count: Number(item.read_by_count ?? fallback?.read_by_count ?? 0),
    sender,
  }
}

function normalizeMessages(data: unknown, myId?: number) {
  return (Array.isArray(data) ? data : [])
    .map(item => normalizeMessage(item, myId))
    .filter((item): item is MessageItem => Boolean(item))
}

/* ═══ MAIN COMPONENT ═══ */
export default function ChatPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const myId = (user as any)?.id as number | undefined

  const [chats, setChats] = useState<ChatItem[]>([])
  const [activeChat, setActiveChat] = useState<ChatItem | null>(null)
  const [messages, setMessages] = useState<MessageItem[]>([])
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingChats, setLoadingChats] = useState(true)
  const [loadingMsgs, setLoadingMsgs] = useState(false)

  // Reply-to state
  const [replyTo, setReplyTo] = useState<MessageItem | null>(null)

  // Emoji picker
  const [emojiPickerMsgId, setEmojiPickerMsgId] = useState<number | null>(null)
  const [showInputEmoji, setShowInputEmoji] = useState(false)

  // New chat modal (private + group)
  const [showNewChat, setShowNewChat] = useState(false)
  const [newChatMode, setNewChatMode] = useState<'private' | 'group'>('private')
  const [userSearch, setUserSearch] = useState('')
  const [userResults, setUserResults] = useState<UserResult[]>([])
  const [searchingUsers, setSearchingUsers] = useState(false)

  // Group chat creation
  const [groupName, setGroupName] = useState('')
  const [selectedMembers, setSelectedMembers] = useState<UserResult[]>([])

  // Mobile: sidebar vs chat
  const [showSidebar, setShowSidebar] = useState(true)

  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // ── Load chats (enhanced) ─────────────────────────────────
  const loadChats = useCallback(async () => {
    try {
      const data = await api.get<ChatItem[]>('/chat/enhanced')
      setChats(Array.isArray(data) ? data : [])
    } catch {
      try {
        const data = await api.get<any[]>('/chat/')
        setChats((Array.isArray(data) ? data : []).map(c => ({ ...c, unread_count: 0, is_muted: false, is_pinned: false, member_count: 0 })))
      } catch { setChats([]) }
    }
  }, [])

  useEffect(() => {
    loadChats().finally(() => setLoadingChats(false))
  }, [loadChats])

  // ── Load messages (enhanced) ──────────────────────────────
  const loadMessages = useCallback(async (chatId: number, silent = false) => {
    if (!silent) setLoadingMsgs(true)
    try {
      const data = await api.get<MessageItem[]>(`/chat/${chatId}/messages/enhanced?limit=100`)
      const normalized = normalizeMessages(data, myId)
      setMessages(prev => silent && normalized.length === 0 ? prev : normalized)
    } catch {
      try {
        const data = await api.get<any[]>(`/chat/${chatId}/messages`)
        const normalized = normalizeMessages(data, myId)
        setMessages(prev => silent && normalized.length === 0 ? prev : normalized)
      } catch { if (!silent) setMessages([]) }
    } finally {
      if (!silent) setLoadingMsgs(false)
    }
  }, [myId])

  // Mark read
  const markRead = useCallback(async (chatId: number) => {
    try { await api.post(`/chat/${chatId}/read`, {}) } catch { /* ok */ }
  }, [])

  const openChat = useCallback((chat: ChatItem) => {
    setActiveChat(chat)
    setReplyTo(null)
    setShowSidebar(false)
    loadMessages(chat.id)
    markRead(chat.id)
    smartService.recordEvent({
      event_type: 'open_chat',
      page_url: `/social/chat/${chat.id}`,
      metadata: {
        chat_id: chat.id,
        chat_type: chat.chat_type,
        name: chat.name,
      },
    }).catch(() => {})
    setChats(prev => prev.map(c => c.id === chat.id ? { ...c, unread_count: 0 } : c))
  }, [loadMessages, markRead])

  // Polling
  useEffect(() => {
    if (!activeChat) return
    pollRef.current = setInterval(async () => {
      await loadMessages(activeChat.id, true)
      await markRead(activeChat.id)
      loadChats()
    }, 5000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [activeChat, loadMessages, markRead, loadChats])

  // Smart scroll
  useEffect(() => {
    if (messagesContainerRef.current) {
      const container = messagesContainerRef.current
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 200
      if (isNearBottom) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      }
    }
  }, [messages])

  // ── Send message (enhanced) ───────────────────────────────
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || !activeChat || sending) return
    setSending(true)
    const text = input.trim()
    setInput('')
    const replyId = replyTo?.id ?? null
    const replyPreview = replyTo
    setReplyTo(null)
    const tempId = -Date.now()
    const optimistic = normalizeMessage({
      id: tempId,
      content: text,
      message_type: 'text',
      created_at: new Date().toISOString(),
      is_mine: true,
      reply_to: replyPreview,
      reactions: [],
      read_by_count: 0,
    }, myId)
    if (optimistic) setMessages(prev => [...prev, optimistic])
    try {
      const msg = await api.post<MessageItem>(`/chat/${activeChat.id}/messages/enhanced`, {
        content: text,
        message_type: 'text',
        reply_to_id: replyId,
      })
      const normalized = normalizeMessage(msg, myId, optimistic ?? undefined)
      if (normalized) {
        setMessages(prev => prev.map(item => item.id === tempId ? normalized : item))
      }
      setChats(prev => prev.map(c => c.id === activeChat.id
        ? { ...c, last_message: { content: text, created_at: new Date().toISOString(), sender_id: myId || 0 } }
        : c
      ))
    } catch {
      setMessages(prev => prev.filter(item => item.id !== tempId))
      setInput(text)
    } finally {
      setSending(false)
      inputRef.current?.focus()
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      }, 50)
    }
  }

  // ── Reactions ─────────────────────────────────────────────
  const toggleReaction = async (msgId: number, emoji: string) => {
    if (!activeChat) return
    setEmojiPickerMsgId(null)
    try {
      const res = await api.post<{ added: boolean; emoji: string }>(`/chat/${activeChat.id}/messages/${msgId}/reaction`, { emoji })
      setMessages(prev => prev.map(m => {
        if (m.id !== msgId) return m
        let reactions = [...m.reactions]
        if (res.added) {
          reactions.push({ emoji, user_id: myId || 0 })
        } else {
          const idx = reactions.findIndex(r => r.emoji === emoji && r.user_id === myId)
          if (idx >= 0) reactions.splice(idx, 1)
        }
        return { ...m, reactions }
      }))
    } catch { /* ok */ }
  }

  // ── Search users ──────────────────────────────────────────
  useEffect(() => {
    if (!showNewChat) return
    const timer = setTimeout(async () => {
      setSearchingUsers(true)
      try {
        const url = userSearch.trim()
          ? `/users/?search=${encodeURIComponent(userSearch.trim())}&limit=20`
          : '/users/?limit=20'
        const data = await api.get<{ items: UserResult[] }>(url)
        setUserResults((data.items || []).filter(u => u.id !== myId))
      } catch { setUserResults([]) }
      finally { setSearchingUsers(false) }
    }, userSearch.trim() ? 350 : 0)
    return () => clearTimeout(timer)
  }, [userSearch, myId, showNewChat])

  // ── Open private chat ─────────────────────────────────────
  const openChatWith = async (target: UserResult) => {
    try {
      const result = await api.post<{ id: number }>('/chat/', { user_id: target.id })
      await loadChats()
      openChat({
        id: result.id,
        name: `${target.first_name} ${target.last_name}`,
        chat_type: 'private',
        other_user: { id: target.id, first_name: target.first_name, last_name: target.last_name, avatar_url: target.avatar_url },
        last_message: null,
        unread_count: 0, is_muted: false, is_pinned: false, member_count: 0,
      })
      setShowNewChat(false)
      setUserSearch('')
    } catch { /* ignore */ }
  }

  // ── Create group chat ─────────────────────────────────────
  const createGroupChat = async () => {
    if (!groupName.trim() || selectedMembers.length === 0) return
    try {
      const res = await api.post<{ id: number; name: string }>('/chat/group', {
        name: groupName.trim(),
        member_ids: selectedMembers.map(m => m.id),
      })
      await loadChats()
      openChat({
        id: res.id, name: res.name, chat_type: 'group', last_message: null,
        unread_count: 0, is_muted: false, is_pinned: false, member_count: selectedMembers.length + 1,
      })
      setShowNewChat(false)
      setGroupName('')
      setSelectedMembers([])
      setUserSearch('')
    } catch { /* ignore */ }
  }

  const toggleMember = (u: UserResult) => {
    setSelectedMembers(prev => prev.find(m => m.id === u.id) ? prev.filter(m => m.id !== u.id) : [...prev, u])
  }

  // ── Filtered chats ────────────────────────────────────────
  const filteredChats = search.trim()
    ? chats.filter(c => c.name.toLowerCase().includes(search.toLowerCase()))
    : chats
  const pinnedChats = filteredChats.filter(c => c.is_pinned)
  const regularChats = filteredChats.filter(c => !c.is_pinned)

  /* ─── Render ───────────────────────────────────────────── */
  return (
    <div className="flex h-[calc(100vh-5.5rem)] w-full max-w-[1400px] mx-auto rounded-[2rem] bg-white/70 dark:bg-dark-100/60 backdrop-blur-3xl border border-white/60 dark:border-white/10 shadow-[0_8px_40px_rgba(0,0,0,0.06)] dark:shadow-[0_8px_40px_rgba(0,0,0,0.4)] overflow-hidden relative -mt-3 gap-0">
      {/* Absolute glow effects behind the chat */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary-500/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-secondary-500/10 blur-[100px] pointer-events-none" />

      {/* ═══ CHAT LIST ═══ */}
      <div className={`w-80 flex-shrink-0 flex flex-col bg-transparent relative z-10 border-r border-gray-200/50 dark:border-white/5 ${!showSidebar ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-3 border-b border-gray-200 dark:border-white/5 space-y-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Поиск чатов..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 dark:bg-dark-200/50 border border-transparent hover:border-gray-200 dark:hover:border-white/10 rounded-xl text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all" />
            </div>
            <button onClick={() => { setShowNewChat(true); setNewChatMode('private') }}
              className="p-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl transition-colors flex-shrink-0" title="Новый чат">
              <PlusIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loadingChats ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500" />
            </div>
          ) : filteredChats.length === 0 ? (
            <div className="text-center py-10 text-black text-sm">
              {search ? 'Ничего не найдено' : 'Нет чатов — нажмите +'}
            </div>
          ) : (
            <>
              {pinnedChats.length > 0 && (
                <div className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">Закреплённые</div>
              )}
              {pinnedChats.map(chat => <ChatListItem key={chat.id} chat={chat} active={activeChat?.id === chat.id} onSelect={openChat} />)}
              {pinnedChats.length > 0 && regularChats.length > 0 && (
                <div className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">Все чаты</div>
              )}
              {regularChats.map(chat => <ChatListItem key={chat.id} chat={chat} active={activeChat?.id === chat.id} onSelect={openChat} />)}
            </>
          )}
        </div>
      </div>

      {/* ═══ MESSAGE AREA ═══ */}
      <div className={`flex-1 flex flex-col relative z-10 bg-white/30 dark:bg-black/10 min-w-0 flex-shrink ${showSidebar ? 'hidden md:flex' : 'flex'}`}>
        {!activeChat ? (
          <div className="flex-1 flex flex-col items-center justify-center text-black gap-3">
            <ChatBubbleLeftRightIcon className="w-14 h-14 opacity-25" />
            <p className="text-sm">Выберите чат или начните новый</p>
            <button onClick={() => { setShowNewChat(true); setNewChatMode('private') }}
              className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm rounded-xl hover:bg-primary-600 transition-colors">
              <PlusIcon className="w-4 h-4" /> Новый чат
            </button>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="px-5 py-3 border-b border-gray-200 dark:border-white/5 flex items-center gap-3 flex-shrink-0 bg-white/50 dark:bg-white/5 backdrop-blur-sm">
              <button className="md:hidden p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg mr-1 transition-colors" onClick={() => setShowSidebar(true)}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              <div 
                className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 cursor-pointer hover:opacity-80 transition-opacity ${activeChat.chat_type === 'group' ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-600' : 'bg-accent-100 dark:bg-accent-900/40 text-accent-600'}`}
                onClick={() => activeChat.other_user && navigate(`/users/${activeChat.other_user.id}`)}
              >
                {activeChat.chat_type === 'group' ? <UserGroupIcon className="w-4 h-4" /> : initials(activeChat.name)}
              </div>
              <div 
                className={`min-w-0 ${activeChat.other_user ? 'cursor-pointer hover:opacity-80' : ''}`}
                onClick={() => activeChat.other_user && navigate(`/users/${activeChat.other_user.id}`)}
              >
                <h2 className="text-sm font-semibold text-black dark:text-white truncate">{activeChat.name}</h2>
                <p className="text-xs text-gray-500">
                  {activeChat.chat_type === 'group' ? `Групповой чат · ${activeChat.member_count} участников` : 'Личное сообщение'}
                </p>
              </div>
            </div>

            {/* Messages */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-2 scroll-smooth" onClick={() => { setEmojiPickerMsgId(null); setShowInputEmoji(false) }}>
              {loadingMsgs ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                  <ChatBubbleLeftRightIcon className="w-12 h-12 mb-3 opacity-30" />
                  <p className="text-sm">Будьте первым — начните общение!</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <MessageBubble key={msg.id} msg={msg} myId={myId}
                    onReply={() => { setReplyTo(msg); inputRef.current?.focus() }}
                    emojiOpen={emojiPickerMsgId === msg.id}
                    onToggleEmoji={(e) => { e.stopPropagation(); setEmojiPickerMsgId(prev => prev === msg.id ? null : msg.id) }}
                    onReact={(emoji) => toggleReaction(msg.id, emoji)} />
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply banner */}
            <AnimatePresence>
              {replyTo && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                  className="px-4 overflow-hidden flex-shrink-0">
                  <div className="flex items-center gap-2 px-3 py-2 bg-primary-50 dark:bg-primary-900/20 rounded-t-xl border-l-2 border-primary-500">
                    <ArrowUturnLeftIcon className="w-4 h-4 text-primary-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-primary-600 dark:text-primary-400">
                        {replyTo.is_mine ? 'Вы' : replyTo.sender ? `${replyTo.sender.first_name} ${replyTo.sender.last_name}` : '—'}
                      </p>
                      <p className="text-xs text-black truncate">{replyTo.content}</p>
                    </div>
                    <button onClick={() => setReplyTo(null)} className="p-1 hover:bg-white dark:hover:bg-dark-300 rounded-md">
                      <XMarkIcon className="w-3.5 h-3.5 text-gray-400" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Input bar */}
            <div className="px-4 pb-4 flex-shrink-0 relative">
              <AnimatePresence>
                {showInputEmoji && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                    className="absolute bottom-16 left-4 bg-white dark:bg-dark-200 rounded-xl shadow-md border border-black dark:border-gray-700 p-2 grid grid-cols-8 gap-1 z-10"
                    onClick={e => e.stopPropagation()}>
                    {INPUT_EMOJIS.map(em => (
                      <button key={em} onClick={() => { setInput(prev => prev + em); setShowInputEmoji(false) }}
                        className="w-8 h-8 flex items-center justify-center hover:bg-white dark:hover:bg-dark-300 rounded-lg text-lg transition-colors">
                        {em}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
              <form onSubmit={handleSend} className="flex gap-2 items-center bg-white/80 dark:bg-dark-200/80 backdrop-blur-xl border border-gray-200 dark:border-white/10 rounded-2xl px-3 py-2 shadow-lg">
                <button type="button" onClick={(e) => { e.stopPropagation(); setShowInputEmoji(!showInputEmoji) }}
                  className="p-1.5 hover:bg-white dark:hover:bg-dark-300 rounded-lg transition-colors text-black hover:text-gray-600">
                  <FaceSmileIcon className="w-5 h-5" />
                </button>
                <input ref={inputRef} type="text" value={input} onChange={e => setInput(e.target.value)}
                  placeholder="Написать сообщение..."
                  className="flex-1 bg-transparent text-[15px] font-medium text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none min-w-0 py-1" />
                <button type="submit" disabled={!input.trim() || sending}
                  className={`w-9 h-9 flex items-center justify-center rounded-full transition-all flex-shrink-0 ${
                    !input.trim() || sending 
                    ? 'bg-transparent text-gray-400 hover:bg-black/5 dark:hover:bg-white/10' 
                    : 'bg-primary-500 hover:bg-primary-600 shadow-md shadow-primary-500/20 text-white hover:scale-105'
                  }`}>
                  {sending
                    ? <div className="w-4 h-4 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
                    : <PaperAirplaneIcon className="w-4.5 h-4.5 -ml-0.5" />
                  }
                </button>
                <button type="button" title="Голосовое сообщение"
                  className="w-9 h-9 flex items-center justify-center rounded-full bg-primary-100 hover:bg-primary-200 dark:bg-primary-900/30 dark:hover:bg-primary-800/40 text-primary-600 dark:text-primary-400 transition-colors flex-shrink-0 ml-1">
                  <MicrophoneIcon className="w-5 h-5" />
                </button>
              </form>
            </div>
          </>
        )}
      </div>

      {/* ═══ NEW CHAT MODAL ═══ */}
      <AnimatePresence>
        {showNewChat && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
            onClick={() => setShowNewChat(false)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-white dark:bg-dark-100 rounded-2xl shadow-lg w-full max-w-md overflow-hidden">
              <div className="px-5 py-4 border-b border-black dark:border-gray-800 flex items-center justify-between">
                <h3 className="font-semibold text-black dark:text-white">Новый чат</h3>
                <button onClick={() => setShowNewChat(false)} className="p-1.5 hover:bg-white dark:hover:bg-dark-200 rounded-lg transition-colors">
                  <XMarkIcon className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              {/* Private / Group tabs */}
              <div className="flex border-b border-black dark:border-gray-800">
                <button onClick={() => setNewChatMode('private')}
                  className={`flex-1 py-2.5 text-sm font-medium transition-colors ${newChatMode === 'private' ? 'text-primary-600 border-b-2 border-primary-500' : 'text-black hover:text-gray-700'}`}>
                  Личный
                </button>
                <button onClick={() => setNewChatMode('group')}
                  className={`flex-1 py-2.5 text-sm font-medium transition-colors ${newChatMode === 'group' ? 'text-primary-600 border-b-2 border-primary-500' : 'text-black hover:text-gray-700'}`}>
                  <UserGroupIcon className="w-4 h-4 inline mr-1 -mt-0.5" />Группа
                </button>
              </div>

              <div className="p-4 space-y-3">
                {newChatMode === 'group' && (
                  <input type="text" value={groupName} onChange={e => setGroupName(e.target.value)}
                    placeholder="Название группы..."
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-dark-200 border border-black dark:border-gray-700 rounded-xl text-black dark:text-white placeholder:text-black focus:outline-none focus:ring-2 focus:ring-primary-500" />
                )}

                {newChatMode === 'group' && selectedMembers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedMembers.map(m => (
                      <span key={m.id} className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 text-xs rounded-full">
                        {m.first_name} {m.last_name}
                        <button onClick={() => toggleMember(m)} className="hover:text-primary-900"><XMarkIcon className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="text" value={userSearch} onChange={e => setUserSearch(e.target.value)}
                    placeholder="Поиск куратора, одногруппника..."
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-dark-200 border border-black dark:border-gray-700 rounded-xl text-black dark:text-white placeholder:text-black focus:outline-none focus:ring-2 focus:ring-primary-500" autoFocus />
                </div>

                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {searchingUsers && (
                    <div className="flex justify-center py-4"><div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-500" /></div>
                  )}
                  {!searchingUsers && userSearch && userResults.length === 0 && (
                    <p className="text-center text-sm text-black py-4">Пользователи не найдены</p>
                  )}
                  {!searchingUsers && !userSearch && userResults.length === 0 && (
                    <p className="text-center text-sm text-black py-4">Контакты пока не найдены</p>
                  )}
                  {userResults.map(u => {
                    const isSelected = selectedMembers.some(m => m.id === u.id)
                    return (
                      <div key={u.id}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 hover:bg-white dark:hover:bg-dark-200 rounded-xl transition-colors text-left ${isSelected ? 'bg-primary-50 dark:bg-primary-900/10' : ''}`}>
                        <button
                          type="button"
                          onClick={() => navigate(`/users/${u.id}`)}
                          className="w-9 h-9 rounded-full bg-accent-100 dark:bg-accent-900/40 text-accent-600 flex items-center justify-center text-xs font-bold flex-shrink-0 overflow-hidden"
                          title="Открыть профиль"
                        >
                          {u.avatar_url ? <img src={u.avatar_url} alt="" className="w-full h-full object-cover" /> : (u.first_name[0] || '') + (u.last_name[0] || '')}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/users/${u.id}`)}
                          className="flex-1 min-w-0 text-left"
                          title="Открыть профиль"
                        >
                          <p className="text-sm font-medium text-black dark:text-white" data-no-localize="true">{u.first_name} {u.last_name}</p>
                          <p className="text-xs text-gray-500" data-no-localize="true">{u.role} · {u.email}</p>
                        </button>
                        {newChatMode === 'private' ? (
                          <button
                            type="button"
                            onClick={() => openChatWith(u)}
                            className="p-2 rounded-xl text-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/20"
                            title="Написать"
                          >
                            <ChatBubbleLeftRightIcon className="w-5 h-5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleMember(u)}
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-primary-500 border-primary-500' : 'border-gray-300'}`}
                            title={isSelected ? 'Убрать из группы' : 'Добавить в группу'}
                          >
                            {isSelected && <CheckIcon className="w-3 h-3 text-white" />}
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>

                {newChatMode === 'group' && (
                  <button onClick={createGroupChat} disabled={!groupName.trim() || selectedMembers.length === 0}
                    className="w-full py-2.5 bg-primary-500 hover:bg-primary-600 disabled:opacity-40 text-white text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2">
                    <UserPlusIcon className="w-4 h-4" />
                    Создать группу ({selectedMembers.length} участн.)
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ═══ Sub-components ═══ */

function ChatListItem({ chat, active, onSelect }: { chat: ChatItem; active: boolean; onSelect: (c: ChatItem) => void }) {
  return (
    <button onClick={() => onSelect(chat)}
      className={`w-full flex items-center gap-3 px-4 py-3 transition-colors border-b border-gray-100 dark:border-white/5 ${active ? 'bg-primary-50 dark:bg-primary-500/10' : 'hover:bg-gray-50 dark:hover:bg-white/5'}`}>
      <div className="relative flex-shrink-0">
        <div className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold ${chat.chat_type === 'group'
          ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-600 dark:text-primary-400'
          : 'bg-accent-100 dark:bg-accent-900/40 text-accent-600 dark:text-accent-400'}`}>
          {chat.chat_type === 'group' ? <UserGroupIcon className="w-5 h-5" /> : initials(chat.name)}
        </div>
        {chat.unread_count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {chat.unread_count > 99 ? '99' : chat.unread_count}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0 text-left">
        <div className="flex items-center justify-between">
          <span className={`text-sm truncate ${chat.unread_count > 0 ? 'font-semibold text-gray-900 dark:text-white' : 'font-medium text-gray-700 dark:text-gray-200'} ${active ? 'text-primary-700 dark:text-primary-400' : ''}`} data-no-localize="true">{chat.name}</span>
          {chat.last_message && (
            <span className={`text-xs ml-2 flex-shrink-0 ${active ? 'text-primary-500 dark:text-primary-400' : 'text-gray-400'}`}>{fmtTime(chat.last_message.created_at)}</span>
          )}
        </div>
        <p className={`text-xs truncate mt-0.5 ${chat.unread_count > 0 ? 'font-medium text-gray-800 dark:text-gray-300' : 'text-gray-500 dark:text-gray-400'} ${active ? 'text-primary-600/80 dark:text-primary-300/80' : ''}`}>
          <span data-no-localize={chat.last_message?.content ? 'true' : undefined}>{chat.last_message?.content || 'Нет сообщений'}</span>
        </p>
      </div>
      {chat.is_muted && (
        <svg className="w-3.5 h-3.5 text-black flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1V10a1 1 0 011-1h1.586l4.707-4.707M17.25 9.75l4.5 4.5m0-4.5l-4.5 4.5" /></svg>
      )}
    </button>
  )
}

function MessageBubble({ msg, myId, onReply, emojiOpen, onToggleEmoji, onReact }: {
  msg: MessageItem; myId?: number; onReply: () => void
  emojiOpen: boolean; onToggleEmoji: (e: React.MouseEvent) => void; onReact: (emoji: string) => void
}) {
  const navigate = useNavigate()
  const grouped = groupReactions(msg.reactions)
  const isMine = msg.is_mine

  return (
    <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
      className={`flex gap-2 group ${isMine ? 'justify-end' : 'justify-start'}`}>
      {!isMine && (
        <div 
          onClick={() => msg.sender && navigate(`/users/${msg.sender.id}`)}
          className="w-8 h-8 rounded-full bg-white dark:bg-dark-200 flex items-center justify-center flex-shrink-0 mt-auto text-xs font-bold text-primary-600 dark:text-primary-400 cursor-pointer hover:shadow-md transition-shadow"
        >
          {msg.sender ? (msg.sender.first_name[0] + msg.sender.last_name[0]) : '?'}
        </div>
      )}
      <div className={`max-w-[70%] sm:max-w-[75%] flex flex-col gap-0.5 ${isMine ? 'items-end' : 'items-start'}`}>
        {!isMine && msg.sender && (
            <span 
              onClick={() => msg.sender && navigate(`/users/${msg.sender.id}`)}
              className="text-xs font-medium text-gray-500 hover:text-primary-500 dark:text-gray-400 dark:hover:text-primary-400 px-1 cursor-pointer transition-colors"
            >
              <span data-no-localize="true">{msg.sender.first_name} {msg.sender.last_name}</span>
            </span>
          )}

          {/* Reply preview */}
          {msg.reply_to && (
            <div className={`px-3 py-1.5 rounded-lg border-l-2 text-xs max-w-full ${isMine ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-400' : 'bg-gray-100/80 dark:bg-dark-300 border-gray-400'}`}>
              <span className={`font-medium ${isMine ? 'text-primary-600 dark:text-primary-400' : 'text-gray-700 dark:text-gray-300'}`} data-no-localize="true">{msg.reply_to.sender_name}</span>
              <p className={`truncate ${isMine ? 'text-primary-800 dark:text-primary-100' : 'text-gray-600 dark:text-gray-400'}`} data-no-localize="true">{msg.reply_to.content}</p>
            </div>
          )}

          {/* Bubble */}
        <div className="relative">
          <div className={`px-4 py-2.5 text-sm leading-relaxed shadow-sm transition-all ${isMine 
            ? 'bg-gradient-to-br from-primary-500 to-primary-600 text-white rounded-2xl rounded-tr-sm shadow-primary-500/20' 
            : 'bg-white/80 dark:bg-dark-200/80 backdrop-blur-md border border-gray-100 dark:border-white/5 text-gray-900 dark:text-white rounded-2xl rounded-tl-sm'}`}>
            <span data-no-localize="true">{msg.content}</span>
          </div>
          {/* Hover actions */}
          <div className={`absolute top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-0.5 ${isMine ? '-left-16' : '-right-16'}`}>
            <button onClick={onReply} className="p-1 hover:bg-white dark:hover:bg-dark-300 rounded-md transition-colors" title="Ответить">
              <ArrowUturnLeftIcon className="w-3.5 h-3.5 text-gray-400" />
            </button>
            <button onClick={onToggleEmoji} className="p-1 hover:bg-white dark:hover:bg-dark-300 rounded-md transition-colors" title="Реакция">
              <FaceSmileIcon className="w-3.5 h-3.5 text-gray-400" />
            </button>
          </div>
          {/* Emoji picker popover */}
          <AnimatePresence>
            {emojiOpen && (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                className={`absolute bottom-full mb-1 bg-white dark:bg-dark-200 rounded-xl shadow-md border border-black dark:border-gray-700 p-1.5 flex gap-0.5 z-20 ${isMine ? 'right-0' : 'left-0'}`}
                onClick={e => e.stopPropagation()}>
                {QUICK_EMOJIS.map(em => (
                  <button key={em} onClick={() => onReact(em)}
                    className="w-8 h-8 flex items-center justify-center hover:bg-white dark:hover:bg-dark-300 rounded-lg text-lg transition-colors">
                    {em}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Reactions */}
        {grouped.length > 0 && (
          <div className="flex flex-wrap gap-1 px-1">
            {grouped.map(r => (
              <button key={r.emoji} onClick={() => onReact(r.emoji)}
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs border transition-colors ${r.userIds.includes(myId || 0) ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-300 dark:border-primary-700' : 'bg-white dark:bg-dark-200 border-black dark:border-gray-700 hover:border-gray-300'}`}>
                <span>{r.emoji}</span>
                <span className="text-black dark:text-gray-400">{r.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Time + read checks */}
        <div className="flex items-center gap-1 px-1">
          <span className="text-xs text-gray-400">{fmtTime(msg.created_at)}</span>
          {msg.is_edited && <span className="text-xs text-black italic">ред.</span>}
          {isMine && (
            <span className="flex items-center" title={msg.read_by_count > 0 ? `Прочитано: ${msg.read_by_count}` : 'Отправлено'}>
              {msg.read_by_count > 0 ? (
                <span className="flex">
                  <CheckSolid className="w-3.5 h-3.5 text-blue-500" />
                  <CheckSolid className="w-3.5 h-3.5 text-blue-500 -ml-2" />
                </span>
              ) : (
                <CheckIcon className="w-3.5 h-3.5 text-gray-400" />
              )}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  )
}
