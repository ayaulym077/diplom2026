import { useState, useEffect } from 'react'
import { PaintBrushIcon } from '@heroicons/react/24/outline'
import { motion, AnimatePresence } from 'framer-motion'

export default function DesignToggle() {
  const [isRedesign, setIsRedesign] = useState(() => {
    // Check local storage for preference, default to false
    return localStorage.getItem('theme-redesign') === 'true'
  })
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    if (isRedesign) {
      root.classList.add('theme-redesign')
    } else {
      root.classList.remove('theme-redesign')
    }
    localStorage.setItem('theme-redesign', String(isRedesign))
  }, [isRedesign])

  return (
    <div className="fixed max-lg:bottom-28 max-lg:left-4 lg:bottom-4 lg:left-4 z-[100] font-sans">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-16 left-0 bg-white dark:bg-dark-100 rounded-xl shadow-xl border border-gray-200 dark:border-white/10 p-4 w-64"
          >
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
              <PaintBrushIcon className="w-4 h-4 text-primary-500" />
              Версия дизайна
            </h3>
            
            <div className="flex bg-gray-100 dark:bg-dark-200 p-1 rounded-lg">
              <button
                onClick={() => setIsRedesign(false)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                  !isRedesign 
                    ? 'bg-white dark:bg-dark-100 text-primary-600 dark:text-primary-400 shadow-sm' 
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Классика (Old)
              </button>
              <button
                onClick={() => setIsRedesign(true)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                  isRedesign 
                    ? 'bg-white dark:bg-dark-100 text-primary-600 dark:text-primary-400 shadow-sm' 
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Модерн (New)
              </button>
            </div>
            
            <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-3 text-center leading-tight">
              Включите "Модерн" для нового чистого стиля и лучшей мобильной адаптации. Не влияет на функционал.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-center w-12 h-12 bg-white dark:bg-dark-100 rounded-full shadow-lg border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-200 hover:text-primary-500 transition-all focus:outline-none focus:ring-2 focus:ring-primary-500/50"
        title="Настройки дизайна"
      >
        <PaintBrushIcon className="w-6 h-6" />
        {isRedesign && (
          <span className="absolute top-0 right-0 w-3 h-3 bg-primary-500 border-2 border-white dark:border-dark-100 rounded-full" />
        )}
      </button>
    </div>
  )
}
