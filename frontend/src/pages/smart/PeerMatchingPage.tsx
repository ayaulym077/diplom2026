import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, Button } from '@/components/ui'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  UserGroupIcon,
  ArrowPathIcon,
  UserIcon,
  HeartIcon,
  AcademicCapIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

interface PeerMatch {
  user_id: number; name: string; avatar_url?: string; compatibility_score: number
  complementary_topics: any[]; shared_weak_topics: number[]; reason: string
}

export default function PeerMatchingPage() {
  const [peers, setPeers] = useState<PeerMatch[]>([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const res = await smartService.findPeerMatches()
      setPeers((res as any) || [])
    } catch { toast.error('Ошибка загрузки') } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <motion.div variants={itemVariants}>
        <Card variant="gradient" padding="lg">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent-500 to-primary-500 flex items-center justify-center shadow-glow">
                <UserGroupIcon className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-display font-bold text-black dark:text-white">Peer Matching</h1>
                <p className="text-black dark:text-gray-400 mt-1">Подбор учебных партнёров на основе взаимодополняющих знаний</p>
              </div>
            </div>
            <Button onClick={load} loading={loading} variant="outline" size="sm" icon={<ArrowPathIcon className="w-4 h-4" />}>
              Обновить
            </Button>
          </div>
        </Card>
      </motion.div>

      {peers.length === 0 && !loading ? (
        <motion.div variants={itemVariants}>
          <Card>
            <div className="text-center py-12">
              <UserGroupIcon className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-xl font-bold text-black dark:text-white">Партнёры не найдены</p>
              <p className="text-black dark:text-gray-400 mt-1">Нужно больше данных для подбора — продолжайте обучение</p>
            </div>
          </Card>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {peers.map((peer, index) => (
            <motion.div
              key={peer.user_id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
            >
              <Card hover>
                <div className="flex items-start gap-4">
                  {/* Avatar */}
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent-400 to-primary-400 flex items-center justify-center flex-shrink-0">
                    {peer.avatar_url ? (
                      <img src={peer.avatar_url} alt={peer.name} className="w-full h-full rounded-2xl object-cover" />
                    ) : (
                      <UserIcon className="w-7 h-7 text-white" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-base font-semibold text-black dark:text-white truncate">{peer.name}</h3>
                      <div className="flex items-center gap-1">
                        <HeartIcon className="w-4 h-4 text-pink-500" />
                        <span className="text-sm font-bold text-pink-500">{Math.round(peer.compatibility_score)}%</span>
                      </div>
                    </div>

                    <p className="text-sm text-black dark:text-gray-400 mb-3">{peer.reason}</p>

                    {/* Compatibility bar */}
                    <div className="h-2 bg-white dark:bg-dark-200 rounded-full overflow-hidden mb-3">
                      <div
                        className="h-full bg-gradient-to-r from-accent-400 to-primary-500 rounded-full transition-all"
                        style={{ width: `${peer.compatibility_score}%` }}
                      />
                    </div>

                    {/* Complementary topics */}
                    {peer.complementary_topics?.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-black dark:text-gray-400 mb-2 flex items-center gap-1">
                          <AcademicCapIcon className="w-3.5 h-3.5" /> Взаимодополняющие темы
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {peer.complementary_topics.slice(0, 5).map((t: any, i: number) => (
                            <span key={i} className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-400">
                              {t.topic || t.title || `Тема ${t.node_id || i}`}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  )
}
