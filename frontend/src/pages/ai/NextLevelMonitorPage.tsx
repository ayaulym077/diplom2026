import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BellAlertIcon,
  ChartBarIcon,
  CpuChipIcon,
  ExclamationTriangleIcon,
  SparklesIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import { EduAILoader } from '@/components/ui'
import api from '@/services/api'
import {
  nextLevelAIService,
  type IndependentWorkAssignment,
  type IndependentWorkItem,
  type StaffNextLevelOverview,
} from '@/services/nextLevelAIService'

type Scope = 'teacher' | 'admin'

const riskBadge = (level: string) => {
  if (level === 'critical') return 'border-rose-400/30 bg-rose-500/15 text-rose-200'
  if (level === 'warning') return 'border-amber-400/30 bg-amber-500/15 text-amber-200'
  return 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
}

export default function NextLevelMonitorPage({ scope }: { scope: Scope }) {
  const [data, setData] = useState<StaffNextLevelOverview | null>(null)
  const [, setWorks] = useState<IndependentWorkItem[]>([])
  const [assignments, setAssignments] = useState<IndependentWorkAssignment[]>([])
  const [groups, setGroups] = useState<Array<{ id: number; name: string }>>([])
  const [subjects, setSubjects] = useState<Array<{ id: number; name: string }>>([])
  const [assignmentForm, setAssignmentForm] = useState({ group_id: '', subject_id: '', work_type: 'rk1', title: '', instructions: '' })
  const [grading, setGrading] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const request = scope === 'admin' ? nextLevelAIService.adminOverview : nextLevelAIService.staffOverview
    const loadGroups = async () => {
      const teacherGroups = await api.get<any>('/teacher/my-groups').catch(() => null)
      if (Array.isArray(teacherGroups) && teacherGroups.length > 0) return teacherGroups
      const allGroups = await api.get<any>('/groups').catch(() => null)
      return Array.isArray(allGroups) ? allGroups : (allGroups?.items ?? [])
    }
    const loadSubjects = async () => {
      const teacherSubjects = await api.get<any>('/teacher/my-subjects').catch(() => null)
      if (Array.isArray(teacherSubjects) && teacherSubjects.length > 0) return teacherSubjects
      const allSubjects = await api.get<any>('/subjects').catch(() => null)
      return Array.isArray(allSubjects) ? allSubjects : (allSubjects?.items ?? [])
    }
    Promise.all([
      request().catch(() => null),
      nextLevelAIService.staffIndependentWorks().catch(() => []),
      nextLevelAIService.staffIndependentWorkAssignments().catch(() => []),
      loadGroups(),
      loadSubjects(),
    ])
      .then(([overview, staffWorks, staffAssignments, teacherGroups, teacherSubjects]) => {
        setData(overview)
        setWorks(staffWorks)
        setAssignments(staffAssignments)
        setGroups(Array.isArray(teacherGroups) ? teacherGroups : [])
        setSubjects(Array.isArray(teacherSubjects) ? teacherSubjects : [])
      })
      .finally(() => setLoading(false))
  }, [scope])

  const critical = useMemo(
    () => (data?.students || []).filter(student => student.risk.level === 'critical' || student.risk.level === 'warning'),
    [data],
  )

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EduAILoader label="EduAI считает риски студентов" />
      </div>
    )
  }

  const summary = data?.summary || { students: 0, critical: 0, warning: 0, avg_risk: 0 }

  const gradeWork = async (workId: number, scoreValue: string) => {
    const score = Number(scoreValue)
    if (Number.isNaN(score)) return
    setGrading(workId)
    try {
      const updated = await nextLevelAIService.gradeIndependentWork(workId, { score, status: 'accepted' })
      setWorks(prev => prev.map(item => item.id === workId ? updated : item))
      setAssignments(prev => prev.map(assignment => ({
        ...assignment,
        submissions: (assignment.submissions || []).map(item => item.id === workId ? updated : item),
      })))
    } finally {
      setGrading(null)
    }
  }

  const returnForRevision = async (workId: number) => {
    setGrading(workId)
    try {
      const updated = await nextLevelAIService.gradeIndependentWork(workId, {
        status: 'needs_revision',
        comment: 'Исправьте работу по замечаниям AI и отправьте повторно.',
      })
      setWorks(prev => prev.map(item => item.id === workId ? updated : item))
      setAssignments(prev => prev.map(assignment => ({
        ...assignment,
        submissions: (assignment.submissions || []).map(item => item.id === workId ? updated : item),
      })))
    } finally {
      setGrading(null)
    }
  }

  const createAssignment = async () => {
    if (!assignmentForm.group_id || !assignmentForm.subject_id) return
    setCreating(true)
    try {
      const created = await nextLevelAIService.createIndependentWorkAssignment({
        group_id: Number(assignmentForm.group_id),
        subject_id: Number(assignmentForm.subject_id),
        work_type: assignmentForm.work_type,
        title: assignmentForm.title || undefined,
        instructions: assignmentForm.instructions || undefined,
      })
      setAssignments(prev => [created, ...prev])
      setAssignmentForm(prev => ({ ...prev, title: '', instructions: '' }))
    } finally {
      setCreating(false)
    }
  }

  const closeAssignment = async (assignmentId: number) => {
    const updated = await nextLevelAIService.closeIndependentWorkAssignment(assignmentId)
    setAssignments(prev => prev.map(item => item.id === assignmentId ? updated : item))
  }

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] border border-violet-500/25 bg-[#11101a]/90 p-6 shadow-[0_24px_80px_rgba(124,58,237,0.12)]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(139,92,246,0.18),transparent_30%),radial-gradient(circle_at_85%_20%,rgba(59,130,246,0.12),transparent_30%)]" />
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-3 py-1 text-xs font-black text-violet-200">
              <CpuChipIcon className="h-4 w-4" />
              Next Level EduAI
            </div>
            <h1 className="mt-3 text-3xl font-black text-white">
              {scope === 'admin' ? 'Мониторинг AI-рисков платформы' : 'Мониторинг группы и прогресса'}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
              Карта ошибок, Predictive SOS, Босс-файт, Дебат и цифровой двойник собраны в один обзор для ранней помощи студентам.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Metric label="студентов" value={summary.students} icon={UserGroupIcon} />
            <Metric label="критично" value={summary.critical} icon={BellAlertIcon} tone="rose" />
            <Metric label="в зоне риска" value={summary.warning} icon={ExclamationTriangleIcon} tone="amber" />
            <Metric label="средний риск" value={`${summary.avg_risk}%`} icon={ChartBarIcon} tone="violet" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.035] p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-xl font-black text-white">Студенты под наблюдением</h2>
            <span className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-black text-violet-200">{critical.length}</span>
          </div>
          <div className="grid gap-3">
            {critical.length === 0 && (
              <div className="rounded-2xl border border-white/10 bg-black/20 p-5 text-sm font-semibold text-slate-300">
                Сейчас критичных сигналов нет.
              </div>
            )}
            {critical.slice(0, 12).map(student => (
              <Link
                key={student.user_id}
                to={`/users/${student.user_id}`}
                className="group rounded-2xl border border-white/10 bg-black/20 p-4 transition hover:border-violet-300/35 hover:bg-violet-500/10"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-base font-black text-white">{student.name}</h3>
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-black ${riskBadge(student.risk.level)}`}>
                        {Math.round(student.risk.score * 100)}%
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-slate-400">
                      {student.group || 'без группы'} · фокус: {student.primary_topic.topic}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <MiniStat label="GPA" value={student.gpa?.toFixed?.(2) || student.gpa} />
                    <MiniStat label="пробелов" value={student.weak_count} />
                    <MiniStat label="прогноз" value={`${student.forecast.current_forecast}→${student.forecast.improved_forecast}`} />
                  </div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-violet-400" style={{ width: `${Math.max(4, Math.round(student.risk.score * 100))}%` }} />
                </div>
                <p className="mt-2 truncate text-xs font-semibold text-slate-300">
                  {student.risk.recommendations?.[0] || 'Рекомендация появится после накопления данных.'}
                </p>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.035] p-4">
            <div className="mb-3 flex items-center gap-2">
              <SparklesIcon className="h-5 w-5 text-violet-300" />
              <h2 className="text-xl font-black text-white">Что видит AI</h2>
            </div>
            <div className="grid gap-2">
              {[
                ['Карта ошибок', 'агрегирует низкие оценки, босс-ответы и слабые темы'],
                ['Predictive SOS', 'предупреждает до провала и создаёт 7-дневный план'],
                ['Цифровой двойник', 'сравнивает текущий и исправленный прогноз'],
                ['Дебат и Босс-файт', 'дают реальные сигналы понимания, а не декорацию'],
              ].map(([title, text]) => (
                <div key={title} className="rounded-2xl border border-violet-300/15 bg-violet-500/10 p-3">
                  <p className="text-sm font-black text-white">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-300">{text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.035] p-4">
            <h2 className="mb-3 text-xl font-black text-white">Все студенты</h2>
            <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {(data?.students || []).map(student => (
                <div key={`all-${student.user_id}`} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-black text-white">{student.name}</p>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-black ${riskBadge(student.risk.level)}`}>
                      {Math.round(student.risk.score * 100)}%
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-400">{student.primary_topic.topic}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-violet-400/15 bg-white/[0.035] p-4">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-black text-white">Самостоятельные работы / РК</h2>
            <p className="text-sm font-semibold text-slate-400">Преподаватель открывает РК для группы, студенты видят только опубликованные задания.</p>
          </div>
          <span className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-black text-violet-200">{assignments.length} заданий</span>
        </div>
        <div className="mb-4 grid gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 lg:grid-cols-[1fr_1fr_140px]">
          <select
            value={assignmentForm.group_id}
            onChange={event => setAssignmentForm(prev => ({ ...prev, group_id: event.target.value }))}
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm font-bold text-white outline-none focus:border-violet-300/50"
          >
            <option value="">Группа</option>
            {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
          <select
            value={assignmentForm.subject_id}
            onChange={event => setAssignmentForm(prev => ({ ...prev, subject_id: event.target.value }))}
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm font-bold text-white outline-none focus:border-violet-300/50"
          >
            <option value="">Предмет</option>
            {subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </select>
          <select
            value={assignmentForm.work_type}
            onChange={event => setAssignmentForm(prev => ({ ...prev, work_type: event.target.value }))}
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm font-bold text-white outline-none focus:border-violet-300/50"
          >
            <option value="rk1">РК 1 · неделя 7</option>
            <option value="rk2">РК 2 · неделя 15</option>
          </select>
          <input
            value={assignmentForm.title}
            onChange={event => setAssignmentForm(prev => ({ ...prev, title: event.target.value }))}
            placeholder="Название, если нужно"
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm font-bold text-white outline-none placeholder:text-slate-500 focus:border-violet-300/50 lg:col-span-2"
          />
          <button
            type="button"
            disabled={creating || !assignmentForm.group_id || !assignmentForm.subject_id}
            onClick={createAssignment}
            className="rounded-xl bg-violet-500 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-400 disabled:opacity-50"
          >
            Открыть
          </button>
          <textarea
            value={assignmentForm.instructions}
            onChange={event => setAssignmentForm(prev => ({ ...prev, instructions: event.target.value }))}
            placeholder="Короткая инструкция для студентов"
            rows={2}
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm font-bold text-white outline-none placeholder:text-slate-500 focus:border-violet-300/50 lg:col-span-3"
          />
        </div>

        <div className="grid gap-3">
          {assignments.map(assignment => (
            <div key={assignment.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-base font-black text-white">{assignment.title}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    {assignment.group_name} · {assignment.subject_name} · {assignment.work_type.toUpperCase()} · неделя {assignment.week_number}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <MiniStat label="сдали" value={`${assignment.submitted_count ?? 0}/${assignment.students_count ?? 0}`} />
                  <MiniStat label="нет" value={assignment.missing_count ?? 0} />
                  {assignment.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => closeAssignment(assignment.id)}
                      className="rounded-xl border border-rose-300/20 bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-100 transition hover:bg-rose-500/20"
                    >
                      Закрыть
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-3 grid gap-2 lg:grid-cols-2">
                {(assignment.submissions || []).map(work => (
                  <div key={work.id} className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black text-white">{work.student?.name || 'Студент'}</p>
                        <p className="text-xs font-semibold text-slate-400">{work.status} · AI {work.ai_score ?? '—'}</p>
                      </div>
                      <MiniStat label="оценка" value={work.teacher_score ?? '—'} />
                    </div>
                    {work.ai_feedback?.summary && <p className="mt-2 line-clamp-2 text-xs font-semibold leading-5 text-slate-300">{work.ai_feedback.summary}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {[50, 70, 85, 100].map(score => (
                        <button
                          key={`${work.id}-${score}`}
                          type="button"
                          disabled={grading === work.id || work.status === 'zero'}
                          onClick={() => gradeWork(work.id, String(score))}
                          className="rounded-lg border border-violet-300/20 bg-violet-300/10 px-2.5 py-1.5 text-[11px] font-black text-violet-100 transition hover:bg-violet-300/20 disabled:opacity-50"
                        >
                          {score}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={grading === work.id || work.status === 'zero'}
                        onClick={() => returnForRevision(work.id)}
                        className="rounded-lg border border-amber-300/20 bg-amber-300/10 px-2.5 py-1.5 text-[11px] font-black text-amber-100 transition hover:bg-amber-300/20 disabled:opacity-50"
                      >
                        Исправить
                      </button>
                    </div>
                  </div>
                ))}
                {(assignment.submissions || []).length === 0 && (
                  <div className="rounded-xl border border-dashed border-white/10 bg-black/20 p-4 text-sm font-semibold text-slate-400">
                    Пока нет загрузок по этому РК.
                  </div>
                )}
              </div>
            </div>
          ))}
          {assignments.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-5 text-sm font-semibold text-slate-400">
              Откройте РК для группы, чтобы студенты получили форму загрузки.
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function Metric({ label, value, icon: Icon, tone = 'slate' }: { label: string; value: string | number; icon: typeof CpuChipIcon; tone?: 'slate' | 'rose' | 'amber' | 'violet' }) {
  const toneClass = {
    slate: 'border-white/10 bg-white/[0.04] text-white',
    rose: 'border-rose-400/20 bg-rose-500/10 text-rose-200',
    amber: 'border-amber-400/20 bg-amber-500/10 text-amber-200',
    violet: 'border-violet-400/20 bg-violet-500/10 text-violet-200',
  }[tone]

  return (
    <div className={`min-w-[130px] rounded-2xl border p-3 ${toneClass}`}>
      <Icon className="mb-2 h-5 w-5" />
      <div className="text-2xl font-black">{value}</div>
      <div className="text-[11px] font-black uppercase text-slate-400">{label}</div>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-[74px] rounded-xl border border-white/10 bg-white/[0.04] px-2 py-1.5">
      <div className="truncate text-sm font-black text-white">{value}</div>
      <div className="text-[10px] font-black uppercase text-slate-500">{label}</div>
    </div>
  )
}
