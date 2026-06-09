import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card } from '@/components/ui'
import { useAuthStore } from '@/store/authStore'
import { api } from '@/services/api'
import { HeartIcon, ChatBubbleLeftIcon, PaperAirplaneIcon, PhotoIcon } from '@heroicons/react/24/outline'
import { HeartIcon as HeartSolidIcon } from '@heroicons/react/24/solid'
import { toast } from 'react-hot-toast'

interface CommentData {
  id: number
  content: string
  created_at: string
  author: { id: number; first_name: string; last_name: string } | null
}

interface PostData {
  id: number
  title: string
  content: string
  post_type: string
  cover_image_url: string | null
  likes_count: number
  comments_count: number
  created_at: string
  liked_by_me: boolean
  author: { id: number; first_name: string; last_name: string } | null
}

interface PostUI extends PostData {
  comments: CommentData[]
  showComments: boolean
}

const DEMO_POSTS: PostData[] = [
  {
    id: -101,
    title: 'AI Study Jam',
    content: 'Сегодня в Digital Hub разбираем, как превращать слабые темы из силлабуса в недельный план повторения. Можно прийти со своими оценками и вопросами.',
    post_type: 'event',
    cover_image_url: null,
    likes_count: 24,
    comments_count: 3,
    created_at: '2026-05-17T09:30:00Z',
    liked_by_me: false,
    author: { id: -1, first_name: 'Yassawi', last_name: 'Digital Hub' },
  },
  {
    id: -102,
    title: 'Практика по Python',
    content: 'Группа ААЖ-211 открыла общий разбор задач по файлам, словарям и функциям. Материалы закрепим в чате группы после занятия.',
    post_type: 'discussion',
    cover_image_url: null,
    likes_count: 18,
    comments_count: 2,
    created_at: '2026-05-16T14:10:00Z',
    liked_by_me: true,
    author: { id: -2, first_name: 'Айдана', last_name: 'Серикова' },
  },
  {
    id: -103,
    title: 'Команда на Smart Campus',
    content: 'Ищем участников в мини-команду: frontend, аналитика данных и UX. Тема проекта — посещаемость, ранние риски и персональные рекомендации.',
    post_type: 'news',
    cover_image_url: null,
    likes_count: 31,
    comments_count: 5,
    created_at: '2026-05-15T11:45:00Z',
    liked_by_me: false,
    author: { id: -3, first_name: 'Марат', last_name: 'Ахметов' },
  },
]

const DEMO_COMMENTS: Record<number, CommentData[]> = {
  [-101]: [
    { id: -1001, content: 'Можно ли прийти с ноутбуком и своим планом?', created_at: '2026-05-17T10:00:00Z', author: { id: -4, first_name: 'Дана', last_name: 'Ораз' } },
    { id: -1002, content: 'Да, будет практический разбор по вашим темам.', created_at: '2026-05-17T10:08:00Z', author: { id: -1, first_name: 'Yassawi', last_name: 'Digital Hub' } },
  ],
  [-102]: [
    { id: -1003, content: 'Добавьте, пожалуйста, задачи по CSV.', created_at: '2026-05-16T15:30:00Z', author: { id: -5, first_name: 'Ерлан', last_name: 'Маратов' } },
  ],
}

function getInitials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}
function avatarColor(name: string) {
  const colors = ['from-blue-400 to-blue-600', 'from-green-400 to-green-600', 'from-purple-400 to-purple-600', 'from-orange-400 to-orange-600', 'from-pink-400 to-pink-600', 'from-teal-400 to-teal-600']
  return colors[name.charCodeAt(0) % colors.length]
}
function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const sz = size === 'sm' ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm'
  return (
    <div className={`${sz} rounded-full bg-gradient-to-br ${avatarColor(name)} flex items-center justify-center flex-shrink-0`}>
      <span className="font-semibold text-white">{getInitials(name)}</span>
    </div>
  )
}

