import { useEffect, useState, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import smartService from '@/services/smartService'
import toast from 'react-hot-toast'
import {
  MapIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  LockClosedIcon,
  AcademicCapIcon,
} from '@heroicons/react/24/outline'

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.1 } } }
const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }

interface GNode {
  id: number; title: string; description: string; difficulty: number; estimated_hours: number
  category: string; x: number; y: number; mastery: number; color: string; times_reviewed: number
}
interface GEdge { id: number; from: number; to: number; type: string }

function masteryColor(m: number) {
  if (m >= 80) return '#22c55e'
  if (m >= 50) return '#eab308'
  if (m > 0) return '#f97316'
  return '#6b7280'
}

export default function KnowledgeGraphPage() {
  const [nodes, setNodes] = useState<GNode[]>([])
  const [edges, setEdges] = useState<GEdge[]>([])
  const [selected, setSelected] = useState<GNode | null>(null)
  const [prereqs, setPrereqs] = useState<{ ready: boolean; missing: any[]; message: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [seeding, setSeeding] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await smartService.getKnowledgeGraph()
      setNodes((res as any).nodes || [])
      setEdges((res as any).edges || [])
    } catch { toast.error('Ошибка загрузки графа') } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const seedDemo = async () => {
    setSeeding(true)
    try {
      await smartService.seedDemoGraph()
      toast.success('Демо-граф создан!')
      await load()
    } catch { toast.error('Ошибка создания') } finally { setSeeding(false) }
  }

  const checkPrereqs = async (node: GNode) => {
    setSelected(node)
    try {
      const res = await smartService.checkPrerequisites(node.id)
      setPrereqs(res as any)
    } catch { setPrereqs(null) }
  }

  // Draw graph on canvas
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || nodes.length === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = canvas.width = canvas.offsetWidth * 2
    const H = canvas.height = canvas.offsetHeight * 2
    ctx.scale(2, 2)
    ctx.clearRect(0, 0, W, H)

    const w = canvas.offsetWidth
    const h = canvas.offsetHeight

    const nodeMap = new Map(nodes.map(n => [n.id, n]))

    // Draw edges
    ctx.lineWidth = 2
    edges.forEach(e => {
      const from = nodeMap.get(e.from)
      const to = nodeMap.get(e.to)
      if (!from || !to) return
      const x1 = (from.x / 100) * w
      const y1 = (from.y / 100) * h
      const x2 = (to.x / 100) * w
      const y2 = (to.y / 100) * h

      ctx.beginPath()
      const grad = ctx.createLinearGradient(x1, y1, x2, y2)
      grad.addColorStop(0, masteryColor(from.mastery) + '44')
      grad.addColorStop(1, masteryColor(to.mastery) + '44')
      ctx.strokeStyle = grad
      ctx.lineWidth = Math.max(1, (from.mastery + to.mastery) / 60)
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
      ctx.lineWidth = 2

      // Arrow
      const angle = Math.atan2(y2 - y1, x2 - x1)
      const ar = 20
      const ax = x2 - ar * Math.cos(angle)
      const ay = y2 - ar * Math.sin(angle)
      ctx.beginPath()
      ctx.fillStyle = 'rgba(139,92,246,0.5)'
      ctx.moveTo(ax + 8 * Math.cos(angle - 0.5), ay + 8 * Math.sin(angle - 0.5))
      ctx.lineTo(x2, y2)
      ctx.lineTo(ax + 8 * Math.cos(angle + 0.5), ay + 8 * Math.sin(angle + 0.5))
      ctx.fill()
    })

    // Draw nodes
    nodes.forEach(n => {
      const x = (n.x / 100) * w
      const y = (n.y / 100) * h
      const r = 24

      // Glow effect
      ctx.shadowColor = masteryColor(n.mastery)
      ctx.shadowBlur = 15
      ctx.beginPath()
      ctx.arc(x, y, r + 4, 0, Math.PI * 2)
      ctx.fillStyle = masteryColor(n.mastery) + '22'
      ctx.fill()
      ctx.shadowBlur = 0 // Reset

      // Inner Circle
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      const nodeGrad = ctx.createRadialGradient(x-5, y-5, 2, x, y, r)
      nodeGrad.addColorStop(0, '#ffffff33')
      nodeGrad.addColorStop(1, masteryColor(n.mastery))
      ctx.fillStyle = nodeGrad
      ctx.fill()

      // Mastery arc
      if (n.mastery > 0) {
        ctx.beginPath()
        ctx.arc(x, y, r + 2, -Math.PI / 2, -Math.PI / 2 + (n.mastery / 100) * Math.PI * 2)
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 3
        ctx.stroke()
        ctx.lineWidth = 2
      }

      // Text label
      ctx.fillStyle = '#fff'
      ctx.shadowColor = '#000'
      ctx.shadowBlur = 4
      ctx.font = 'bold 11px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const label = n.title.length > 12 ? n.title.slice(0, 11) + '…' : n.title
      ctx.fillText(label, x, y)
      ctx.shadowBlur = 0

      // Mastery % Label
      ctx.font = '10px sans-serif'
      ctx.fillStyle = '#cbd5e1'
      ctx.fillText(`${n.mastery}%`, x, y + r + 16)
    })
  }, [nodes, edges])

  useEffect(() => { draw() }, [draw])

  // Canvas click handler
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    const w = canvas.offsetWidth
    const h = canvas.offsetHeight

    for (const n of nodes) {
      const x = (n.x / 100) * w
      const y = (n.y / 100) * h
      const dist = Math.sqrt((mx - x) ** 2 + (my - y) ** 2)
      if (dist < 24) {
        checkPrereqs(n)
        return
      }
    }
    setSelected(null)
    setPrereqs(null)
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-4 sm:space-y-6">
      <motion.div variants={itemVariants}>
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 dark:from-dark-100 dark:via-primary-950/20 dark:to-dark-200 border border-indigo-500/20 shadow-xl p-5 sm:p-8 z-10 group">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-primary-500/10 blur-[100px] rounded-full mix-blend-screen pointer-events-none transition-transform duration-1000 group-hover:scale-110" />
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-20">
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-[1.2rem] bg-gradient-to-br from-primary-400 to-secondary-500 p-[2px] shadow-lg rotate-3 hover:rotate-6 transition-transform flex-shrink-0">
                <div className="w-full h-full rounded-[1.1rem] bg-slate-900 flex items-center justify-center overflow-hidden">
                  <MapIcon className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight">Граф знаний</h1>
                <p className="text-slate-300 dark:text-gray-400 mt-1 text-sm sm:text-base">Интерактивная карта ваших знаний</p>
              </div>
            </div>
            <div className="flex w-full sm:w-auto gap-2">
              <button onClick={load} disabled={loading} className="flex-1 sm:flex-none justify-center items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-semibold transition-colors flex shadow-sm border border-white/10 disabled:opacity-50">
                <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Обновить</span>
              </button>
              <button onClick={seedDemo} disabled={seeding} className="flex-1 sm:flex-none justify-center items-center gap-2 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-sm font-semibold transition-colors flex shadow-[0_0_15px_rgba(99,102,241,0.5)] border border-primary-400 disabled:opacity-50">
                <AcademicCapIcon className="w-4 h-4" />
                <span>Демо-граф</span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Canvas */}
        <motion.div variants={itemVariants} className="lg:col-span-2">
          <div className="relative rounded-[2rem] bg-gradient-to-b from-gray-900 to-black dark:from-dark-100 dark:to-[#0a0f1d] border border-gray-800 dark:border-white/5 shadow-2xl p-1 group overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(139,92,246,0.1),transparent_70%)] opacity-40 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none" />
            <div className="relative z-10 w-full rounded-[1.8rem] overflow-hidden bg-black/40 backdrop-blur-3xl" style={{ height: 480 }}>
              {nodes.length === 0 && !loading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 z-10">
                  <MapIcon className="w-16 h-16 mb-4 opacity-20" />
                  <p className="text-lg font-medium text-white">Граф пуст</p>
                  <p className="text-sm mt-1">Нажмите «Демо-граф» чтобы заполнить данными</p>
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  onClick={handleCanvasClick}
                  className="w-full h-full cursor-pointer relative z-20"
                  style={{ height: 480 }}
                />
              )}
            </div>
          </div>
        </motion.div>

        {/* Node details */}
        <motion.div variants={itemVariants} className="flex flex-col gap-4 sm:gap-6">
          <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 shadow-sm hover:shadow-lg transition-all relative overflow-hidden flex-1">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/10 blur-3xl pointer-events-none" />
            
            <div className="mb-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">{selected ? selected.title : 'Выберите тему'}</h3>
              <p className="text-sm font-medium text-gray-500 mt-0.5">{selected ? selected.category : 'Нажмите на узел графа'}</p>
            </div>
            
            {selected ? (
              <div className="space-y-5 relative z-10">
                <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed bg-white/50 dark:bg-black/20 p-4 rounded-2xl border border-gray-100 dark:border-white/5">
                  {selected.description}
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-white dark:bg-dark-200/80 border border-gray-100 dark:border-white/5 text-center shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest">Усвоение</p>
                    <p className="text-2xl font-bold mt-1" style={{ color: masteryColor(selected.mastery) }}>{selected.mastery}%</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-dark-200/80 border border-gray-100 dark:border-white/5 text-center shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest">Сложность</p>
                    <p className="text-2xl font-bold mt-1 text-gray-900 dark:text-white">{selected.difficulty}/<span className="text-sm font-medium text-gray-400">10</span></p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-dark-200/80 border border-gray-100 dark:border-white/5 text-center shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest">Часов</p>
                    <p className="text-2xl font-bold mt-1 text-gray-900 dark:text-white">{selected.estimated_hours}ч</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-dark-200/80 border border-gray-100 dark:border-white/5 text-center shadow-sm">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest">Повторено</p>
                    <p className="text-2xl font-bold mt-1 text-gray-900 dark:text-white">{selected.times_reviewed}</p>
                  </div>
                </div>

                {/* Prerequisites check */}
                {prereqs && (
                  <div className={`p-5 rounded-2xl border backdrop-blur-md shadow-sm transition-colors ${prereqs.ready ? 'bg-green-500/10 border-green-500/30 dark:bg-green-500/10 dark:border-green-500/30' : 'bg-red-500/10 border-red-500/30 dark:bg-red-500/10 dark:border-red-500/30'}`}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${prereqs.ready ? 'bg-green-500/20 text-green-600 dark:text-green-400' : 'bg-red-500/20 text-red-600 dark:text-red-400'}`}>
                        {prereqs.ready ? (
                          <CheckCircleIcon className="w-5 h-5" />
                        ) : (
                          <LockClosedIcon className="w-5 h-5" />
                        )}
                      </div>
                      <p className={`text-sm font-bold ${prereqs.ready ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>{prereqs.message}</p>
                    </div>
                    {prereqs.missing?.length > 0 && (
                      <ul className="space-y-2 pl-[44px]">
                        {prereqs.missing.map((m: any) => (
                          <li key={m.id} className="text-xs font-medium text-red-600/80 dark:text-red-400/80">
                            • {m.title}: {m.current_mastery}% / {m.required_mastery}%
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-400 opacity-60">
                <MapIcon className="w-16 h-16 mx-auto mb-4" />
                <p className="text-sm font-medium">Нажмите на узел графа для просмотра деталей</p>
              </div>
            )}
          </div>

          {/* Legend */}
          <div className="rounded-[2rem] bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-5 sm:p-6 shadow-sm overflow-hidden flex-shrink-0">
            <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4">Легенда</h3>
            <div className="grid grid-cols-2 gap-y-3 gap-x-2">
              {[
                { label: 'Усвоено (80%+)', color: '#22c55e' },
                { label: 'В процессе (50+)', color: '#eab308' },
                { label: 'Начато (<50%)', color: '#f97316' },
                { label: 'Не изучено', color: '#6b7280' },
              ].map(l => (
                <div key={l.label} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full flex-shrink-0 shadow-sm" style={{ backgroundColor: l.color, boxShadow: `0 0 6px ${l.color}` }} />
                  <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 leading-tight">{l.label}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
