import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardHeader, Button } from '@/components/ui'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  PaperAirplaneIcon,
  LinkIcon,
  BellIcon,
  BellSlashIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

interface TgBinding {
  telegram_chat_id: string; telegram_username?: string
  notify_warnings: boolean; notify_streaks: boolean
  notify_repetitions: boolean; notify_recommendations: boolean
  is_active: boolean
}

export default function TelegramSettingsPage() {
  const [binding, setBinding] = useState<TgBinding | null>(null)
  const [, setLoading] = useState(true)
  const [chatId, setChatId] = useState('')
  const [username, setUsername] = useState('')
  const [binding_, setBinding_] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await smartService.getTelegramBinding()
      setBinding(res as any)
    } catch {
      setBinding(null)
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const bind = async () => {
    if (!chatId.trim()) { toast.error('Введите Chat ID'); return }
    setBinding_(true)
    try {
      await smartService.bindTelegram({ telegram_chat_id: chatId.trim(), telegram_username: username.trim() || undefined })
      toast.success('Telegram привязан!')
      await load()
    } catch { toast.error('Ошибка привязки') } finally { setBinding_(false) }
  }

  const toggleSetting = async (key: string, value: boolean) => {
    try {
      await smartService.updateTelegramSettings({ [key]: value })
      setBinding(prev => prev ? { ...prev, [key]: value } : prev)
      toast.success('Настройка обновлена')
    } catch { toast.error('Ошибка') }
  }

  const settings = [
    { key: 'notify_warnings', label: 'Предупреждения о рисках', desc: 'Уведомления при обнаружении академических рисков' },
    { key: 'notify_streaks', label: 'Стрики и достижения', desc: 'Напоминания о поддержании стрика' },
    { key: 'notify_repetitions', label: 'Повторение карточек', desc: 'Напоминания о карточках на повторение' },
    { key: 'notify_recommendations', label: 'Рекомендации', desc: 'Новые рекомендации от AI' },
  ]

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6 max-w-2xl mx-auto">
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-glow">
              <PaperAirplaneIcon className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-black dark:text-white">Telegram</h1>
              <p className="text-black dark:text-gray-400 mt-1">Подключите бот для получения уведомлений</p>
            </div>
          </div>
        </Card>
      </motion.div>

      {binding ? (
        <>
          {/* Connected */}
          <motion.div variants={itemVariants}>
            <Card>
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <CheckCircleIcon className="w-6 h-6 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="font-semibold text-black dark:text-white">Подключено</p>
                  <p className="text-sm text-black dark:text-gray-400">
                    {binding.telegram_username ? `@${binding.telegram_username}` : `Chat ID: ${binding.telegram_chat_id}`}
                  </p>
                </div>
                <div className={`ml-auto px-3 py-1 rounded-full text-xs font-medium ${binding.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                  {binding.is_active ? 'Активно' : 'Неактивно'}
                </div>
              </div>
            </Card>
          </motion.div>

          {/* Notification settings */}
          <motion.div variants={itemVariants}>
            <Card>
              <CardHeader title="Настройки уведомлений" subtitle="Выберите какие уведомления получать" />
              <div className="space-y-4">
                {settings.map(s => {
                  const enabled = (binding as any)[s.key] ?? true
                  return (
                    <div key={s.key} className="flex items-center justify-between p-4 rounded-xl bg-white dark:bg-dark-200">
                      <div className="flex items-center gap-3">
                        {enabled ? (
                          <BellIcon className="w-5 h-5 text-primary-500" />
                        ) : (
                          <BellSlashIcon className="w-5 h-5 text-gray-400" />
                        )}
                        <div>
                          <p className="text-sm font-medium text-black dark:text-white">{s.label}</p>
                          <p className="text-xs text-black dark:text-gray-400">{s.desc}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => toggleSetting(s.key, !enabled)}
                        className={`relative w-12 h-6 rounded-full transition-colors ${enabled ? 'bg-primary-500' : 'bg-gray-300 dark:bg-gray-600'}`}
                      >
                        <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${enabled ? 'translate-x-6' : 'translate-x-0.5'}`} />
                      </button>
                    </div>
                  )
                })}
              </div>
            </Card>
          </motion.div>
        </>
      ) : (
        /* Bind form */
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader title="Привязка Telegram" subtitle="Получите Chat ID от @userinfobot в Telegram" />
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/30">
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  <strong>Как получить Chat ID:</strong><br />
                  1. Откройте Telegram<br />
                  2. Найдите бота @userinfobot<br />
                  3. Отправьте /start<br />
                  4. Скопируйте ваш ID
                </p>
              </div>

              <div>
                <label className="text-sm font-medium text-black dark:text-gray-300 mb-1 block">Chat ID *</label>
                <input
                  type="text"
                  value={chatId}
                  onChange={e => setChatId(e.target.value)}
                  placeholder="123456789"
                  className="w-full p-3 rounded-xl bg-white dark:bg-dark-200 border border-black dark:border-gray-700 text-black dark:text-white focus:ring-2 focus:ring-primary-500 outline-none"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-black dark:text-gray-300 mb-1 block">Username (необязательно)</label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="@username"
                  className="w-full p-3 rounded-xl bg-white dark:bg-dark-200 border border-black dark:border-gray-700 text-black dark:text-white focus:ring-2 focus:ring-primary-500 outline-none"
                />
              </div>

              <Button onClick={bind} loading={binding_} className="w-full" icon={<LinkIcon className="w-5 h-5" />}>
                Привязать Telegram
              </Button>
            </div>
          </Card>
        </motion.div>
      )}
    </motion.div>
  )
}
