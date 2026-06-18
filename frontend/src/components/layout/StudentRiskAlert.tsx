import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRightIcon,
  ExclamationTriangleIcon,
  SparklesIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import api from '@/services/api'
import { useAuthStore } from '@/store/authStore'

interface GradeRecord {
  id: number
  subject_name?: string | null
  topic_name?: string | null
  score: number
  max_score: number
  week_number?: number | null
  graded_at?: string | null
}

function gradePercent(grade: GradeRecord) {
  return grade.max_score > 0 ? Math.round((grade.score / grade.max_score) * 100) : 0
}

export default function StudentRiskAlert() {
  const user = useAuthStore(state => state.user)
  const [grades, setGrades] = useState<GradeRecord[]>([])
  const [dismissedSignature, setDismissedSignature] = useState<string | null>(null)

  useEffect(() => {
    if (user?.role !== 'student') return
    api.get<GradeRecord[]>('/grades/', { limit: 100 })
      .then(data => setGrades(Array.isArray(data) ? data : []))
      .catch(() => setGrades([]))
  }, [user?.role])

  const lowGrades = useMemo(() => {
    return grades
      .filter(grade => gradePercent(grade) < 60)
      .sort((a, b) => gradePercent(a) - gradePercent(b))
      .slice(0, 3)
  }, [grades])

  const signature = lowGrades.map(grade => grade.id).join('-')

  useEffect(() => {
    if (!signature) return
    if (sessionStorage.getItem(`student-risk-alert:${signature}`) === '1') {
      setDismissedSignature(signature)
    }
  }, [signature])

  if (user?.role !== 'student' || lowGrades.length === 0 || dismissedSignature === signature) {
    return null
  }

  const worst = lowGrades[0]
  const worstPercent = gradePercent(worst)

  const dismiss = () => {
    sessionStorage.setItem(`student-risk-alert:${signature}`, '1')
    setDismissedSignature(signature)
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -10, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="fixed right-4 top-24 z-[70] w-[min(420px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-red-400/30 bg-slate-950/95 text-white shadow-[0_18px_60px_rgba(239,68,68,0.28)] backdrop-blur-2xl"
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-300 to-transparent" />
        <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-red-500/20 blur-2xl" />
        <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-red-400 via-amber-300 to-primary-400" />

        <div className="relative p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/15">
                <span className="absolute h-11 w-11 rounded-xl bg-red-500/20 animate-ping" />
                <ExclamationTriangleIcon className="relative h-6 w-6 text-red-300" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-red-200/80">Риск успеваемости</p>
                <h3 className="text-base font-black leading-tight">Есть оценка ниже порога</h3>
              </div>
            </div>
            <button onClick={dismiss} className="rounded-lg p-1.5 text-gray-400 transition hover:bg-white/10 hover:text-white">
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{worst.subject_name || 'Предмет'}</p>
                <p className="mt-0.5 truncate text-xs text-gray-400">
                  {worst.topic_name || (worst.week_number ? `Неделя ${worst.week_number}` : 'Нужно подтянуть тему')}
                </p>
              </div>
              <span className="shrink-0 rounded-xl bg-red-500/15 px-3 py-1 text-lg font-black text-red-300">
                {worstPercent}%
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Link
              to="/ai/plan"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-black text-white transition hover:bg-primary-500"
            >
              <SparklesIcon className="h-4 w-4" />
              Открыть план
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              to="/education/grades"
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm font-bold text-gray-300 transition hover:bg-white/10 hover:text-white"
            >
              Оценки
            </Link>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
