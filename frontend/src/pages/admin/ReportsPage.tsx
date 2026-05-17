import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'react-hot-toast'
import {
  BugAntIcon,
  EyeIcon,
  ShieldExclamationIcon,
  CpuChipIcon,
  DocumentTextIcon,
  ClipboardDocumentListIcon,
  ExclamationCircleIcon,
  InformationCircleIcon,
  SignalIcon,
  FunnelIcon,
  CheckCircleIcon,
  ChatBubbleLeftIcon,
  ArrowPathIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '@heroicons/react/24/outline'
import api from '@/services/api'

interface Report {
  id: number
  title: string
  description: string
  category: string
  priority: string
  status: string
  page_url: string | null
  user_name: string
  admin_response: string | null
  created_at: string
}

interface BackendReport {
  id: number
  title: string
  description: string
  category: string
  priority: string
  status: string
  page_url: string | null
  user: { id: number; first_name: string; last_name: string; role: string; avatar_url?: string } | null
  admin_response: string | null
  created_at: string
}

const categories = [
  { key: '', label: 'Все категории' },
  { key: 'bug', label: 'Баги' },
  { key: 'ui_issue', label: 'UI' },
  { key: 'performance', label: 'Производительность' },
  { key: 'security', label: 'Безопасность' },
  { key: 'ai_error', label: 'AI ошибки' },
  { key: 'grade_dispute', label: 'Оценки' },
  { key: 'feature_request', label: 'Фичи' },
  { key: 'data_error', label: 'Данные' },
  { key: 'other', label: 'Другое' },
]

const statuses = [
  { key: '', label: 'Все статусы' },
  { key: 'open', label: 'Открыт' },
  { key: 'in_progress', label: 'В работе' },
  { key: 'resolved', label: 'Решён' },
  { key: 'closed', label: 'Закрыт' },
  { key: 'wont_fix', label: 'Игнор' },
]

const categoryIconMap: Record<string, typeof BugAntIcon> = {
  bug: BugAntIcon,
  ui_issue: EyeIcon,
  security: ShieldExclamationIcon,
  performance: SignalIcon,
  ai_error: CpuChipIcon,
  grade_dispute: ClipboardDocumentListIcon,
  feature_request: DocumentTextIcon,
  data_error: ExclamationCircleIcon,
  other: InformationCircleIcon,
}

function PriorityBadge({ priority }: { priority: string }) {
  const cls: Record<string, string> = {
    critical: 'bg-red-500/10 text-red-500 border-red-500/20 shadow-[0_0_8px_rgba(239,68,68,0.2)]',
    high: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
    medium: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
    low: 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-white/5',
  }
  const labels: Record<string, string> = { critical: 'Crit', high: 'High', medium: 'Med', low: 'Low' }
  return <span className={`inline-flex px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded border ${cls[priority] || cls.low}`}>{labels[priority] || priority}</span>
}

function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    open: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    in_progress: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
    resolved: 'bg-green-500/10 text-green-500 border-green-500/20',
    closed: 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-white/5',
    wont_fix: 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-white/5',
  }
  const labels: Record<string, string> = { open: 'Открыт', in_progress: 'В работе', resolved: 'Решён', closed: 'Закрыт', wont_fix: 'Игнор' }
  return <span className={`inline-flex px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded border ${cls[status] || cls.open}`}>{labels[status] || status}</span>
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCat, setSelectedCat] = useState('')
  const [selectedStatus, setSelectedStatus] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [responseText, setResponseText] = useState('')
  const [newStatus, setNewStatus] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (selectedCat) params.set('category', selectedCat)
    if (selectedStatus) params.set('status', selectedStatus)
    params.set('limit', '50')
    api.get<{ items: BackendReport[]; total: number }>(`/admin/reports?${params}`)
      .then(data => {
        const items = data.items || []
        setReports(items.map(r => ({
          ...r,
          user_name: r.user ? `${r.user.last_name} ${r.user.first_name}` : '—',
        })))
      })
      .catch(() => toast.error('Ошибка загрузки репортов'))
      .finally(() => setLoading(false))
  }, [selectedCat, selectedStatus])

  useEffect(() => { load() }, [load])

  const handleRespond = async (reportId: number) => {
    if (!responseText.trim() && !newStatus) return
    setSaving(true)
    try {
      const body: Record<string, string> = {}
      if (responseText.trim()) body.admin_response = responseText.trim()
      if (newStatus) body.status = newStatus
      await api.patch(`/admin/reports/${reportId}`, body)
      toast.success('Репорт обновлён')
      setExpandedId(null)
      setResponseText('')
      setNewStatus('')
      load()
    } catch {
      toast.error('Ошибка обновления')
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      {/* Header & Filters (Ultra-Compact Glassmorphic) */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl p-3">
        
        {/* Title Area */}
        <div className="flex items-center gap-3 shrink-0 px-2 pl-1">
          <div className="p-2 bg-red-500/20 rounded-xl">
            <ShieldExclamationIcon className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <h1 className="text-base font-display font-bold text-gray-900 dark:text-white leading-tight">Репорты & Тикеты</h1>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">Мониторинг проблем системы</p>
          </div>
        </div>

        {/* Compact Filters Area */}
        <div className="flex items-center gap-2 w-full lg:w-auto self-stretch">
          <button onClick={load} disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-white/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white text-xs font-medium hover:bg-gray-100 dark:hover:bg-white/10 disabled:opacity-50 transition-colors shadow-sm flex items-center justify-center shrink-0">
            <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          
          <div className="flex bg-white/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden flex-1 divide-x divide-gray-200 dark:divide-white/10">
            <div className="relative flex-1">
              <select
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                className="w-full appearance-none bg-transparent pl-8 pr-6 py-1.5 text-xs text-gray-900 dark:text-gray-200 focus:ring-1 focus:ring-primary-500/50 outline-none cursor-pointer"
              >
                {categories.map((c) => (
                  <option key={c.key} value={c.key} className="bg-dark-100">{c.label}</option>
                ))}
              </select>
              <FunnelIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
            
            <div className="relative flex-1">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full appearance-none bg-transparent pl-3 pr-6 py-1.5 text-xs text-gray-900 dark:text-gray-200 focus:ring-1 focus:ring-primary-500/50 outline-none cursor-pointer"
              >
                {statuses.map((s) => (
                  <option key={s.key} value={s.key} className="bg-dark-100">{s.label}</option>
                ))}
              </select>
              <ChevronDownIcon className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* Reports List (High-Density) */}
      <div className="bg-white/70 dark:bg-dark-200/20 backdrop-blur-md border border-gray-200 dark:border-white/5 rounded-2xl overflow-hidden shadow-glass relative min-h-[400px]">
        {loading && (
           <div className="absolute inset-0 z-10 bg-black/20 backdrop-blur-sm flex items-center justify-center roundex-2xl">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
           </div>
        )}
        
        {!loading && reports.length === 0 && (
          <div className="text-center py-16 text-gray-500">
            <DocumentTextIcon className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Нет тикетов по фильтрам</p>
          </div>
        )}

        {!loading && reports.length > 0 && (
          <div className="divide-y divide-gray-100 dark:divide-white/5">
            {reports.map((r) => {
              const CatIcon = categoryIconMap[r.category] || BugAntIcon
              const expanded = expandedId === r.id
              return (
                <div key={r.id} className="hover:bg-white/50 dark:hover:bg-white/[0.03] transition-colors">
                  <div className="flex items-center gap-3 p-3 cursor-pointer" onClick={() => setExpandedId(expanded ? null : r.id)}>
                    <div className="w-8 h-8 rounded-lg bg-white/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center shrink-0 shadow-inner">
                      <CatIcon className="w-4 h-4 text-gray-400" />
                    </div>
                    
                    <div className="flex-1 min-w-0 grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-12 md:col-span-5 flex items-center gap-2 truncate">
                        <StatusBadge status={r.status} />
                        <h4 className="font-semibold text-gray-900 dark:text-gray-200 text-sm truncate">{r.title}</h4>
                      </div>
                      
                      <div className="hidden md:flex col-span-2 items-center justify-start">
                        <PriorityBadge priority={r.priority} />
                      </div>
                      
                      <div className="hidden md:block col-span-3 text-xs text-gray-500 truncate">
                        {r.user_name}
                      </div>

                      <div className="hidden md:block col-span-2 text-xs text-gray-500 text-right">
                        {fmtDate(r.created_at)}
                      </div>
                    </div>
                    
                    <div className="text-gray-500 shrink-0">
                      {expanded ? <ChevronUpIcon className="w-4 h-4" /> : <ChevronDownIcon className="w-4 h-4" />}
                    </div>
                  </div>

                  <AnimatePresence>
                    {expanded && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden bg-black/20">
                        <div className="p-3 pl-14 pr-10 border-t border-gray-200 dark:border-white/5 text-sm space-y-3 pb-4">
                           <div className="flex flex-wrap text-xs gap-4 text-gray-400 mb-2 md:hidden">
                              <div><span className="font-semibold text-gray-500">Автор:</span> {r.user_name}</div>
                              <div><span className="font-semibold text-gray-500">Дата:</span> {fmtDate(r.created_at)}</div>
                           </div>
                           
                           <div className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap text-[13px] leading-relaxed bg-white/50 dark:bg-white/5 p-3 rounded-xl border border-gray-200 dark:border-white/5">
                             {r.description}
                           </div>
                           
                           {r.page_url && (
                             <div className="text-xs text-primary-400 truncate bg-primary-500/10 p-2 rounded-lg border border-primary-500/20 inline-block w-full">
                               {r.page_url}
                             </div>
                           )}

                          {r.admin_response && (
                            <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/20 shadow-inner mt-2">
                              <p className="text-[11px] text-green-500 font-bold uppercase tracking-wider mb-1 mt-0 flex items-center gap-1.5">
                                <CheckCircleIcon className="w-3.5 h-3.5" /> Ответ выслан
                              </p>
                              <p className="text-[13px] text-green-100/80">{r.admin_response}</p>
                            </div>
                          )}

                          {/* Admin respond compact form */}
                          <div className="p-3 rounded-xl bg-white/50 dark:bg-white/5 border border-gray-200 dark:border-white/10 mt-2 space-y-2">
                            <textarea
                              value={responseText}
                              onChange={(e) => setResponseText(e.target.value)}
                              placeholder="Текст ответа пользователю..."
                              rows={2}
                              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-black/40 border border-gray-200 dark:border-white/10 text-[13px] resize-none focus:ring-1 focus:ring-primary-500 outline-none text-gray-900 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-600"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}
                                className="w-1/2 md:w-48 px-2 py-1.5 rounded-lg bg-white dark:bg-black/40 border border-gray-200 dark:border-white/10 text-xs text-gray-900 dark:text-gray-300 outline-none focus:ring-1 focus:ring-primary-500 cursor-pointer">
                                <option value="" className="bg-dark-100">Статус (не менять)</option>
                                <option value="in_progress" className="bg-dark-100">В работе</option>
                                <option value="resolved" className="bg-dark-100">Решён</option>
                                <option value="closed" className="bg-dark-100">Закрыт</option>
                                <option value="wont_fix" className="bg-dark-100">Игнор</option>
                              </select>
                              <div className="flex gap-2">
                                <button onClick={() => { setExpandedId(null); setResponseText(''); setNewStatus('') }}
                                  className="px-3 py-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 text-xs font-semibold transition-colors">
                                  Отмена
                                </button>
                                <button onClick={() => handleRespond(r.id)} disabled={saving || (!responseText.trim() && !newStatus)}
                                  className="px-4 py-1.5 rounded-lg bg-primary-500/20 text-primary-400 font-bold text-xs hover:bg-primary-500 hover:text-white disabled:opacity-30 flex items-center gap-1.5 transition-all outline-none focus:ring-2 focus:ring-primary-500">
                                  <ChatBubbleLeftIcon className="w-3.5 h-3.5" /> {saving ? '...' : 'Ответить'}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </motion.div>
  )
}
