import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card } from '@/components/ui'
import { api } from '@/services/api'
import { BuildingLibraryIcon } from '@heroicons/react/24/outline'

interface Faculty {
  id: number
  name: string
  code: string
  description: string | null
  is_active: boolean
}

export default function FacultiesPage() {
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get<Faculty[]>('/faculties/')
      .then(r => setFaculties(r))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center py-12 text-gray-500">Загрузка факультетов...</div>

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">Факультеты</h1>
        <p className="text-black dark:text-gray-400 mt-1">Факультеты университета</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {faculties.map((faculty) => (
          <Card key={faculty.id} hover className="cursor-pointer">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center flex-shrink-0">
                <BuildingLibraryIcon className="w-8 h-8 text-white" />
              </div>
              <div className="flex-1">
                <span className="text-xs font-medium text-primary-500 bg-primary-50 dark:bg-primary-900/20 px-2 py-0.5 rounded-full">{faculty.code}</span>
                <h3 className="text-lg font-semibold text-black dark:text-white mt-2">{faculty.name}</h3>
                {faculty.description && <p className="text-sm text-gray-500 mt-1">{faculty.description}</p>}
              </div>
            </div>
          </Card>
        ))}
        {faculties.length === 0 && <p className="text-gray-500 col-span-2 text-center py-8">Нет данных о факультетах</p>}
      </div>
    </motion.div>
  )
}
