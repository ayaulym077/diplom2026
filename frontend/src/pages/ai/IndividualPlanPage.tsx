import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, Button } from '@/components/ui'
import { aiService } from '@/services/aiService'
import api from '@/services/api'
import { toast } from 'react-hot-toast'
import {
  CheckCircleIcon, ClockIcon, PlayIcon, LinkIcon,
  ArrowPathIcon, SparklesIcon, DocumentTextIcon,
  BookOpenIcon, AcademicCapIcon, ChartBarIcon,
  FireIcon, ExclamationTriangleIcon,
} from '@heroicons/react/24/outline'

interface PlanStep {
  id: number; order: number; title: string; description: string
  action_type: string; duration_minutes: number
  resource_url?: string | null; status: string; deadline?: string | null
}
interface Plan {
  id: number; title: string; description?: string | null
  status: string; progress: number; is_ai_generated: boolean
  start_date?: string | null; end_date?: string | null
  steps: PlanStep[]; created_at: string
}
interface GradeItem {
  subject_id: number; subject_name: string
  topic_id?: number | null; topic_name?: string | null
  score: number; max_score: number
}
interface TopicProgress {
  topic_id: number | null; topic_name: string; subject: string
  avg: number; count: number; isWeak: boolean
}

/* ── TopicProgressSection: real grade-based topic progress ── */
function TopicProgressSection() {
  const [bySubject, setBySubject] = useState<Record<string, TopicProgress[]>>({})
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(true)

  useEffect(() => {
    api.get<GradeItem[]>('/grades/')
      .then(data => {
        const grades = Array.isArray(data) ? data : []
        // Group by subject → topic
        const map: Record<string, Record<string, { scores: number[]; tid: number | null }>> = {}
        for (const g of grades) {
          const subj = g.subject_name || `Предмет ${g.subject_id}`
          const topicKey = g.topic_id ? `t:${g.topic_id}` : `s:${g.subject_id}`
          if (!map[subj]) map[subj] = {}
          if (!map[subj][topicKey]) map[subj][topicKey] = { scores: [], tid: g.topic_id ?? null }
          map[subj][topicKey].scores.push((g.score / (g.max_score || 100)) * 100)
        }
        const result: Record<string, TopicProgress[]> = {}
        for (const [subj, topics] of Object.entries(map)) {
          result[subj] = Object.entries(topics).map(([key, { scores, tid }]) => {
            const topicLabel = grades.find(g => g.topic_id != null && `t:${g.topic_id}` === key)?.topic_name
              ?? (key.startsWith('s:') ? 'Без темы' : key.replace('t:', ''))
            const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
            return { topic_id: tid, topic_name: topicLabel !== 'topic_not_set' ? topicLabel : 'Без темы', subject: subj, avg, count: scores.length, isWeak: avg < 65 }
          }).sort((a, b) => a.avg - b.avg)
        }
        setBySubject(result)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return null
  const entries = Object.entries(bySubject)
  if (!entries.length) return null
  const weakCount = entries.flatMap(([, ts]) => ts).filter(t => t.isWeak).length

  return (
    <section className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-4 shadow-sm">
      <button className="w-full flex items-center gap-3 text-left" onClick={() => setOpen(v => !v)}>
        <ChartBarIcon className="w-5 h-5 text-indigo-500 shrink-0" />
        <span className="font-bold text-gray-900 dark:text-white flex-1">AI анализ тем</span>
        {weakCount > 0 && <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300">{weakCount} требуют внимания</span>}
        <span className="text-gray-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {entries.map(([subj, topics]) => (
            <div key={subj} className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-black/20 p-3">
              <div className="flex items-center gap-2 mb-3">
                <AcademicCapIcon className="w-3.5 h-3.5 text-primary-500" />
                <span className="text-xs font-black text-gray-600 dark:text-gray-300 uppercase tracking-wider">{subj}</span>
              </div>
              <div className="space-y-2">
                {topics.map((t, i) => (
                  <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                    className="grid grid-cols-[1fr_auto] gap-2 rounded-lg bg-white dark:bg-white/[0.03] border border-gray-200/70 dark:border-white/5 px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                    <BookOpenIcon className={`w-3.5 h-3.5 shrink-0 ${t.isWeak ? 'text-red-500' : 'text-indigo-400'}`} />
                    <span className={`text-xs flex-1 truncate font-medium ${t.isWeak ? 'text-red-700 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'}`}>{t.topic_name}</span>
                    </div>
                    <span className={`text-xs font-black text-right ${t.avg >= 80 ? 'text-emerald-600' : t.avg >= 65 ? 'text-blue-600' : 'text-red-600'}`}>{t.avg} балл</span>
                    <div className="col-span-2 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${t.avg}%` }} transition={{ duration: 0.5, delay: i * 0.04 }}
                        className={`h-full rounded-full ${t.avg >= 80 ? 'bg-emerald-500' : t.avg >= 65 ? 'bg-blue-500' : 'bg-red-500'}`} />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// Parse topic/subject from step
function parseStep(s: PlanStep) {
  const topicRe = /(?:теори[юи]|теме|по теме|тему)[:\s]+([^.]+)/i
  const subjectRe = /предмет[уе]?\s*[«"']([^»"']+)[»"']/i
  const weekRe = /(?:нед[еёе]л[яьи]|week)\s*(\d+)/i
  const t = s.title.match(topicRe) || s.description.match(topicRe)
  const sub = s.description.match(subjectRe)
  const w = s.description.match(weekRe) || s.title.match(weekRe)
  return {
    topic: t?.[1]?.trim() ?? null,
    subject: sub?.[1]?.trim() ?? null,
    week: w ? parseInt(w[1]) : null,
  }
}

const ACTIONS: Record<string, { label: string; color: string; dot: string }> = {
  review:   { label: 'Повторение', color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400',    dot: 'bg-amber-400' },
  practice: { label: 'Практика',   color: 'text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400',    dot: 'bg-green-400' },
  study:    { label: 'Учёба',      color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400',         dot: 'bg-blue-400' },
  test:     { label: 'Тест',       color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20 dark:text-purple-400', dot: 'bg-purple-400' },
  project:  { label: 'Проект',     color: 'text-pink-600 bg-pink-50 dark:bg-pink-900/20 dark:text-pink-400',         dot: 'bg-pink-400' },
}

function fmtMins(m: number) {
  return m >= 60 ? `${Math.floor(m / 60)}ч ${m % 60 > 0 ? m % 60 + 'м' : ''}` : `${m}м`
}

function StepRow({ step, idx, onToggle }: { step: PlanStep; idx: number; onToggle: (id: number, s: string) => void }) {
  const { topic, subject, week } = parseStep(step)
  const act = ACTIONS[step.action_type] ?? { label: step.action_type, color: 'text-gray-600 bg-gray-50', dot: 'bg-gray-400' }
  const done = step.status === 'completed'
  const wip = step.status === 'in_progress'
  const Icon = done ? CheckCircleIcon : wip ? PlayIcon : ClockIcon
  const iconC = done ? 'text-emerald-500' : wip ? 'text-blue-500' : 'text-gray-300 dark:text-gray-600'
  const hasTopic = !!topic

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.05 }}
      className={`relative flex gap-4 p-4 rounded-2xl border transition-all group ${
        done ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/40' :
        wip  ? 'bg-blue-50/50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800/40 shadow-sm' :
               'bg-white dark:bg-white/[0.03] border-gray-200 dark:border-white/10 hover:border-primary-300 dark:hover:border-primary-700'
      }`}
    >
      {/* Left: step indicator */}
      <div className="flex flex-col items-center gap-1 shrink-0">
        <button
          onClick={() => onToggle(step.id, step.status)}
          className="w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 transition-transform bg-white dark:bg-dark-100 shadow-sm border border-gray-200 dark:border-gray-700"
        >
          <Icon className={`w-5 h-5 ${iconC}`} />
        </button>
        <span className="text-[9px] font-black text-gray-300 dark:text-gray-600 tracking-wider">#{step.order}</span>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Tags row */}
        <div className="flex flex-wrap gap-1.5 mb-2">
          {hasTopic ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700">
              <BookOpenIcon className="w-2.5 h-2.5" />
              Тема: {topic}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300 border border-teal-200 dark:border-teal-700">
              <AcademicCapIcon className="w-2.5 h-2.5" />
              Курс
            </span>
          )}
          {subject && (
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400">
              {subject}
            </span>
          )}
          {week && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-900/20 dark:text-violet-400">
              Нед. {week}
            </span>
          )}
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${act.color}`}>{act.label}</span>
        </div>

        {/* Title */}
        <h3 className={`text-sm font-semibold mb-1 ${done ? 'line-through text-gray-400' : 'text-gray-900 dark:text-white'}`}>
          {step.title}
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-2">{step.description}</p>

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-2">
          {step.duration_minutes > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] text-gray-400 bg-gray-50 dark:bg-white/5 px-2 py-0.5 rounded-full border border-gray-200 dark:border-white/10">
              <ClockIcon className="w-3 h-3" /> {fmtMins(step.duration_minutes)}
            </span>
          )}
          {step.deadline && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-orange-600 bg-orange-50 dark:bg-orange-900/20 px-2 py-0.5 rounded-full">
              <ExclamationTriangleIcon className="w-3 h-3" /> до {new Date(step.deadline).toLocaleDateString('ru-RU')}
            </span>
          )}
          {step.resource_url && (
            <a href={step.resource_url} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-2 py-0.5 rounded-full hover:bg-blue-100 transition-colors">
              <LinkIcon className="w-3 h-3" /> Материал
            </a>
          )}
        </div>
      </div>

      {/* WIP glow */}
      {wip && (
        <div className="absolute right-3 top-3">
          <span className="flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
          </span>
        </div>
      )}
    </motion.div>
  )
}

// Group steps by subject/topic cluster
function groupSteps(steps: PlanStep[]) {
  const groups: Record<string, PlanStep[]> = {}
  for (const s of steps) {
    const { subject, topic } = parseStep(s)
    const key = subject ?? (topic ? 'Темы силлабуса' : 'Общие шаги')
    if (!groups[key]) groups[key] = []
    groups[key].push(s)
  }
  return groups
}

export default function IndividualPlanPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [active, setActive] = useState<Plan | null>(null)
  const [generating, setGenerating] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [])

  async function load() {
    try {
      setLoading(true)
      const data = (await aiService.getPlans()) as unknown as Plan[]
      setPlans(data)
      setActive(data.find(p => p.status === 'active') || data[0] || null)
    } catch { /* no plans */ }
    finally { setLoading(false) }
  }

  async function generate() {
    setGenerating(true)
    try {
      const r = (await aiService.generatePlan({ student_id: 0, focus_areas: [], duration_weeks: 8 })) as unknown as { plan: Plan }
      if (r?.plan) {
        setActive(r.plan); setPlans(prev => [r.plan, ...prev])
        toast.success('План по темам силлабуса создан!')
      }
    } catch { toast.error('Ошибка генерации') }
    finally { setGenerating(false) }
  }

  async function toggle(stepId: number, cur: string) {
    if (!active) return
    const next = cur === 'not_started' ? 'in_progress' : cur === 'in_progress' ? 'completed' : 'not_started'
    try {
      await aiService.updatePlanStep(active.id, stepId, next as 'pending' | 'in_progress' | 'completed' | 'skipped')
      setActive(prev => {
        if (!prev) return null
        const steps = prev.steps.map(s => s.id === stepId ? { ...s, status: next } : s)
        const done = steps.filter(s => s.status === 'completed').length
        return { ...prev, steps, progress: steps.length ? Math.round(done / steps.length * 100) : 0 }
      })
    } catch { toast.error('Ошибка обновления') }
  }

  if (loading) return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="w-12 h-12 rounded-full border-4 border-primary-200 border-t-primary-500 animate-spin" />
    </div>
  )

  if (!active) return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      <PageHeader active={null} generating={generating} onGenerate={generate} />
      <EmptyState generating={generating} onGenerate={generate} />
    </motion.div>
  )

  const plan = active
  const done = plan.steps.filter(s => s.status === 'completed').length
  const wip  = plan.steps.filter(s => s.status === 'in_progress').length
  const pct  = Math.round(plan.progress)
  const topicCount = plan.steps.filter(s => parseStep(s).topic).length
  const groups = groupSteps(plan.steps.sort((a, b) => a.order - b.order))

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <PageHeader active={plan} generating={generating} onGenerate={generate} />
      <TopicProgressSection />

      {/* Plan tabs */}
      {plans.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {plans.map(p => (
            <button key={p.id} onClick={() => setActive(p)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                active?.id === p.id ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30' : 'bg-white dark:bg-white/5 text-gray-500 hover:bg-gray-50'
              }`}>
              {p.title.slice(0, 30)} · {Math.round(p.progress)}%
            </button>
          ))}
        </div>
      )}

      {/* Hero stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Progress ring */}
        <Card variant="gradient" padding="md" className="col-span-1">
          <div className="flex items-center gap-4">
            <div className="relative w-20 h-20 shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="6" />
                <circle cx="40" cy="40" r="32" fill="none" stroke="url(#pg)" strokeWidth="6" strokeLinecap="round"
                  strokeDasharray={`${pct * 2.01} 201`} />
                <defs>
                  <linearGradient id="pg" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38bdf8" /><stop offset="100%" stopColor="#a78bfa" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-black text-white">{pct}%</span>
              </div>
            </div>
            <div>
              <p className="text-white font-bold text-lg">{plan.title.slice(0, 25)}{plan.title.length > 25 ? '…' : ''}</p>
              <p className="text-white/60 text-xs mt-1">{done} из {plan.steps.length} шагов</p>
              {plan.end_date && <p className="text-white/50 text-xs">до {new Date(plan.end_date).toLocaleDateString('ru-RU')}</p>}
            </div>
          </div>
        </Card>

        {/* Status chips */}
        <div className="col-span-1 sm:col-span-2 grid grid-cols-3 gap-3">
          {[
            { val: done, label: 'Завершено', Icon: CheckCircleIcon, cls: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' },
            { val: wip,  label: 'В работе',  Icon: PlayIcon,        cls: 'text-blue-600 dark:text-blue-400',    bg: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' },
            { val: topicCount, label: 'Тем силлабуса', Icon: BookOpenIcon, cls: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800' },
          ].map((item, i) => (
            <div key={i} className={`rounded-2xl border p-4 flex flex-col items-center justify-center gap-1 ${item.bg}`}>
              <item.Icon className={`w-6 h-6 ${item.cls}`} />
              <p className={`text-2xl font-black ${item.cls}`}>{item.val}</p>
              <p className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 text-center uppercase tracking-wide">{item.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Steps grouped by subject */}
      <div className="space-y-6">
        {Object.entries(groups).map(([groupName, steps]) => {
          const groupDone = steps.filter(s => s.status === 'completed').length
          const groupPct = Math.round(groupDone / steps.length * 100)
          const hasWeakTopics = steps.some(s => parseStep(s).topic)

          return (
            <motion.div key={groupName} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {/* Group header */}
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                  hasWeakTopics ? 'bg-indigo-100 dark:bg-indigo-900/30' : 'bg-teal-100 dark:bg-teal-900/30'
                }`}>
                  {hasWeakTopics ? <BookOpenIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> : <AcademicCapIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">{groupName}</h3>
                    {hasWeakTopics && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 uppercase tracking-widest">
                        Темы силлабуса
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden max-w-[120px]">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${groupPct}%` }} transition={{ duration: 0.5 }}
                        className={`h-full rounded-full ${hasWeakTopics ? 'bg-indigo-500' : 'bg-teal-500'}`} />
                    </div>
                    <span className="text-[10px] text-gray-400">{groupDone}/{steps.length}</span>
                  </div>
                </div>
              </div>

              {/* Steps */}
              <div className="space-y-2 pl-2 border-l-2 border-gray-100 dark:border-white/5 ml-4">
                <AnimatePresence>
                  {steps.map((step, i) => (
                    <StepRow key={step.id} step={step} idx={i} onToggle={toggle} />
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          )
        })}
      </div>
    </motion.div>
  )
}

function PageHeader({ active, generating, onGenerate }: { active: Plan | null; generating: boolean; onGenerate: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 flex-wrap">
      <div>
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <h1 className="text-2xl font-display font-black text-gray-900 dark:text-white">Индивидуальный план</h1>
          {active?.is_ai_generated && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-gradient-to-r from-purple-500 to-blue-500 text-white flex items-center gap-1">
              <SparklesIcon className="w-3 h-3" /> AI
            </span>
          )}
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 flex items-center gap-1">
            <BookOpenIcon className="w-3 h-3" /> По темам силлабуса
          </span>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          AI анализирует каждую тему из 15 недель — находит где отставание и строит план подтягивания
        </p>
      </div>
      <Button icon={generating ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <FireIcon className="w-4 h-4" />}
        onClick={onGenerate} loading={generating}>
        {generating ? 'Генерирую...' : 'Новый план (AI)'}
      </Button>
    </div>
  )
}

function EmptyState({ generating, onGenerate }: { generating: boolean; onGenerate: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-6">
      <div className="relative">
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-2xl shadow-indigo-500/30">
          <DocumentTextIcon className="w-12 h-12 text-white" />
        </div>
        <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg">
          <SparklesIcon className="w-4 h-4 text-white" />
        </div>
      </div>
      <div className="text-center max-w-lg">
        <h2 className="text-xl font-black text-gray-900 dark:text-white mb-3">Умный план по темам силлабуса</h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed">
          AI анализирует ваши оценки по каждой из <span className="font-semibold text-indigo-600 dark:text-indigo-400">15 тем</span> каждого предмета.
          Находит темы где вы отстаёте и составляет персональный план с конкретными шагами:
          повторить теорию → практические задания → самопроверка.
        </p>
        <div className="flex flex-wrap gap-2 justify-center mt-4">
          {['Тема 3: Массивы', 'Тема 7: SQL-запросы', 'Тема 11: Алгоритмы'].map(t => (
            <span key={t} className="px-2 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
              📚 {t}
            </span>
          ))}
        </div>
      </div>
      <Button onClick={onGenerate} loading={generating}
        icon={<FireIcon className="w-5 h-5" />}
        className="text-base px-6 py-3">
        {generating ? 'Анализирую темы...' : 'Сгенерировать план по темам'}
      </Button>
    </div>
  )
}
