import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui'
import { api } from '@/services/api'
import { UserGroupIcon } from '@heroicons/react/24/outline'

interface GroupItem {
  id: number
  name: string
  course_year: number
  enrollment_year: number
  students_count: number | null
  is_active: boolean
}

export default function GroupsPage() {
  const [groups, setGroups] = useState<GroupItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<{ items: GroupItem[]; total: number }>('/groups/')
      .then(r => setGroups(r.items))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center py-12 text-gray-500">Загрузка групп...</div>

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">Группы</h1>
        <p className="text-black dark:text-gray-400 mt-1">Учебные группы университета</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {groups.map((group) => (
          <Link key={group.id} to={`/groups/${group.id}`}>
            <Card hover className="h-full">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center">
                  <UserGroupIcon className="w-7 h-7 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-black dark:text-white">{group.name}</h3>
                  <p className="text-sm text-gray-500">{group.enrollment_year} год набора</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div className="text-center">
                  <p className="text-xl font-bold text-primary-500">{group.students_count ?? '—'}</p>
                  <p className="text-xs text-gray-500">Студентов</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-secondary-500">{group.course_year}</p>
                  <p className="text-xs text-gray-500">Курс</p>
                </div>
              </div>
            </Card>
          </Link>
        ))}
        {groups.length === 0 && <p className="text-gray-500 col-span-3 text-center py-8">Нет данных о группах</p>}
      </div>
    </motion.div>
  )
}
