import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import { BookOpenIcon, ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline'
import api from '@/services/api'

interface Course {
  id: number
  title: string
  description: string | null
  platform: string | null
  url: string | null
  category: string | null
  level: string | null
  duration_hours: number | null
  rating: number | null
}

const LEVEL_LABELS: Record<string, string> = {
  beginner: 'Начинающий',
  intermediate: 'Средний',
  advanced: 'Продвинутый',
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<Course[]>('/courses')
      .then(setCourses)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">Курсы</h1>
        <p className="text-black dark:text-gray-400 mt-1">Внешние курсы и материалы для обучения</p>
      </div>

      {courses.length === 0 && (
        <Card>
          <div className="text-center py-10">
            <BookOpenIcon className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-500">Курсы пока не добавлены</p>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {courses.map((course) => (
          <Card key={course.id} hover>
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-blue-100 dark:bg-blue-900/30">
                <BookOpenIcon className="w-6 h-6 text-blue-500" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-black dark:text-white">{course.title}</h3>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {course.platform && <span className="text-sm text-gray-500">{course.platform}</span>}
                  {course.duration_hours != null && <span className="text-sm text-gray-400">• {course.duration_hours} ч.</span>}
                  {course.level && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white dark:bg-gray-800 text-black dark:text-gray-400">
                      {LEVEL_LABELS[course.level] ?? course.level}
                    </span>
                  )}
                </div>
                {course.description && (
                  <p className="text-sm text-black mt-2 line-clamp-2">{course.description}</p>
                )}
                {course.url && (
                  <a href={course.url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-primary-500 hover:text-primary-600 mt-2">
                    Перейти <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </motion.div>
  )
}