export default function PostsPage() {
  const { user } = useAuthStore()
  const authorName = user ? `${user.first_name} ${user.last_name}` : 'Вы'
  const [posts, setPosts] = useState<PostUI[]>([])
  const [newContent, setNewContent] = useState('')
  const [commentInputs, setCommentInputs] = useState<Record<number, string>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<PostData[]>('/posts/')
      .then(r => {
        const realPosts = Array.isArray(r) ? r : []
        setPosts([...DEMO_POSTS, ...realPosts].map((p: PostData) => ({ ...p, comments: [], showComments: false })))
      })
      .catch(() => {
        setPosts(DEMO_POSTS.map((p) => ({ ...p, comments: [], showComments: false })))
      })
      .finally(() => setLoading(false))
  }, [])

  function authorFullName(a: { first_name: string; last_name: string } | null) {
    return a ? `${a.first_name} ${a.last_name}` : 'Аноним'
  }

  const handleLike = async (id: number) => {
    if (id < 0) {
      setPosts(prev => prev.map(p => p.id === id ? {
        ...p,
        liked_by_me: !p.liked_by_me,
        likes_count: p.liked_by_me ? Math.max(0, p.likes_count - 1) : p.likes_count + 1,
      } : p))
      return
    }
    try {
      const r = await api.post<{ liked: boolean; likes_count: number }>(`/posts/${id}/like`)
      setPosts(prev => prev.map(p => p.id === id ? { ...p, liked_by_me: r.liked, likes_count: r.likes_count } : p))
    } catch { /* silent */ }
  }

  const toggleComments = async (id: number) => {
    const post = posts.find(p => p.id === id)
    if (!post) return
    if (id < 0) {
      setPosts(prev => prev.map(p => p.id === id
        ? { ...p, comments: p.comments.length ? p.comments : (DEMO_COMMENTS[id] || []), showComments: !p.showComments }
        : p
      ))
      return
    }
    if (!post.showComments && post.comments.length === 0) {
      try {
        const r = await api.get<CommentData[]>(`/posts/${id}/comments`)
        setPosts(prev => prev.map(p => p.id === id ? { ...p, comments: r, showComments: true } : p))
        return
      } catch { /* silent */ }
    }
    setPosts(prev => prev.map(p => p.id === id ? { ...p, showComments: !p.showComments } : p))
  }

  const handleAddComment = async (postId: number) => {
    const content = (commentInputs[postId] || '').trim()
    if (!content) return
    if (postId < 0) {
      const localComment: CommentData = {
        id: Date.now() * -1,
        content,
        created_at: new Date().toISOString(),
        author: user ? { id: Number((user as any).id || 0), first_name: user.first_name, last_name: user.last_name } : null,
      }
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, comments: [...p.comments, localComment], comments_count: p.comments_count + 1, showComments: true } : p))
      setCommentInputs(prev => ({ ...prev, [postId]: '' }))
      return
    }
    try {
      const r = await api.post<CommentData>(`/posts/${postId}/comments`, { content })
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, comments: [...p.comments, r], comments_count: p.comments_count + 1, showComments: true } : p))
      setCommentInputs(prev => ({ ...prev, [postId]: '' }))
    } catch { toast.error('Ошибка отправки') }
  }

  const handlePublish = async () => {
    const content = newContent.trim()
    if (!content) { toast.error('Напишите что-нибудь!'); return }
    try {
      const r = await api.post<PostData>('/posts/', { content, title: '', post_type: 'discussion' })
      setPosts(prev => [{ ...r, comments: [], showComments: false }, ...prev])
      setNewContent('')
      toast.success('Пост опубликован!')
    } catch { toast.error('Ошибка публикации') }
  }

  if (loading) return <div className="text-center py-12 text-gray-500">Загрузка ленты...</div>

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-6xl mx-auto pb-10">

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-black dark:text-white">Посты сообщества</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Живые обсуждения, учебные объявления и идеи студентов</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">

        {/* Left Sidebar - Profile & Nav */}
        <div className="hidden lg:block lg:col-span-1 space-y-6 sticky top-24">
          <Card className="p-5 text-center shadow-sm">
            <div className="flex justify-center mb-3">
              <Avatar name={authorName} />
            </div>
            <h2 className="font-bold text-gray-900 dark:text-white">{authorName}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">{user?.email || 'Студент'}</p>
            <div className="flex justify-around border-t border-gray-200 dark:border-gray-800 pt-4 px-2">
              <div className="text-center">
                <p className="text-lg font-bold text-gray-900 dark:text-white">{posts.length}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Постов</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-gray-900 dark:text-white">{posts.reduce((sum, post) => sum + post.likes_count, 0)}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Реакций</p>
              </div>
            </div>
          </Card>

          <Card className="p-3 shadow-sm">
            <nav className="space-y-1">
              <a href="#" className="block px-3 py-2.5 text-sm font-medium rounded-xl bg-gradient-to-r from-primary-500/10 to-primary-500/5 text-primary-600 dark:from-primary-500/20 dark:to-transparent dark:text-primary-400 border border-primary-500/20">Горячее в ленте</a>
              <a href="#" className="block px-3 py-2.5 text-sm font-medium rounded-xl text-gray-700 dark:text-gray-300 hover:bg-white dark:hover:bg-dark-200 transition-colors">Сохраненное</a>
              <a href="#" className="block px-3 py-2.5 text-sm font-medium rounded-xl text-gray-700 dark:text-gray-300 hover:bg-white dark:hover:bg-dark-200 transition-colors">Мои группы</a>
              <a href="#" className="block px-3 py-2.5 text-sm font-medium rounded-xl text-gray-700 dark:text-gray-300 hover:bg-white dark:hover:bg-dark-200 transition-colors">Статистика активности</a>
            </nav>
          </Card>
        </div>

        {/* Feed Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Composer */}
          <Card className="p-4 shadow-sm border border-primary-500/20 dark:border-primary-500/30">
            <div className="flex gap-3">
              <Avatar name={authorName} />
              <textarea
                value={newContent} onChange={(e) => setNewContent(e.target.value)}
                placeholder="Что нового в университете?"
                className="flex-1 p-3 rounded-xl border border-gray-300 dark:border-white/10 bg-white dark:bg-dark-200/50 resize-none text-sm text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all shadow-inner"
                rows={3}
              />
            </div>
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-black dark:border-white/10">
              <button className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-primary-500 transition-colors px-3 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-200">
                <PhotoIcon className="w-4 h-4" /> Прикрепить фото
              </button>
              <button onClick={handlePublish} disabled={!newContent.trim()}
                className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-primary-500 to-secondary-500 hover:from-primary-600 hover:to-secondary-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-xl transition-all hover:shadow-glow hover:-translate-y-0.5">
                <PaperAirplaneIcon className="w-4 h-4 -mr-1" /> Опубликовать
              </button>
            </div>
          </Card>

          {/* Feed List */}
          <AnimatePresence initial={false}>
            {posts.map((post) => (
              <motion.div key={post.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.3 }}>
                <Card className="hover:-translate-y-1 hover:shadow-glow transition-all duration-300">
                  <div className="p-5">
                    <div className="flex items-center gap-3 mb-3">
                      <Avatar name={authorFullName(post.author)} />
                      <div>
                        <p className="font-semibold text-sm text-black dark:text-white hover:text-primary-500 cursor-pointer transition-colors">{authorFullName(post.author)}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{new Date(post.created_at).toLocaleDateString('ru-RU')}</p>
                      </div>
                    </div>

                    {post.title && <h3 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">{post.title}</h3>}
                    <p className="text-black dark:text-gray-200 text-sm leading-relaxed whitespace-pre-line">{post.content}</p>

                    {post.cover_image_url && <div className="mt-3 rounded-xl overflow-hidden shadow-sm"><img src={post.cover_image_url} alt="" className="w-full object-cover max-h-96" /></div>}

                    {/* Actions */}
                    <div className="flex items-center gap-4 mt-4 pt-3 border-t border-black dark:border-white/5">
                      <button onClick={() => handleLike(post.id)}
                        className={`flex items-center gap-1.5 text-sm font-medium transition-colors px-2.5 py-1.5 rounded-lg ${post.liked_by_me ? 'text-red-500 bg-red-50 dark:bg-red-900/20' : 'text-gray-600 dark:text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10'}`}>
                        {post.liked_by_me ? <HeartSolidIcon className="w-5 h-5" /> : <HeartIcon className="w-5 h-5" />}
                        <span>{post.likes_count}</span>
                      </button>

                      <button onClick={() => toggleComments(post.id)}
                        className={`flex items-center gap-1.5 text-sm font-medium transition-colors px-2.5 py-1.5 rounded-lg ${post.showComments ? 'text-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'text-gray-600 dark:text-gray-400 hover:text-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/10'}`}>
                        <ChatBubbleLeftIcon className="w-5 h-5" />
                        <span>{post.comments_count} комментариев</span>
                      </button>
                    </div>
                  </div>

                  {/* Comments */}
                  <AnimatePresence>
                    {post.showComments && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                        className="bg-white dark:bg-dark-200/50 border-t border-black dark:border-white/5 rounded-b-2xl overflow-hidden p-5 space-y-4">
                        {post.comments.map((c) => (
                          <div key={c.id} className="flex gap-3">
                            <Avatar name={authorFullName(c.author)} size="sm" />
                            <div className="flex-1 bg-white dark:bg-dark-100 border border-black dark:border-white/5 rounded-2xl rounded-tl-none px-4 py-3 shadow-sm">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs font-semibold text-black dark:text-white cursor-pointer hover:text-primary-500 transition-colors">{authorFullName(c.author)}</span>
                                <span className="text-xs text-gray-400">{new Date(c.created_at).toLocaleDateString('ru-RU')}</span>
                              </div>
                              <p className="text-sm text-black dark:text-gray-300">{c.content}</p>
                            </div>
                          </div>
                        ))}
                        {/* Comment input */}
                        <div className="flex gap-3 pt-2">
                          <Avatar name={authorName} size="sm" />
                          <div className="flex-1 flex gap-2">
                            <input type="text" value={commentInputs[post.id] || ''}
                              onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))}
                              onKeyDown={(e) => { if (e.key === 'Enter') handleAddComment(post.id) }}
                              placeholder="Оставить комментарий..."
                              className="flex-1 px-4 py-2.5 text-sm bg-white dark:bg-dark-100 border border-gray-300 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all shadow-inner" />
                            <button onClick={() => handleAddComment(post.id)} disabled={!(commentInputs[post.id] || '').trim()}
                              className="px-4 py-2 bg-primary-500 hover:bg-primary-600 disabled:opacity-40 text-white rounded-xl transition-all shadow-sm hover:shadow-md disabled:shadow-none hover:-translate-y-0.5 disabled:translate-y-0">
                              <PaperAirplaneIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Right Sidebar - Trends & Suggestions */}
        <div className="hidden lg:block lg:col-span-1 space-y-6 sticky top-24">
          <Card className="p-5 shadow-sm">
            <h3 className="font-bold text-black dark:text-white mb-4">Тренды МКТУ</h3>
            <div className="space-y-4">
              {[
                { tag: '#hackathon2026', count: '1.2k' },
                { tag: '#exams', count: '850' },
                { tag: '#ai_development', count: '542' },
                { tag: '#spring_fest', count: '320' }
              ].map(({ tag, count }) => (
                <div key={tag} className="flex justify-between items-center group cursor-pointer">
                  <p className="text-sm font-medium text-black dark:text-gray-400 group-hover:text-primary-500 transition-colors">{tag}</p>
                  <span className="text-xs text-gray-600 dark:text-gray-300 bg-white dark:bg-dark-200 px-2 py-0.5 rounded-md">{count}</span>
                </div>
              ))}
            </div>
            <button className="w-full mt-4 text-xs text-primary-500 hover:text-primary-600 font-medium text-center">Все тренды</button>
          </Card>

          <Card className="p-5 shadow-sm">
            <h3 className="font-bold text-black dark:text-white mb-4">Кого читать</h3>
            <div className="space-y-4">
              {['Ерлан Маратов', 'Айдана Серикова', 'Проф. Смит'].map(name => (
                <div key={name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2 cursor-pointer group">
                    <Avatar name={name} size="sm" />
                    <div>
                      <p className="text-sm font-medium text-black dark:text-white group-hover:text-primary-500 transition-colors truncate max-w-[80px] xl:max-w-[100px]">{name}</p>
                    </div>
                  </div>
                  <button className="text-xs px-2.5 py-1.5 bg-white dark:bg-dark-200 hover:bg-white dark:hover:bg-dark-300 text-black dark:text-gray-300 font-medium rounded-lg transition-colors border border-black dark:border-white/5">Читать</button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </motion.div>
  )
}
