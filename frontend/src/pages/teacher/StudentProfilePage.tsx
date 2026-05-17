import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import api from '@/services/api'
import {
  ArrowLeftIcon,
  AcademicCapIcon,
  EnvelopeIcon,
  PhoneIcon,
  ClockIcon,
  ChevronDownIcon,
  StarIcon,
  TrophyIcon,
  BeakerIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline'

interface GradeItem {
  id: number
  subject_id: number
  subject_name: string
  subject_credits: number | null
  grade_type: string
  score: number
  max_score: number
  week_number: number | null
  topic_name: string | null
  comment: string | null
  date: string | null
}

interface StudentData {
  id: number
  user_id: number
  student_id: string
  full_name: string
  first_name: string
  last_name: string
  email: string
  phone?: string
  avatar_url?: string
  group_id: number
  group_name: string
  gpa: number | null
  payment_type: string
  scholarship_status: string
  current_course: number | null
  grades: GradeItem[]
  attendance_rate: number | null
  attendance_total: number
  attendance_present: number
}

const PAYMENT_LABELS: Record<string, string> = { budget: 'Бюджет', grant: 'Грант', paid: 'Платное' }
const SCHOLARSHIP_LABELS: Record<string, { label: string; cls: string }> = {
  none: { label: 'Нет стипендии', cls: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' },
  standard: { label: 'Обычная', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  increased: { label: 'Повышенная', cls: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  presidential: { label: 'Президентская', cls: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
}

const GRADE_TYPES: Record<string, string> = {
  weekly: 'Недельная', midterm1: 'РК1', midterm2: 'РК2', exam: 'Экзамен',
  // legacy fallbacks
  homework: 'ДЗ', classwork: 'КР', test: 'Тест', midterm: 'РК', final: 'Финал',
}

const TOTAL_WEEKS = 15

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
  if (g.grade_type === 'midterm1' || g.grade_type === 'midterm') return 7
  if (g.grade_type === 'exam' || g.grade_type === 'final' || g.grade_type === 'midterm2') return 15
  if (!g.date) return 1
  const d = new Date(g.date)
  const diff = Math.floor((d.getTime() - semesterStart.getTime()) / (7 * 24 * 3600 * 1000))
  return Math.max(1, Math.min(15, diff + 1))
}

export default function StudentProfilePage() {
  const { studentId } = useParams<{ studentId: string }>()
  const [data, setData] = useState<StudentData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<number | string | null>(null)

  useEffect(() => {
    if (!studentId) return
    api.get<StudentData>(`/teacher/students/${studentId}`)
      .then(setData)
      .catch(() => setError('Не удалось загрузить профиль студента'))
      .finally(() => setLoading(false))
  }, [studentId])

  if (loading) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="relative w-16 h-16">
        <div className="absolute inset-0 rounded-full border-t-2 border-primary-500 animate-spin"></div>
        <div className="absolute inset-2 rounded-full border-r-2 border-secondary-500 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
      </div>
    </div>
  )

  if (error || !data) return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <ExclamationTriangleIcon className="w-12 h-12 text-red-400" />
      <p className="text-gray-500">{error || 'Студент не найден'}</p>
      <Link to="/teacher/students" className="text-primary-500 hover:text-primary-600 text-sm">← Назад к списку</Link>
    </div>
  )

  const sch = SCHOLARSHIP_LABELS[data.scholarship_status] ?? SCHOLARSHIP_LABELS.none
  const attPercent = data.attendance_rate != null ? Math.round(data.attendance_rate * 100) : null

  // Calculate 15-week metrics exactly like GradesPage
  const now = new Date()
  const currentMonth = now.getMonth()
  const semStart = currentMonth >= 8 
    ? new Date(now.getFullYear(), 8, 1) 
    : new Date(now.getFullYear(), 0, 20)

  const map = new Map<string | number, GradeItem[]>()
  for (const g of data.grades) {
    const key = g.subject_id || g.subject_name || 'Неизвестный предмет'
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(g)
  }

  const subjectsMetrics = []
  for (const [sid, grs] of map.entries()) {
    const weekMap = new Map<number, GradeItem[]>()
    for (let w = 1; w <= TOTAL_WEEKS; w++) weekMap.set(w, [])

    let rk1Scores: number[] = []
    let rk2Scores: number[] = []
    let examScores: number[] = []
    let currentScores: number[] = []
    let overallScores: number[] = []

    for (const g of grs) {
      const w = guessWeek(g, semStart)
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

    const cells = []
    for (let w = 1; w <= TOTAL_WEEKS; w++) {
      const wGrades = weekMap.get(w)!
      const avg = wGrades.length ? wGrades.reduce((a, g) => a + (g.score / (g.max_score || 100)) * 100, 0) / wGrades.length : null
      cells.push({ week: w, grades: wGrades, avg })
    }

    const overall = overallScores.length ? overallScores.reduce((a, b) => a + b, 0) / overallScores.length : 0
    const letterInfo = getLetterGradeInfo(overall)

    subjectsMetrics.push({
      subject_id: sid,
      subject: grs[0].subject_name ?? `Предмет ${sid}`,
      credits: grs[0].subject_credits ?? 0,
      weeks: cells,
      overall,
      letter: letterInfo.letter,
      letterColor: letterInfo.color,
      currentAvg: currentScores.length ? currentScores.reduce((a,b)=>a+b,0)/currentScores.length : null,
      rk1: rk1Scores.length ? rk1Scores.reduce((a,b)=>a+b,0)/rk1Scores.length : null,
      rk2: rk2Scores.length ? rk2Scores.reduce((a,b)=>a+b,0)/rk2Scores.length : null,
      exam: examScores.length ? examScores.reduce((a,b)=>a+b,0)/examScores.length : null,
      allGrades: grs
    })
  }
  subjectsMetrics.sort((a, b) => b.overall - a.overall)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Back button */}
      <div className="flex items-center gap-4">
        <Link to="/teacher/students"
          className="p-2 rounded-xl bg-dark-200/50 backdrop-blur-md border border-white/5 hover:bg-white/5 transition-colors">
          <ArrowLeftIcon className="w-5 h-5 text-gray-400" />
        </Link>
        <div>
          <h1 className="text-2xl font-black text-white">{data.full_name}</h1>
          <p className="text-gray-500 text-sm mt-0.5">ID: {data.student_id} • {data.group_name}{data.current_course ? ` • ${data.current_course}-й курс` : ''}</p>
        </div>
      </div>

      {/* Top Profile Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Profile */}
        <div className="bg-dark-200/60 backdrop-blur-md rounded-3xl border border-white/5 p-6 flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center text-white text-2xl font-bold shadow-xl mb-4">
            {data.avatar_url
              ? <img src={data.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
              : `${data.first_name[0]}${data.last_name[0]}`}
          </div>
          <h3 className="font-bold text-white text-lg">{data.full_name}</h3>
          <p className="text-sm text-gray-400 font-mono mt-1">{data.student_id}</p>
          <div className="flex flex-wrap gap-2 mt-4 justify-center">
            <span className="text-xs px-3 py-1 rounded-full bg-primary-500/20 text-primary-400 border border-primary-500/20">
              {data.group_name}
            </span>
            <span className="text-xs px-3 py-1 rounded-full bg-white/5 text-gray-300 border border-white/10">
              {PAYMENT_LABELS[data.payment_type] ?? data.payment_type}
            </span>
            <span className={`text-xs px-3 py-1 rounded-full border border-current ${sch.cls.replace('bg-', 'border-').replace('text-', 'text-')}`}>
              {sch.label}
            </span>
          </div>
          <div className="flex flex-col gap-2 mt-6 w-full text-left text-sm px-4">
            {data.email && (
              <div className="flex items-center gap-3 text-gray-400">
                <EnvelopeIcon className="w-4 h-4 text-gray-500" /> <span className="truncate">{data.email}</span>
              </div>
            )}
            {data.phone && (
              <div className="flex items-center gap-3 text-gray-400">
                <PhoneIcon className="w-4 h-4 text-gray-500" /> <span>{data.phone}</span>
              </div>
            )}
          </div>
        </div>

        {/* GPA */}
        <div className="bg-dark-200/60 backdrop-blur-md rounded-3xl border border-white/5 p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
            <AcademicCapIcon className="w-32 h-32 text-white" />
          </div>
          <h4 className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-6 relative z-10">Успеваемость (GPA)</h4>
          <div className="flex flex-col items-center relative z-10">
            <span className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-br from-white to-gray-400">
              {data.gpa?.toFixed(2) ?? '—'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-8 relative z-10">
            <div className="text-center p-3 rounded-2xl bg-white/5 border border-white/5">
              <p className="text-xl font-bold text-white">{data.grades.length}</p>
              <p className="text-xs text-gray-500 mt-1">Оценок всего</p>
            </div>
            <div className="text-center p-3 rounded-2xl bg-white/5 border border-white/5">
              <p className="text-xl font-bold text-white">{subjectsMetrics.length}</p>
              <p className="text-xs text-gray-500 mt-1">Предметов</p>
            </div>
          </div>
        </div>

        {/* Attendance */}
        <div className="bg-dark-200/60 backdrop-blur-md rounded-3xl border border-white/5 p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
            <ClockIcon className="w-32 h-32 text-white" />
          </div>
          <h4 className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-6 relative z-10">Посещаемость</h4>
          <div className="flex flex-col items-center relative z-10">
            {attPercent != null ? (
              <span className={`text-6xl font-black ${attPercent >= 85 ? 'text-green-400' : attPercent >= 70 ? 'text-yellow-400' : 'text-red-400'}`}>
                {attPercent}%
              </span>
            ) : (
              <span className="text-6xl font-black text-gray-600">—</span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 mt-8 relative z-10">
            <div className="text-center p-3 rounded-2xl bg-green-500/10 border border-green-500/20">
              <p className="text-xl font-bold text-green-400">{data.attendance_present}</p>
              <p className="text-xs text-green-500/70 mt-1">Присутствовал</p>
            </div>
            <div className="text-center p-3 rounded-2xl bg-red-500/10 border border-red-500/20">
              <p className="text-xl font-bold text-red-400">{data.attendance_total - data.attendance_present}</p>
              <p className="text-xs text-red-500/70 mt-1">Пропустил</p>
            </div>
          </div>
        </div>
      </div>

      {/* Local AI Analysis / Warning Section */}
      {subjectsMetrics.some(sm => sm.overall < 70) && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-3xl p-6 md:p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
            <svg className="w-48 h-48 text-red-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
          </div>
          <h3 className="font-bold text-red-400 mb-4 flex items-center gap-2 uppercase tracking-wider text-sm relative z-10">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            Внимание: проблемные предметы
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
            {subjectsMetrics.filter(sm => sm.overall < 70).map(sm => (
              <div key={sm.subject_id} className="bg-dark-200/80 backdrop-blur-sm border border-red-500/20 rounded-2xl p-4">
                <p className="font-bold text-white mb-2 truncate" title={sm.subject}>{sm.subject}</p>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-gray-400">Текущий балл:</span>
                  <span className={`font-black ${sm.overall < 50 ? 'text-red-500' : 'text-yellow-500'}`}>{sm.overall.toFixed(1)}%</span>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold mb-1">Проблемные недели/темы:</p>
                  {sm.weeks.filter(w => w.avg !== null && w.avg < 60).slice(0, 3).map(w => (
                    <div key={w.week} className="flex justify-between items-center text-xs">
                      <span className="text-gray-400">Неделя {w.week}</span>
                      <span className="text-red-400 font-medium">{w.avg?.toFixed(0)}%</span>
                    </div>
                  ))}
                  {sm.weeks.filter(w => w.avg !== null && w.avg < 60).length === 0 && (
                    <p className="text-xs text-gray-500 italic">Слабых недель нет, но общий балл низкий из-за пропущенных работ.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3 my-4">
        <Link to="/teacher/grades" className="px-5 py-2.5 bg-primary-600 hover:bg-primary-500 text-white rounded-xl text-sm font-bold transition-all shadow-[0_0_15px_rgba(99,102,241,0.3)]">
          + Выставить оценку
        </Link>
        <Link to="/teacher/attendance" className="px-5 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl text-sm font-bold transition-all">
          Отметить посещаемость
        </Link>
      </div>

      {/* Subjects Grades Grid (15 weeks) - using exact GradesPage design */}
      <h3 className="text-xl font-black text-white mt-10 mb-4 px-2">Оценки и транскрипт</h3>
      
      {subjectsMetrics.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-dark-200/30 rounded-3xl border border-white/5">
          <AcademicCapIcon className="w-16 h-16 text-gray-600 mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Оценок пока нет</h3>
          <p className="text-gray-500">У студента нет оценок по вашим предметам.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="hidden lg:grid grid-cols-12 gap-4 px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-widest">
            <div className="col-span-4">Предмет</div>
            <div className="col-span-1 text-center">Кредиты</div>
            <div className="col-span-1 text-center">Текущие</div>
            <div className="col-span-1 text-center">РК 1</div>
            <div className="col-span-2 text-center">РК 2 / Экз</div>
            <div className="col-span-3 text-right pr-12">Итоговый балл</div>
          </div>

          {subjectsMetrics.map((subj, idx) => {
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
                    <span className="font-bold text-blue-400">{subj.currentAvg ? `${subj.currentAvg.toFixed(1)}%` : '—'}</span>
                  </div>

                  <div className="col-span-1 flex justify-between lg:justify-center w-full lg:w-auto">
                    <span className="lg:hidden text-gray-500 text-sm">РК 1:</span>
                    <span className="font-bold text-amber-400">{subj.rk1 ? `${subj.rk1.toFixed(1)}%` : '—'}</span>
                  </div>

                  <div className="col-span-2 flex justify-between lg:justify-center items-center gap-2 w-full lg:w-auto">
                    <span className="lg:hidden text-gray-500 text-sm">РК 2 / Экз:</span>
                    <div className="flex gap-2">
                      <span className="font-bold text-purple-400">{subj.rk2 ? `${subj.rk2.toFixed(1)}%` : '—'}</span>
                      <span className="text-gray-600">/</span>
                      <span className="font-bold text-emerald-400">{subj.exam ? `${subj.exam.toFixed(1)}%` : '—'}</span>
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

                        <div className="relative pt-8 pb-4">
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
                                  <div className="absolute -top-7 text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
                                    {isMilestone1 && <span className="text-amber-400 flex items-center gap-1"><StarIcon className="w-3 h-3"/> РК1</span>}
                                    {isMilestone2 && <span className="text-purple-400 flex items-center gap-1"><TrophyIcon className="w-3 h-3"/> РК2/Экз</span>}
                                  </div>
                                  
                                  <div className="h-8 flex items-center justify-center z-10">
                                    {hasGrades && cell.avg !== null ? (
                                      <div className={`flex items-center justify-center rounded-lg border-2 ${dotColor} transition-transform group-hover:scale-110 duration-300 w-8 h-8 text-[11px] font-black text-white bg-dark-200`}>
                                        {Math.round(cell.avg)}
                                      </div>
                                    ) : (
                                      <div className={`w-3 h-3 rounded-full border-2 ${dotColor} transition-transform group-hover:scale-150 duration-300`} />
                                    )}
                                  </div>
                                  <span className="mt-2 text-[10px] text-gray-500 font-semibold">{cell.week}</span>

                                  {hasGrades && (
                                    <div className="absolute top-10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-20 pointer-events-none">
                                      <div className="bg-dark-100 border border-white/10 rounded-xl p-3 shadow-2xl min-w-[150px] transform -translate-x-1/2 ml-2">
                                        <p className="text-xs font-bold text-white mb-2 pb-2 border-b border-white/10">Неделя {cell.week}</p>
                                        <div className="space-y-2">
                                          {cell.grades.map(g => (
                                            <div key={g.id} className="flex justify-between items-center gap-4">
                                              <span className="text-xs text-gray-400">{GRADE_TYPES[g.grade_type] || g.grade_type}</span>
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

                        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {subj.allGrades
                            .filter(g => ['midterm', 'midterm1', 'midterm2', 'exam', 'final', 'project'].includes(g.grade_type))
                            .slice()
                            .sort((a,b) => new Date(b.date||'').getTime() - new Date(a.date||'').getTime())
                            .map(g => {
                            const isMilestone = ['midterm', 'midterm1', 'midterm2', 'exam', 'final'].includes(g.grade_type)
                            return (
                              <div key={g.id} className={`p-3 rounded-xl border flex justify-between items-center ${
                                isMilestone ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-white/5 border-white/5'
                              }`}>
                                <div>
                                  <p className={`text-xs font-bold ${isMilestone ? 'text-indigo-400' : 'text-gray-300'}`}>
                                    {GRADE_TYPES[g.grade_type] || g.grade_type}
                                  </p>
                                  {g.topic_name && <p className="text-[10px] text-gray-500 mt-0.5 truncate max-w-[150px]">{g.topic_name}</p>}
                                  <p className="text-[10px] text-gray-600 mt-1">
                                    {g.date ? new Date(g.date).toLocaleDateString('ru-RU') : ''} 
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
