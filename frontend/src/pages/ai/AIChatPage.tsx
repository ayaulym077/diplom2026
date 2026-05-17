import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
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
  AcademicCapIcon,
  ChartBarIcon,
  UserGroupIcon,
  ExclamationTriangleIcon,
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

const TEACHER_ROLES = ['teacher', 'curator', 'dean', 'department_head']

const studentQuickPrompts = [
  { id: 'code', name: 'Код-ревью', icon: CodeBracketIcon, color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400', prompt: 'Сделай код-ревью этого кода:\n\n```\n' },
  { id: 'explain', name: 'Объяснить тему', icon: BeakerIcon, color: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400', prompt: 'Объясни простым языком тему: ' },
  { id: 'plan', name: 'Учебный план', icon: BookOpenIcon, color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400', prompt: 'Составь подробный план изучения: ' },
  { id: 'exam', name: 'Подготовка к экзамену', icon: ClipboardDocumentListIcon, color: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400', prompt: 'Помоги подготовиться к экзамену по теме: ' },
]

const teacherQuickPrompts = [
  { id: 'analyze', name: 'Анализ успеваемости', icon: ChartBarIcon, color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400', prompt: 'Проанализируй успеваемость группы и дай рекомендации. Вот данные:\n\n' },
  { id: 'atrisk', name: 'Студенты в зоне риска', icon: ExclamationTriangleIcon, color: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400', prompt: 'Помоги выявить отстающих студентов и предложи план работы с ними. Данные:\n\n' },
  { id: 'lesson', name: 'План занятия', icon: ClipboardDocumentListIcon, color: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400', prompt: 'Составь подробный план занятия по теме: ' },
  { id: 'test', name: 'Сгенерировать тест', icon: AcademicCapIcon, color: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400', prompt: 'Сгенерируй тест из 10 вопросов по теме: ' },
  { id: 'method', name: 'Методические советы', icon: BookOpenIcon, color: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400', prompt: 'Дай методические рекомендации по преподаванию темы: ' },
  { id: 'report', name: 'Отчёт по группе', icon: UserGroupIcon, color: 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400', prompt: 'Составь отчёт по успеваемости и посещаемости группы. Сводка:\n\n' },
]

const STUDENT_WELCOME: Message = {
  id: 0,
  role: 'assistant',
  content:
    'Привет! Я ваш AI-ассистент EduAI 🧠\n\nМогу помочь с:\n- 📚 Объяснением учебных тем\n- 💻 Ревью кода и отладкой\n- 📝 Составлением учебных планов\n- 🎯 Подготовкой к экзаменам\n- 📊 Анализом ваших оценок и успеваемости\n\n**Совет:** Нажмите ⚙️ чтобы добавить контекст (ваши оценки, предметы, расписание) — тогда я буду давать более персонализированные ответы!',
  timestamp: new Date(),
}

const TEACHER_WELCOME: Message = {
  id: 0,
  role: 'assistant',
  content:
    'Здравствуйте! Я AI-ассистент для преподавателей EduAI 🧠\n\nЯ могу помочь вам с:\n- 📊 Анализом успеваемости групп и студентов\n- ⚠️ Выявлением отстающих студентов\n- 📝 Составлением планов занятий и тестов\n- 📋 Генерацией отчётов по группам\n- 💡 Методическими рекомендациями\n- 🎓 Созданием индивидуальных планов для студентов\n\n**Совет:** Нажмите ⚙️ чтобы добавить контекст (группы, предметы, статистику) — тогда ответы будут персонализированными!',
  timestamp: new Date(),
}

const generateFallbackResponse = (_query: string): string => {
  const responses = [
    'Отличный вопрос! Давайте разберём это подробнее.\n\n**В контексте вашего обучения:**\n\n1. **Основы** — важно понять базовые принципы\n2. **Практика** — регулярные упражнения помогут закрепить материал\n3. **Применение** — попробуйте использовать знания в реальных проектах\n\nЕсли нужна более конкретная информация — уточните вопрос!',
    'Я проанализировал ваш запрос и могу предложить следующее:\n\n📚 **Рекомендуемые ресурсы:**\n- Учебник по теме\n- Видеолекции на платформе\n- Практические задания\n\n💡 **Совет:** Разбейте материал на небольшие части и изучайте постепенно.',
    'Хороший вопрос! Вот что важно знать:\n\nЭта тема является ключевой частью программы обучения. Рекомендую:\n\n1. Начать с обзора основных концепций\n2. Выполнить практические упражнения\n3. Проверить понимание с помощью тестов\n\nЕсли нужна помощь — обращайтесь!',
  ]
  return responses[Math.floor(Math.random() * responses.length)]
}

export default function AIChatPage() {
  const { user } = useAuthStore()
  const isTeacher = TEACHER_ROLES.includes(user?.role ?? '')
  const quickPrompts = isTeacher ? teacherQuickPrompts : studentQuickPrompts
  const WELCOME_MESSAGE = isTeacher ? TEACHER_WELCOME : STUDENT_WELCOME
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

  const messagesContainerRef = useRef<HTMLDivElement>(null)

  // Smart auto-scroll: only scroll down if currently near the bottom
  useEffect(() => {
    if (messagesContainerRef.current) {
      const container = messagesContainerRef.current
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 200
      if (isNearBottom) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      }
    }
  }, [messages, isTyping])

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
      ? `[Мой контекст:\n${contextText}\n]\n\n${input}`
      : input

    const userMessage: Message = { id: Date.now(), role: 'user', content: input, timestamp: new Date() }
    setMessages((prev) => [...prev, userMessage])
    const query = fullMessage
    setInput('')
    setIsTyping(true)

    // Force scroll immediately when user sends a message
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 50)

    try {
      const response = await aiService.sendMessage({ chat_id: activeChat || undefined, message: query })
      const r = response as unknown as { content: string; chat_id?: number }
      const content = r.content || ''
      if (r.chat_id && !activeChat) { setActiveChat(r.chat_id); await loadChats() }
      else { loadChats() }
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: 'assistant', content: content || 'Не удалось получить ответ.', timestamp: new Date() }])
    } catch (err: unknown) {
      const errWithChatId = err as { chat_id?: number }
      if (errWithChatId?.chat_id && !activeChat) {
        setActiveChat(errWithChatId.chat_id)
        loadChats()
      }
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
    <div className="h-[calc(100vh-5.5rem)] w-full max-w-[1400px] mx-auto rounded-[2rem] bg-white/70 dark:bg-dark-100/60 backdrop-blur-3xl border border-white/60 dark:border-white/10 shadow-[0_8px_40px_rgba(0,0,0,0.06)] dark:shadow-[0_8px_40px_rgba(0,0,0,0.4)] flex overflow-hidden relative -mt-3">
      {/* Absolute glow effects behind the chat */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-primary-500/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-secondary-500/10 blur-[100px] pointer-events-none" />

      {/* Sidebar – chat list */}
      <div className="w-64 lg:w-72 flex-shrink-0 flex flex-col bg-transparent relative z-10 border-r border-gray-200/50 dark:border-white/5">
        <div className="p-5">
          <button
            onClick={handleNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-gradient-to-r from-primary-500 to-secondary-500 hover:scale-[1.02] text-white rounded-2xl shadow-md font-bold transition-all duration-300"
          >
            <PlusIcon className="w-5 h-5 flex-shrink-0" /> <span className="tracking-wide">Новый чат</span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 space-y-1.5 hide-scrollbar">
          {isLoadingChats ? (
            <div className="text-center py-8 text-black dark:text-gray-400 text-sm">Загрузка...</div>
          ) : chats.length === 0 ? (
            <div className="text-center py-8 text-black dark:text-gray-400 text-sm">Нет чатов</div>
          ) : (
            chats.map((chat) => (
              <div
                key={chat.id}
                onClick={() => setActiveChat(chat.id)}
                className={`group flex items-center gap-3 px-3 py-3 rounded-2xl cursor-pointer transition-all duration-300 ${activeChat === chat.id
                    ? 'bg-white shadow-sm dark:bg-white/10 text-primary-600 dark:text-white'
                    : 'hover:bg-white/50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-400'
                  }`}
              >
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${activeChat === chat.id ? 'bg-primary-50 dark:bg-primary-500/20 text-primary-600' : 'bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-500'}`}>
                  <ChatBubbleLeftRightIcon className="w-4 h-4" />
                </div>
                <span className="text-[13px] font-semibold truncate flex-1 leading-none">{chat.title}</span>
                <button
                  onClick={(e) => handleDeleteChat(chat.id, e)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/20 text-gray-400 rounded-lg transition-all"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
        <div className="p-5 mt-auto">
          <div className="flex items-center gap-3 px-3 py-2 bg-white/40 dark:bg-black/20 rounded-xl text-[11px] uppercase tracking-widest text-gray-500 dark:text-gray-400 font-bold backdrop-blur-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>Online</span>
          </div>
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col relative z-10 bg-white/30 dark:bg-black/10">
        {/* Chat header */}
        <div className="px-8 py-5 flex items-center justify-between flex-shrink-0 backdrop-blur-md bg-white/40 dark:bg-dark-100/40 border-b border-gray-200/50 dark:border-white/5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center shadow-lg shadow-primary-500/20">
              <SparklesIcon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-display font-extrabold text-gray-900 dark:text-white tracking-tight leading-tight">AI Чат</h2>
              <p className="text-[13px] font-medium text-gray-500 dark:text-gray-400">Ваш личный интеллектуальный помощник</p>
            </div>
          </div>
          <button
            onClick={() => setShowContext(!showContext)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${showContext || contextText
                ? 'bg-primary-50 dark:bg-primary-500/20 text-primary-600 dark:text-primary-300 ring-1 ring-primary-500/30'
                : 'bg-white/60 dark:bg-dark-200/50 text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-dark-200 shadow-sm'
              }`}
            title="Мой контекст (оценки, предметы, план)"
          >
            <AdjustmentsHorizontalIcon className="w-4.5 h-4.5" />
            <span className="hidden sm:inline">Контекст</span>
            {contextText && <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse ml-1" />}
          </button>
        </div>

        {/* Context panel */}
        <AnimatePresence>
          {showContext && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-white/40 dark:border-white/5 overflow-hidden backdrop-blur-md bg-white/60 dark:bg-dark-200/60"
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-bold text-gray-800 dark:text-gray-200 tracking-wide uppercase">
                    📋 Настройки контекста
                  </p>
                  <button onClick={() => setShowContext(false)} className="p-1.5 hover:bg-gray-200 dark:hover:bg-white/10 rounded-lg transition-colors">
                    <XMarkIcon className="w-5 h-5 text-gray-500" />
                  </button>
                </div>
                <p className="text-[13px] text-gray-600 dark:text-gray-400 mb-3 font-medium">
                  {isTeacher
                    ? 'Вставьте данные о группах, студентах, оценках — AI будет учитывать это при ответах.'
                    : 'Вставьте ваши оценки, расписание, учебный план — AI будет учитывать это при ответах.'}
                </p>
                <textarea
                  value={contextText}
                  onChange={(e) => setContextText(e.target.value)}
                  placeholder={isTeacher
                    ? "Пример:\nМои предметы: Программирование, Базы данных\nГруппа ИС-22-1: 25 студентов, средний GPA 3.2\nОтстающие: Иванов (2.1), Петров (2.4)\nЦель: улучшить успеваемость группы..."
                    : "Пример:\nМои предметы: Программирование (5), Математика (3), Английский (4)\nГруппа: ИС-22-1\nТекущий семестр: 4\nЦель: сдать экзамен по математике на 4..."}
                  className="w-full h-32 resize-none rounded-2xl border border-gray-200 dark:border-white/10 bg-white/50 dark:bg-black/20 text-[13px] text-gray-900 dark:text-gray-100 p-4 focus:outline-none focus:ring-2 focus:ring-primary-500 placeholder:text-gray-400 dark:placeholder:text-gray-600 shadow-inner-sm"
                />
                {contextText && (
                  <button
                    onClick={() => setContextText('')}
                    className="mt-3 text-[13px] font-bold text-red-500 hover:text-red-600 transition-colors uppercase tracking-wider"
                  >
                    Очистить данные
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages */}
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto px-6 lg:px-12 py-6 space-y-6 scroll-smooth">
          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className={`flex gap-4 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.role === 'assistant' && (
                <div className="w-10 h-10 rounded-[1rem] bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center flex-shrink-0 mt-1 shadow-md shadow-primary-500/20">
                  <SparklesIcon className="w-5 h-5 text-white" />
                </div>
              )}
              <div
                className={`max-w-[85%] sm:max-w-[80%] lg:max-w-[75%] rounded-2xl px-5 py-3.5 shadow-sm 
                  ${message.role === 'user'
                    ? 'bg-gradient-to-br from-primary-500 to-primary-600 text-white rounded-tr-sm shadow-md shadow-primary-500/20'
                    : 'bg-white/90 dark:bg-dark-200/90 backdrop-blur-md text-gray-900 dark:text-gray-100 rounded-tl-sm border border-gray-200/50 dark:border-white/5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)]'
                  }`}
              >
                {message.role === 'assistant' ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none text-gray-900 dark:text-gray-100 leading-relaxed font-normal assistant-chat-content [&>p:first-child]:mt-0 [&>p:last-child]:mb-0">
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-[14px] sm:text-[15px] font-medium leading-relaxed whitespace-pre-wrap">{message.content}</p>
                )}
                <div className="flex justify-end mt-1.5">
                  <p className={`text-[10px] font-bold tracking-widest uppercase opacity-60 ${message.role === 'user' ? 'text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                    {message.timestamp.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
              {message.role === 'user' && (
                <div className="w-10 h-10 rounded-[1rem] bg-gradient-to-br from-accent-400 to-accent-600 flex items-center justify-center flex-shrink-0 mt-1 shadow-md shadow-accent-500/20">
                  <span className="text-sm font-bold text-white">{user?.first_name?.[0] || 'U'}</span>
                </div>
              )}
            </motion.div>
          ))}
          {isTyping && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-4 justify-start">
              <div className="w-10 h-10 rounded-[1rem] bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center flex-shrink-0 mt-1 shadow-md shadow-primary-500/20">
                <SparklesIcon className="w-5 h-5 text-white" />
              </div>
              <div className="bg-white dark:bg-dark-100/90 backdrop-blur-md rounded-[1.8rem] rounded-tl-lg px-6 py-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-gray-200/50 dark:border-white/5">
                <div className="flex gap-1.5 items-center h-5">
                  {[0, 1, 2].map((i) => (
                    <motion.div key={i} animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.2 }}
                      className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-primary-400 to-secondary-400" />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} className="h-4" />
        </div>

        {/* Quick prompts & Input area */}
        <div className="px-6 lg:px-12 pb-6 pt-4 flex-shrink-0">
          {/* Quick prompts */}
          {messages.length <= 1 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              {quickPrompts.map((qp) => (
                <button
                  key={qp.id}
                  onClick={() => handleQuickPrompt(qp.prompt)}
                  className={`flex items-center gap-3 p-3 lg:p-4 rounded-2xl text-[13px] font-bold transition-all hover:scale-[1.02] shadow-sm hover:shadow-md ${qp.color}`}
                >
                  <div className="p-2 rounded-xl bg-white/50 dark:bg-black/20 flex-shrink-0">
                    <qp.icon className="w-5 h-5" />
                  </div>
                  <span className="text-left leading-tight text-gray-800 dark:text-gray-200">{qp.name}</span>
                </button>
              ))}
            </div>
          )}

          {/* Input container */}
          <div className="relative max-w-4xl mx-auto">
            <form onSubmit={handleSubmit} className="flex gap-3 items-end bg-white/90 dark:bg-dark-200/90 backdrop-blur-2xl border border-gray-200 shadow-[0_4px_30px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.5)] dark:border-white/10 rounded-[2rem] p-2.5 pl-6 transition-all focus-within:ring-2 focus-within:ring-primary-500/50">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px' }}
                onKeyDown={handleKeyDown}
                placeholder="Спросить о чем угодно... (Enter)"
                rows={1}
                className="flex-1 py-3.5 resize-none bg-transparent text-[15px] text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none font-medium min-h-[50px] scrollbar-hide"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="w-12 h-12 mb-0.5 flex items-center justify-center rounded-[1.3rem] bg-gray-900 hover:bg-black dark:bg-white dark:hover:bg-gray-100 disabled:opacity-30 disabled:hover:scale-100 hover:scale-105 shadow-md shadow-black/10 dark:shadow-white/10 dark:text-black text-white transition-all flex-shrink-0"
              >
                <PaperAirplaneIcon className="w-5 h-5 -ml-0.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
