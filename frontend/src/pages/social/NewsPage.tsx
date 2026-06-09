import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import { api } from '@/services/api'
import { NewspaperIcon, CalendarIcon, TagIcon, BellIcon } from '@heroicons/react/24/outline'

interface NewsItem {
  id: number
  title: string
  content: string
  post_type: string
  tags: string[]
  cover_image_url: string | null
  is_pinned: boolean
  created_at: string
  author: { first_name: string; last_name: string } | null
}

const DEMO_NEWS: NewsItem[] = [
  {
    id: -201,
    title: 'Digital Hub запускает AI Study Week',
    content: 'На неделе пройдут практические сессии по Python, анализу данных, промпт-инжинирингу и подготовке индивидуального учебного плана.',
    post_type: 'announcement',
    tags: ['AI', 'Digital Hub', 'study-week'],
    cover_image_url: null,
    is_pinned: true,
    created_at: '2026-05-17T08:00:00Z',
    author: { first_name: 'Yassawi', last_name: 'Digital Hub' },
  },
  {
    id: -202,
    title: 'Открыта регистрация на Smart Campus Challenge',
    content: 'Студенты могут представить проекты по посещаемости, академическим рискам, чатам групп и цифровому портфолио.',
    post_type: 'event',
    tags: ['hackathon', 'smart-campus'],
    cover_image_url: null,
    is_pinned: false,
    created_at: '2026-05-16T12:30:00Z',
    author: { first_name: 'МКТУ', last_name: 'Новости' },
  },
  {
    id: -203,
    title: 'Новые материалы по информационной безопасности',
    content: 'В курсах доступны подборки по политике безопасности, сетевым основам и практическим заданиям для повторения.',
    post_type: 'news',
    tags: ['security', 'courses'],
    cover_image_url: null,
    is_pinned: false,
    created_at: '2026-05-15T10:20:00Z',
    author: { first_name: 'Кафедра', last_name: 'ПИ' },
  },
  {
    id: -204,
    title: 'Кураторы обновили график консультаций',
    content: 'Проверьте вкладку общения и напишите куратору напрямую, если нужна помощь по учебному плану или посещаемости.',
    post_type: 'discussion',
    tags: ['curator', 'chat'],
    cover_image_url: null,
    is_pinned: false,
    created_at: '2026-05-14T15:00:00Z',
    author: { first_name: 'Учебный', last_name: 'офис' },
  },
]

const categoryColors: Record<string, string> = {
  'news': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  'announcement': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  'discussion': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  'event': 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
}

const typeLabels: Record<string, string> = {
  news: 'Новости',
  announcement: 'Объявления',
  discussion: 'Обсуждение',
  event: 'Мероприятия',
}

export default function NewsPage() {
  const [news, setNews] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState('Все')

  useEffect(() => {
    api.get<NewsItem[]>('/posts/')
      .then(r => {
        const realNews = Array.isArray(r) ? r : []
        setNews([...DEMO_NEWS, ...realNews])
      })
      .catch(() => setNews(DEMO_NEWS))
      .finally(() => setLoading(false))
  }, [])

  const allTypes = ['Все', ...Array.from(new Set(news.map(n => typeLabels[n.post_type] || n.post_type)))]

  const filtered = activeCategory === 'Все'
    ? news
    : news.filter(n => (typeLabels[n.post_type] || n.post_type) === activeCategory)

  const pinned = news.find(n => n.is_pinned)
  const rest = filtered.filter(n => !n.is_pinned)

  if (loading) return <div className="text-center py-12 text-gray-500">Загрузка новостей...</div>

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-black dark:text-white">Новости</h1>
          <p className="text-black dark:text-gray-400 mt-1">Актуальные новости университета</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <BellIcon className="w-5 h-5" />
          <span>{news.length} новостей</span>
        </div>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap">
        {allTypes.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${activeCategory === cat ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400' : 'bg-white dark:bg-dark-200 text-gray-900 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-300'}`}
          >
            <TagIcon className="w-3.5 h-3.5" />
            {cat}
          </button>
        ))}
      </div>

      {/* Pinned / featured */}
      {pinned && activeCategory === 'Все' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card variant="gradient" padding="lg" className="relative overflow-hidden">
            <div className="absolute top-4 right-4 flex items-center gap-1.5 px-2.5 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 rounded-full text-xs font-medium">
              <span>📌</span> Закреплено
            </div>
            <div className="flex items-start gap-4">
              <div className="text-4xl">📰</div>
              <div className="flex-1 min-w-0">
                <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full mb-2 ${categoryColors[pinned.post_type] ?? 'bg-white text-gray-600'}`}>
                  {typeLabels[pinned.post_type] || pinned.post_type}
                </span>
                <h2 className="text-xl font-bold text-black dark:text-white">{pinned.title || 'Новость'}</h2>
                <p className="text-black dark:text-gray-300 mt-2">{pinned.content}</p>
                <p className="text-xs text-gray-600 dark:text-gray-400 mt-3 flex items-center gap-1">
                  <CalendarIcon className="w-3.5 h-3.5" />
                  {new Date(pinned.created_at).toLocaleDateString('ru-RU')}
                </p>
              </div>
            </div>
          </Card>
        </motion.div>
      )}

      {/* News grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rest.map((item, i) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
          >
            <Card hover className="cursor-pointer h-full">
              <div className="flex items-start gap-3">
                <div className="text-2xl flex-shrink-0 mt-0.5">📰</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${categoryColors[item.post_type] ?? 'bg-white text-gray-600'}`}>
                      {typeLabels[item.post_type] || item.post_type}
                    </span>
                    <span className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1 flex-shrink-0">
                      <CalendarIcon className="w-3 h-3" />
                      {new Date(item.created_at).toLocaleDateString('ru-RU')}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-white leading-tight">{item.title || 'Без заголовка'}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300 mt-1.5 line-clamp-2">{item.content}</p>
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {filtered.length === 0 && (
        <Card>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <NewspaperIcon className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-500">Нет новостей в категории «{activeCategory}»</p>
          </div>
        </Card>
      )}
    </motion.div>
  )
}
