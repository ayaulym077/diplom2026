import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import api from '@/services/api'
import nextLevelAIService, { type IndependentWorkAssignment, type IndependentWorkItem } from '@/services/nextLevelAIService'
import toast from 'react-hot-toast'
import {
  AcademicCapIcon,
  ChevronDownIcon,
  StarIcon,
  TrophyIcon,
  BeakerIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline'

interface GradeItem {
  id: number
  subject_id: number
  subject_name: string
  subject_credits: number | null
  grade_type: string
  score: number
  max_score: number
  graded_at: string | null
  week_number: number | null
  topic_name: string | null
  comment: string | null
}

interface WeekCell {
  week: number
  grades: GradeItem[]
  avg: number | null
}

interface SubjectMetrics {
  subject_id: number
  subject: string
  credits: number
  overall: number
  letter: string
  letterColor: string
  weeks: WeekCell[]
  currentAvg: number | null
  rk1: number | null
  rk2: number | null
  exam: number | null
  allGrades: GradeItem[]
}

const TOTAL_WEEKS = 15

const GRADE_TYPE_LABELS: Record<string, string> = {
  weekly: 'Недельная', midterm1: 'РК1', midterm2: 'РК2', exam: 'Экзамен',
  // legacy fallbacks
  homework: 'ДЗ', classwork: 'КР', test: 'Тест',
  midterm: 'Рубеж', final: 'Финал',
  project: 'Проект', attendance: 'Посещ.', lab: 'Лаб.',
}

function getLetterGradeInfo(score: number) {
  if (score >= 95) return { letter: 'A+', color: 'from-emerald-400 to-emerald-600' }
  if (score >= 90) return { letter: 'A',  color: 'from-emerald-400 to-emerald-600' }
  if (score >= 85) return { letter: 'B+', color: 'from-blue-400 to-blue-600' }
  if (score >= 80) return { letter: 'B',  color: 'from-blue-400 to-blue-600' }
  if (score >= 75) return { letter: 'C+', color: 'from-yellow-400 to-yellow-600' }
  if (score >= 70) return { letter: 'C',  color: 'from-yellow-400 to-yellow-600' }
  if (score >= 60) return { letter: 'D',  color: 'from-orange-400 to-orange-600' }
  return { letter: 'F', color: 'from-red-500 to-red-700' }
}

function guessWeek(g: GradeItem, semesterStart: Date): number {
  if (g.week_number && g.week_number >= 1 && g.week_number <= 15) return g.week_number
  
  if (g.grade_type === 'midterm1') return 7
  if (g.grade_type === 'midterm2') return 15
  if (g.grade_type === 'midterm') return 7 // Default first midterm to week 7
  if (g.grade_type === 'exam' || g.grade_type === 'final') return 15
  
  if (!g.graded_at) return 1
  const d = new Date(g.graded_at)
  const diff = Math.floor((d.getTime() - semesterStart.getTime()) / (7 * 24 * 3600 * 1000))
  return Math.max(1, Math.min(15, diff + 1))
}

function IndependentWorksPanel({ subjects: _subjects }: { subjects: SubjectMetrics[] }) {
  const [assignments, setAssignments] = useState<IndependentWorkAssignment[]>([])
  const [works, setWorks] = useState<IndependentWorkItem[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [content, setContent] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    Promise.all([
      nextLevelAIService.independentWorkAssignments().catch(() => []),
      nextLevelAIService.independentWorks().catch(() => []),
    ]).then(([openAssignments, savedWorks]) => {
      setAssignments(openAssignments)
      setWorks(savedWorks)
      setActiveId(openAssignments[0]?.id ?? null)
    })
  }, [])

  const activeAssignment = assignments.find(item => item.id === activeId) ?? assignments[0] ?? null
  const submitted = activeAssignment?.submission ?? works.find(work => work.assignment_id === activeAssignment?.id) ?? null

  const refreshAssignments = async () => {
    const [openAssignments, savedWorks] = await Promise.all([
      nextLevelAIService.independentWorkAssignments().catch(() => []),
      nextLevelAIService.independentWorks().catch(() => []),
    ])
    setAssignments(openAssignments)
    setWorks(savedWorks)
    if (!activeId && openAssignments[0]) setActiveId(openAssignments[0].id)
  }

  const submit = async () => {
    if (!activeAssignment) {
      toast.error('Преподаватель ещё не открыл РК')
      return
    }
    if (!content.trim() && !file) {
      toast.error('Добавьте текст или файл')
      return
    }
    setLoading(true)
    try {
      if (file) {
        const form = new FormData()
        form.append('assignment_id', String(activeAssignment.id))
        form.append('title', activeAssignment.title)
        form.append('work_type', activeAssignment.work_type)
        form.append('subject_id', String(activeAssignment.subject_id))
        if (content.trim()) form.append('content_text', content)
        form.append('file', file)
        await nextLevelAIService.uploadIndependentWork(form)
      } else {
        await nextLevelAIService.submitIndependentWorkText({
          assignment_id: activeAssignment.id,
          title: activeAssignment.title,
          work_type: activeAssignment.work_type,
          subject_id: activeAssignment.subject_id,
          content_text: content,
        })
      }
      setContent('')
      setFile(null)
      await refreshAssignments()
      toast.success('Работа отправлена преподавателю и на AI-проверку')
    } catch {
      toast.error('Не удалось отправить работу')
    } finally {
      setLoading(false)
    }
  }

  const statusLabel: Record<string, string> = {
    submitted: 'отправлено',
    ai_reviewed: 'AI проверил',
    needs_revision: 'на доработке',
    accepted: 'принято',
    graded: 'оценено',
    zero: '0 за несдачу',
  }

  return (
    <section className="rounded-3xl border border-violet-400/15 bg-white/[0.025] p-5 shadow-xl shadow-violet-950/10">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-300/20 bg-violet-500/10">
          <DocumentTextIcon className="h-6 w-6 text-violet-300" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-white">Самостоятельные работы и РК</h2>
          <p className="text-sm font-medium text-gray-400">Раздел появляется, когда преподаватель открывает РК для вашей группы.</p>
        </div>
      </div>

      {assignments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-6 text-sm font-semibold text-gray-400">
          Сейчас нет открытых самостоятельных работ. Когда преподаватель объявит РК, здесь появится карточка загрузки.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="space-y-2">
            {assignments.map(assignment => {
              const isActive = assignment.id === activeAssignment?.id
              const submission = assignment.submission ?? works.find(work => work.assignment_id === assignment.id)
              return (
                <button
                  key={assignment.id}
                  type="button"
                  onClick={() => setActiveId(assignment.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isActive
                      ? 'border-violet-300/40 bg-violet-500/12'
                      : 'border-white/10 bg-black/20 hover:border-violet-300/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-white">{assignment.title}</p>
                      <p className="mt-1 text-xs font-bold text-gray-400">
                        {assignment.subject_name} · неделя {assignment.week_number}
                      </p>
                    </div>
                    <span className="rounded-full bg-violet-500/15 px-2.5 py-1 text-[11px] font-black text-violet-100">
                      {assignment.work_type.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs font-bold">
                    <span className={submission ? 'text-emerald-300' : 'text-amber-300'}>
                      {submission ? statusLabel[submission.status] || submission.status : 'ожидает загрузки'}
                    </span>
                    <span className="text-gray-500">
                      {assignment.due_at ? new Date(assignment.due_at).toLocaleDateString('ru-RU') : 'без дедлайна'}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
            {activeAssignment && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-black text-white">{activeAssignment.title}</p>
                    <p className="mt-1 text-sm font-semibold text-gray-400">
                      {activeAssignment.subject_name} · {activeAssignment.work_type.toUpperCase()} · неделя {activeAssignment.week_number}
                    </p>
                  </div>
                  {submitted && (
                    <span className="rounded-full border border-emerald-300/20 bg-emerald-500/10 px-3 py-1 text-xs font-black text-emerald-200">
                      {statusLabel[submitted.status] || submitted.status}
                    </span>
                  )}
                </div>

                {activeAssignment.instructions && (
                  <p className="mt-3 rounded-2xl border border-violet-300/15 bg-violet-500/10 p-3 text-sm font-semibold leading-6 text-violet-100">
                    {activeAssignment.instructions}
                  </p>
                )}

                {submitted?.teacher_comment && (
                  <p className="mt-3 rounded-2xl border border-amber-300/20 bg-amber-500/10 p-3 text-sm font-semibold leading-6 text-amber-100">
                    Комментарий преподавателя: {submitted.teacher_comment}
                  </p>
                )}

                {submitted?.teacher_score != null && (
                  <p className="mt-3 text-sm font-black text-emerald-300">Оценка преподавателя: {submitted.teacher_score}</p>
                )}

                {submitted?.ai_feedback?.summary && (
                  <p className="mt-3 text-sm font-semibold leading-6 text-gray-300">{submitted.ai_feedback.summary}</p>
                )}

                {submitted?.status !== 'accepted' && submitted?.status !== 'graded' && (
                  <div className="mt-4 grid gap-3">
                    <textarea
                      value={content}
                      onChange={event => setContent(event.target.value)}
                      rows={5}
                      placeholder="Вставьте текст работы или приложите файл..."
                      className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm font-semibold text-white outline-none placeholder:text-gray-500 focus:border-violet-300/50"
                    />
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.md"
                      onChange={event => setFile(event.target.files?.[0] ?? null)}
                      className="rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm font-semibold text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-500 file:px-3 file:py-2 file:text-sm file:font-black file:text-white"
                    />
                    <button type="button" onClick={submit} disabled={loading} className="rounded-xl bg-violet-500 px-4 py-3 text-sm font-black text-white transition hover:bg-violet-400 disabled:opacity-60">
                      {loading ? 'AI проверяет...' : submitted ? 'Отправить исправление' : 'Отправить работу'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export default function GradesPage() {
  const [subjects, setSubjects] = useState<SubjectMetrics[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [profileGpa, setProfileGpa] = useState<number | null>(null)

  useEffect(() => {
    Promise.all([
      api.get<GradeItem[]>('/grades/'),
      api.get<any>('/users/me/dashboard').catch(() => null),
    ]).then(([grades, dash]) => {
      if (dash?.student_profile?.gpa != null) setProfileGpa(dash.student_profile.gpa)

      const now = new Date()
      const currentMonth = now.getMonth()
      const semStart = currentMonth >= 8 
        ? new Date(now.getFullYear(), 8, 1) 
        : new Date(now.getFullYear(), 0, 20)

      const map = new Map<number, GradeItem[]>()
      for (const g of grades) {
        if (!map.has(g.subject_id)) map.set(g.subject_id, [])
        map.get(g.subject_id)!.push(g)
      }

      const groups: SubjectMetrics[] = []
      for (const [sid, grs] of map.entries()) {
        const weekMap = new Map<number, GradeItem[]>()
        for (let w = 1; w <= TOTAL_WEEKS; w++) weekMap.set(w, [])

        // Metrics logic
        let rk1Scores: number[] = []
        let rk2Scores: number[] = []
        let examScores: number[] = []
        let currentScores: number[] = []
        let overallScores: number[] = []

        for (const g of grs) {
          const w = guessWeek(g, semStart)
          // Correct the week for second midterm if needed
          const finalW = (g.grade_type === 'midterm2' || (g.grade_type === 'midterm' && w > 7 && rk1Scores.length > 0)) ? 15 : w
          weekMap.get(finalW)?.push(g)

          const pct = (g.score / (g.max_score || 100)) * 100
          overallScores.push(pct)

          if (g.grade_type === 'exam' || g.grade_type === 'final') {
            examScores.push(pct)
          } else if (g.grade_type === 'midterm1' || (g.grade_type === 'midterm' && finalW <= 7)) {
            rk1Scores.push(pct)
          } else if (g.grade_type === 'midterm2' || (g.grade_type === 'midterm' && finalW > 7)) {
            rk2Scores.push(pct)
          } else {
            currentScores.push(pct)
          }
        }

        const cells: WeekCell[] = []
        for (let w = 1; w <= TOTAL_WEEKS; w++) {
          const wGrades = weekMap.get(w)!
          const avg = wGrades.length ? wGrades.reduce((a, g) => a + (g.score / (g.max_score || 100)) * 100, 0) / wGrades.length : null
          cells.push({ week: w, grades: wGrades, avg })
        }

        const currentAvg = currentScores.length ? currentScores.reduce((a,b)=>a+b,0)/currentScores.length : null
        const rk1Avg = rk1Scores.length ? rk1Scores.reduce((a,b)=>a+b,0)/rk1Scores.length : null
        const rk2Avg = rk2Scores.length ? rk2Scores.reduce((a,b)=>a+b,0)/rk2Scores.length : null
        const rkScores = [rk1Avg, rk2Avg].filter((value): value is number => value != null)
        const independentAvg = rkScores.length ? rkScores.reduce((a, b) => a + b, 0) / rkScores.length : currentAvg
        const examAvg = examScores.length ? examScores.reduce((a,b)=>a+b,0)/examScores.length : (independentAvg ?? currentAvg)
        const fallbackAvg = overallScores.length ? overallScores.reduce((a, b) => a + b, 0) / overallScores.length : 0
        const overall = currentAvg != null
          ? (currentAvg * 0.25) + ((independentAvg ?? currentAvg) * 0.25) + ((examAvg ?? independentAvg ?? currentAvg) * 0.5)
          : fallbackAvg
        const letterInfo = getLetterGradeInfo(overall)

        groups.push({
          subject_id: sid,
          subject: grs[0].subject_name ?? `Предмет ${sid}`,
          credits: grs[0].subject_credits ?? 0,
          weeks: cells,
          overall,
          letter: letterInfo.letter,
          letterColor: letterInfo.color,
          currentAvg,
          rk1: rk1Avg,
          rk2: rk2Avg,
          exam: examScores.length ? examScores.reduce((a,b)=>a+b,0)/examScores.length : null,
          allGrades: grs
        })
      }
      
      groups.sort((a, b) => b.overall - a.overall)
      setSubjects(groups)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="relative w-16 h-16">
        <div className="absolute inset-0 rounded-full border-t-2 border-primary-500 animate-spin"></div>
        <div className="absolute inset-2 rounded-full border-r-2 border-secondary-500 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
      </div>
    </div>
  )

  const allScores = subjects.map(s => s.overall)
  const overallAvg = allScores.length ? allScores.reduce((a, b) => a + b, 0) / allScores.length : 0
  const gpa = profileGpa != null ? profileGpa : (overallAvg / 100) * 4.0

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header section with WOW stats */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-dark-200 to-dark-300 border border-white/5 shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
          <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[150%] bg-primary-500/10 blur-[100px] rounded-full mix-blend-screen" />
          <div className="absolute -bottom-[20%] -right-[10%] w-[50%] h-[150%] bg-secondary-500/10 blur-[100px] rounded-full mix-blend-screen" />
        </div>
        
        <div className="relative z-10 p-8 md:p-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div>
            <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400 tracking-tight mb-2">
              Транскрипт
            </h1>
            <p className="text-gray-400 text-sm md:text-base font-medium max-w-xl">
              Детальный анализ успеваемости за семестр. Просматривайте текущие оценки, рубежные контроли (РК) и результаты по 15 учебным неделям.
            </p>
          </div>
          
          <div className="flex items-center gap-4 bg-black/40 backdrop-blur-xl p-4 rounded-2xl border border-white/10 w-full md:w-auto">
            <div className="px-4 border-r border-white/10">
              <p className="text-xs text-primary-400 font-bold uppercase tracking-widest mb-1">GPA</p>
              <p className="text-4xl font-black text-white">{gpa.toFixed(2)}</p>
            </div>
            <div className="px-4">
              <p className="text-xs text-secondary-400 font-bold uppercase tracking-widest mb-1">Средний балл</p>
              <p className="text-4xl font-black text-white">{overallAvg.toFixed(1)}</p>
            </div>
          </div>
        </div>
      </div>

      <IndependentWorksPanel subjects={subjects} />

      {subjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-dark-200/30 rounded-3xl border border-white/5">
          <AcademicCapIcon className="w-16 h-16 text-gray-600 mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Оценок пока нет</h3>
          <p className="text-gray-500 text-center max-w-md">В этом семестре преподаватели еще не выставили вам оценки. Они появятся здесь сразу после проверки заданий.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Table Header (visible on lg screens) */}
          <div className="hidden lg:grid grid-cols-12 gap-4 px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">
            <div className="col-span-4">Предмет</div>
            <div className="col-span-1 text-center">Кредиты</div>
            <div className="col-span-1 text-center">Текущие</div>
            <div className="col-span-1 text-center">РК 1</div>
            <div className="col-span-2 text-center">РК 2 / Экз</div>
            <div className="col-span-3 text-right pr-12">Итоговый балл</div>
          </div>

          {/* Subject Cards */}
          {subjects.map((subj, idx) => {
            const isOpen = expandedId === subj.subject_id
            
            return (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                key={subj.subject_id}
                className={`bg-dark-200/60 backdrop-blur-md rounded-2xl border transition-all duration-300 overflow-hidden ${
                  isOpen ? 'border-primary-500/50 shadow-[0_0_30px_rgba(99,102,241,0.1)]' : 'border-white/5 hover:border-white/10'
                }`}
              >
                {/* Main Row */}
                <div 
                  className="p-5 lg:px-6 cursor-pointer flex flex-col lg:grid lg:grid-cols-12 gap-4 items-center group relative z-10"
                  onClick={() => setExpandedId(isOpen ? null : subj.subject_id)}
                >
                  <div className="col-span-4 flex items-center gap-4 w-full">
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${subj.letterColor} flex items-center justify-center shadow-lg flex-shrink-0`}>
                      <span className="text-white font-black text-xl">{subj.letter}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-base md:text-lg leading-tight group-hover:text-primary-400 transition-colors">
                        {subj.subject}
                      </h3>
                      <p className="text-gray-500 text-xs mt-1">{subj.allGrades.length} оценок</p>
                    </div>
                  </div>

                  <div className="col-span-1 hidden lg:flex justify-center w-full">
                    <span className="px-3 py-1 bg-white/5 rounded-lg text-gray-300 font-semibold text-sm">
                      {subj.credits || '-'}
                    </span>
                  </div>

                  <div className="col-span-1 flex justify-between lg:justify-center w-full lg:w-auto">
                    <span className="lg:hidden text-gray-500 text-sm">Текущие:</span>
                    <span className="font-bold text-blue-400">{subj.currentAvg ? subj.currentAvg.toFixed(1) : '—'}</span>
                  </div>

                  <div className="col-span-1 flex justify-between lg:justify-center w-full lg:w-auto">
                    <span className="lg:hidden text-gray-500 text-sm">РК 1:</span>
                    <span className="font-bold text-amber-400">{subj.rk1 ? subj.rk1.toFixed(1) : '—'}</span>
                  </div>

                  <div className="col-span-2 flex justify-between lg:justify-center items-center gap-2 w-full lg:w-auto">
                    <span className="lg:hidden text-gray-500 text-sm">РК 2 / Экз:</span>
                    <div className="flex gap-2">
                      <span className="font-bold text-purple-400">{subj.rk2 ? subj.rk2.toFixed(1) : '—'}</span>
                      <span className="text-gray-600">/</span>
                      <span className="font-bold text-emerald-400">{subj.exam ? subj.exam.toFixed(1) : '—'}</span>
                    </div>
                  </div>

                  <div className="col-span-3 flex justify-between lg:justify-end items-center gap-4 w-full lg:w-auto mt-2 lg:mt-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/5">
                    <span className="lg:hidden text-gray-500 text-sm">Итоговый:</span>
                    <div className="flex items-center gap-3">
                      <span className="text-2xl font-black text-white">{subj.overall.toFixed(1)}</span>
                      <motion.div 
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-gray-400"
                      >
                        <ChevronDownIcon className="w-5 h-5" />
                      </motion.div>
                    </div>
                  </div>
                </div>

                {/* Expanded Details (15 Weeks Timeline) */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden bg-black/20 border-t border-white/5"
                    >
                      <div className="p-6 lg:px-8">
                        <div className="flex items-center gap-2 mb-6">
                          <BeakerIcon className="w-5 h-5 text-primary-400" />
                          <h4 className="text-white font-bold">15-недельный прогресс</h4>
                        </div>

                        {/* Timeline Visualization */}
                        <div className="relative pt-8 pb-4">
                          {/* Track line */}
                          <div className="absolute top-[48px] left-0 w-full h-1 bg-white/5 rounded-full" />
                          
                          <div className="flex justify-between relative">
                            {subj.weeks.map(cell => {
                              const isMilestone1 = cell.week === 7
                              const isMilestone2 = cell.week === 15
                              const hasGrades = cell.grades.length > 0
                              
                              let dotColor = 'bg-gray-700 border-gray-600'
                              if (hasGrades && cell.avg !== null) {
                                if (cell.avg >= 90) dotColor = 'bg-emerald-500 border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                                else if (cell.avg >= 75) dotColor = 'bg-blue-500 border-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.5)]'
                                else if (cell.avg >= 60) dotColor = 'bg-yellow-500 border-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.5)]'
                                else dotColor = 'bg-red-500 border-red-400 shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                              }
                              
                              if (isMilestone1) dotColor = hasGrades ? 'bg-amber-500 border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.6)]' : 'bg-amber-900/50 border-amber-700/50'
                              if (isMilestone2) dotColor = hasGrades ? 'bg-purple-500 border-purple-300 shadow-[0_0_15px_rgba(168,85,247,0.6)]' : 'bg-purple-900/50 border-purple-700/50'

                              return (
                                <div key={cell.week} className="flex flex-col items-center group relative w-full">
                                  {/* Milestone Label */}
                                  <div className="absolute -top-7 text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
                                    {isMilestone1 && <span className="text-amber-400 flex items-center gap-1"><StarIcon className="w-3 h-3"/> РК1</span>}
                                    {isMilestone2 && <span className="text-purple-400 flex items-center gap-1"><TrophyIcon className="w-3 h-3"/> РК2/Экз</span>}
                                  </div>
                                  
                                  {/* Dot / Grade */}
                                  <div className="h-8 flex items-center justify-center z-10">
                                    {hasGrades && cell.avg !== null ? (
                                      <div className={`flex items-center justify-center rounded-lg border-2 ${dotColor} transition-transform group-hover:scale-110 duration-300 w-8 h-8 text-[11px] font-black text-white bg-dark-200`}>
                                        {Math.round(cell.avg)}
                                      </div>
                                    ) : (
                                      <div className={`w-3 h-3 rounded-full border-2 ${dotColor} transition-transform group-hover:scale-150 duration-300`} />
                                    )}
                                  </div>
                                  
                                  {/* Week Label */}
                                  <span className="mt-2 text-[10px] text-gray-500 font-semibold">{cell.week}</span>

                                  {/* Tooltip */}
                                  {hasGrades && (
                                    <div className="absolute top-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-20 pointer-events-none">
                                      <div className="bg-dark-100 border border-white/10 rounded-xl p-3 shadow-2xl min-w-[150px] transform -translate-x-1/2 ml-2">
                                        <p className="text-xs font-bold text-white mb-2 pb-2 border-b border-white/10">Неделя {cell.week}</p>
                                        <div className="space-y-2">
                                          {cell.grades.map(g => (
                                            <div key={g.id} className="flex justify-between items-center gap-4">
                                              <span className="text-xs text-gray-400">{GRADE_TYPE_LABELS[g.grade_type] || g.grade_type}</span>
                                              <span className="text-xs font-bold text-white">{g.score}/{g.max_score}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>

                        {/* Detailed Grades List (for deeper review) */}
                        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {subj.allGrades
                            .filter(g => ['midterm', 'midterm1', 'midterm2', 'exam', 'final', 'project'].includes(g.grade_type))
                            .slice()
                            .sort((a,b) => new Date(b.graded_at||'').getTime() - new Date(a.graded_at||'').getTime())
                            .map(g => {
                            const isMilestone = ['midterm', 'midterm1', 'midterm2', 'exam', 'final'].includes(g.grade_type)
                            return (
                              <div key={g.id} className={`p-3 rounded-xl border flex justify-between items-center ${
                                isMilestone ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-white/5 border-white/5'
                              }`}>
                                <div>
                                  <p className={`text-xs font-bold ${isMilestone ? 'text-indigo-400' : 'text-gray-300'}`}>
                                    {GRADE_TYPE_LABELS[g.grade_type] || g.grade_type}
                                  </p>
                                  {g.topic_name && <p className="text-[10px] text-gray-500 mt-0.5 truncate max-w-[150px]">{g.topic_name}</p>}
                                  <p className="text-[10px] text-gray-600 mt-1">
                                    {g.graded_at ? new Date(g.graded_at).toLocaleDateString('ru-RU') : ''} 
                                    {g.week_number ? ` • Неделя ${g.week_number}` : ''}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <span className="text-sm font-black text-white">{g.score}</span>
                                  <span className="text-xs text-gray-500">/{g.max_score}</span>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}
