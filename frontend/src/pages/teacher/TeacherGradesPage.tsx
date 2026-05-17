import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import api from '@/services/api'
import {
  PlusIcon,
  CheckCircleIcon,
  AcademicCapIcon,
  ChevronDownIcon,
  BookOpenIcon,
  TagIcon,
  StarIcon,
  TrophyIcon
} from '@heroicons/react/24/outline'

interface Group {
  id: number
  name: string
  students: Student[]
}

interface Student {
  id: number
  name: string
  student_id: string
  gpa?: number
}

interface Subject {
  id: number
  name: string
  code: string
}

interface Topic {
  id: number
  subject_id: number
  name: string
  title: string
  order_num: number
}

interface GradeRecord {
  id: number
  student_id: number
  student_name: string
  subject_id: number
  subject_name: string
  topic_id?: number | null
  topic_name?: string | null
  grade_type: string
  score: number
  max_score: number
  week_number?: number | null
  comment?: string
  created_at: string
}

const GRADE_TYPES = [
  { value: 'weekly',    label: 'Еженедельная' },
  { value: 'midterm1',  label: 'Рубежный контроль 1' },
  { value: 'midterm2',  label: 'Рубежный контроль 2' },
  { value: 'exam',      label: 'Экзамен' },
]

const WEEKS = Array.from({ length: 15 }, (_, i) => i + 1)

function gradeColor(score: number, max: number) {
  const pct = (score / max) * 100
  if (pct >= 90) return 'text-green-500'
  if (pct >= 75) return 'text-blue-500'
  if (pct >= 60) return 'text-yellow-500'
  return 'text-red-500'
}

function gradeBgColor(score: number, max: number) {
  const pct = (score / max) * 100
  if (pct >= 90) return 'bg-green-500/10 border-green-500/20'
  if (pct >= 75) return 'bg-blue-500/10 border-blue-500/20'
  if (pct >= 60) return 'bg-yellow-500/10 border-yellow-500/20'
  return 'bg-red-500/10 border-red-500/20'
}

export default function TeacherGradesPage() {
  const [groups, setGroups] = useState<Group[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [topics, setTopics] = useState<Topic[]>([])
  const [selectedGroup, setSelectedGroup] = useState<number | null>(null)
  const [selectedSubject, setSelectedSubject] = useState<number | null>(null)
  const [selectedTopic, setSelectedTopic] = useState<number | null>(null)
  const [grades, setGrades] = useState<GradeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  
  const [formData, setFormData] = useState({
    student_id: '',
    subject_id: '',
    topic_id: '',
    grade_type: 'weekly',
    score: '',
    max_score: '100',
    comment: '',
    week_number: '',
  })

  useEffect(() => {
    Promise.all([
      api.get<Group[]>('/teacher/my-groups'),
      api.get<Subject[]>('/teacher/my-subjects'),
    ]).then(([g, s]) => {
      const gs = Array.isArray(g) ? g : []
      const ss = Array.isArray(s) ? s : []
      setGroups(gs)
      setSubjects(ss)
      if (gs.length) setSelectedGroup(gs[0].id)
      if (ss.length) setSelectedSubject(ss[0].id)
    }).catch(() => { }).finally(() => setLoading(false))
  }, [])

  const formSubjectId = formData.subject_id || (selectedSubject ? String(selectedSubject) : '')
  useEffect(() => {
    if (!formSubjectId) return
    api.get<Topic[]>(`/topics/?subject_id=${formSubjectId}`)
      .then(data => setTopics(Array.isArray(data) ? data : []))
      .catch(() => setTopics([]))
  }, [formSubjectId])

  useEffect(() => {
    if (!selectedGroup) return
    const params = selectedSubject ? `?subject_id=${selectedSubject}` : ''
    api.get<GradeRecord[]>(`/teacher/groups/${selectedGroup}/grades${params}`)
      .then(data => setGrades(Array.isArray(data) ? data : []))
      .catch(() => setGrades([]))
  }, [selectedGroup, selectedSubject])

  const currentGroup = groups.find(g => g.id === selectedGroup)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const subjectId = Number(formData.subject_id || selectedSubject || subjects[0]?.id)
      
      let finalWeek = null
      if (formData.grade_type === 'weekly') {
        finalWeek = formData.week_number ? Number(formData.week_number) : null
      } else if (formData.grade_type === 'midterm1') {
        finalWeek = 7
      } else if (formData.grade_type === 'midterm2' || formData.grade_type === 'exam') {
        finalWeek = 15
      }

      await api.post('/teacher/grades', {
        student_id: Number(formData.student_id),
        subject_id: subjectId,
        topic_id: formData.topic_id ? Number(formData.topic_id) : null,
        grade_type: formData.grade_type,
        score: Number(formData.score),
        max_score: Number(formData.max_score),
        comment: formData.comment || null,
        week_number: finalWeek,
      })
      const params = selectedSubject ? `?subject_id=${selectedSubject}` : ''
      const data = await api.get<GradeRecord[]>(`/teacher/groups/${selectedGroup}/grades${params}`)
      setGrades(Array.isArray(data) ? data : [])
      setShowForm(false)
      setFormData({ student_id: '', subject_id: '', topic_id: '', grade_type: 'weekly', score: '', max_score: '100', comment: '', week_number: '' })
    } finally {
      setSaving(false)
    }
  }

  const SelectWrapper = ({ children }: { children: React.ReactNode }) => (
    <div className="relative">
      {children}
      <ChevronDownIcon className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
    </div>
  )

  const inputClass = "w-full appearance-none px-4 py-2.5 pr-8 rounded-xl border border-white/10 bg-black/40 text-white focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm transition-all shadow-inner"

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
    </div>
  )

  const studentsMatrix = currentGroup?.students.map(student => {
    let studentGrades = grades.filter(g => g.student_id === student.id)
    if (selectedTopic) {
      studentGrades = studentGrades.filter(g => g.topic_id === selectedTopic)
    }
    
    // Group grades by week 1-15
    const weekData = new Map<number, GradeRecord[]>()
    for (let i = 1; i <= 15; i++) weekData.set(i, [])
    
    let rk1: GradeRecord | null = null
    let rk2: GradeRecord | null = null
    let exam: GradeRecord | null = null

    for (const g of studentGrades) {
      if (g.grade_type === 'exam') exam = g
      else if (g.grade_type === 'midterm1') rk1 = g
      else if (g.grade_type === 'midterm2') rk2 = g
      else if (g.week_number && g.week_number >= 1 && g.week_number <= 15) {
        weekData.get(g.week_number)?.push(g)
      } else {
        // Fallback for old data without week_number (put in week 1)
        weekData.get(1)?.push(g)
      }
    }

    const overallPct = studentGrades.length ? studentGrades.reduce((a, g) => a + (g.score / g.max_score) * 100, 0) / studentGrades.length : null

    return {
      student,
      weeks: Array.from({ length: 15 }, (_, i) => i + 1).map(w => ({
        week: w,
        grades: weekData.get(w) || []
      })),
      rk1, rk2, exam,
      overallPct
    }
  }) || []

  // Topic mastery stats for current subject
  const topicMastery = topics.map(t => {
    const tGrades = grades.filter(g => g.topic_id === t.id)
    const avg = tGrades.length ? tGrades.reduce((a, g) => a + (g.score / g.max_score) * 100, 0) / tGrades.length : null
    const struggling = tGrades.filter(g => (g.score / g.max_score) * 100 < 60).length
    return { topic: t, avg, count: tGrades.length, struggling }
  }).filter(tm => tm.count > 0)

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pb-12">

      {/* Header WOW style */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-dark-200 to-dark-300 border border-white/5 shadow-2xl p-8 md:p-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
          <div className="absolute -top-[50%] -left-[10%] w-[50%] h-[200%] bg-primary-500/10 blur-[100px] rounded-full mix-blend-screen" />
          <div className="absolute -bottom-[50%] -right-[10%] w-[50%] h-[200%] bg-secondary-500/10 blur-[100px] rounded-full mix-blend-screen" />
        </div>
        
        <div className="relative z-10">
          <h1 className="text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400 tracking-tight mb-2">
            Журнал оценок
          </h1>
          <p className="text-gray-400 text-sm md:text-base font-medium">
            Сводная таблица успеваемости на 15 недель
          </p>
        </div>
        <button onClick={() => setShowForm(v => !v)}
          className="relative z-10 flex items-center gap-2 px-5 py-3 bg-primary-600 hover:bg-primary-500 text-white rounded-xl transition-all shadow-[0_0_20px_rgba(99,102,241,0.3)] font-bold">
          <PlusIcon className="w-5 h-5" />
          {showForm ? 'Закрыть форму' : 'Добавить оценку'}
        </button>
      </div>

      {/* Add grade form */}
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="bg-dark-200/60 backdrop-blur-md rounded-3xl border border-white/5 p-6 md:p-8">
              <h3 className="font-black text-white mb-6 flex items-center gap-3 text-lg">
                <span className="w-8 h-8 rounded-full bg-primary-500/20 flex items-center justify-center text-primary-400">
                  <PlusIcon className="w-4 h-4" />
                </span>
                Новая оценка
              </h3>
              
              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Student */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Студент</label>
                  <SelectWrapper>
                    <select value={formData.student_id} onChange={e => setFormData(p => ({ ...p, student_id: e.target.value }))} required className={inputClass}>
                      <option value="">Выберите студента...</option>
                      {currentGroup?.students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </SelectWrapper>
                </div>

                {/* Subject */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Предмет</label>
                  <SelectWrapper>
                    <select
                      value={formData.subject_id || selectedSubject || subjects[0]?.id || ''}
                      onChange={e => setFormData(p => ({ ...p, subject_id: e.target.value, topic_id: '' }))}
                      className={inputClass}>
                      {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </SelectWrapper>
                </div>

                {/* Grade type */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Тип работы</label>
                  <SelectWrapper>
                    <select value={formData.grade_type} onChange={e => setFormData(p => ({ ...p, grade_type: e.target.value, week_number: '' }))} className={inputClass}>
                      {GRADE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </SelectWrapper>
                </div>

                {/* Week Number - Only shown if type is Weekly */}
                {formData.grade_type === 'weekly' && (
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Неделя (1-15)</label>
                    <SelectWrapper>
                      <select value={formData.week_number} onChange={e => setFormData(p => ({ ...p, week_number: e.target.value }))} className={inputClass} required>
                        <option value="">Выберите неделю...</option>
                        {WEEKS.map(w => <option key={w} value={w}>Неделя {w}</option>)}
                      </select>
                    </SelectWrapper>
                  </div>
                )}

                {/* Topic */}
                <div className={formData.grade_type === 'weekly' ? 'md:col-span-2' : 'lg:col-span-3'}>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <TagIcon className="w-4 h-4 text-purple-400" /> Привязка к теме учебного плана
                  </label>
                  <SelectWrapper>
                    <select value={formData.topic_id} onChange={e => setFormData(p => ({ ...p, topic_id: e.target.value }))} className={inputClass}>
                      <option value="">— Без привязки к теме —</option>
                      {topics.map(t => (
                        <option key={t.id} value={t.id}>{t.order_num}. {t.title || t.name}</option>
                      ))}
                    </select>
                  </SelectWrapper>
                </div>

                {/* Score */}
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Оценка</label>
                  <input type="number" min={0} max={Number(formData.max_score)} value={formData.score}
                    onChange={e => setFormData(p => ({ ...p, score: e.target.value }))} required
                    placeholder="Например: 85"
                    className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Макс. балл</label>
                  <input type="number" min={1} value={formData.max_score}
                    onChange={e => setFormData(p => ({ ...p, max_score: e.target.value }))}
                    className={inputClass} />
                </div>

                {/* Comment */}
                <div className="lg:col-span-3">
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Комментарий (необязательно)</label>
                  <input type="text" value={formData.comment}
                    onChange={e => setFormData(p => ({ ...p, comment: e.target.value }))}
                    placeholder="Пара слов за что снижен или повышен балл..."
                    className={inputClass} />
                </div>

                {/* Actions */}
                <div className="lg:col-span-3 flex justify-end gap-3 pt-6 border-t border-white/5">
                  <button type="button" onClick={() => setShowForm(false)}
                    className="px-6 py-2.5 text-sm text-gray-400 font-bold hover:text-white hover:bg-white/5 rounded-xl transition-colors">
                    Отмена
                  </button>
                  <button type="submit" disabled={saving}
                    className="flex items-center gap-2 px-8 py-2.5 bg-primary-600 text-white rounded-xl font-bold hover:bg-primary-500 disabled:opacity-50 transition-colors shadow-lg">
                    {saving ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircleIcon className="w-5 h-5" />}
                    Выставить оценку
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters */}
      <div className="flex flex-col gap-4 bg-dark-200/40 p-4 rounded-2xl border border-white/5">
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-gray-500 font-bold text-sm uppercase tracking-wider">Группа:</span>
            <div className="flex gap-2 bg-black/40 p-1 rounded-xl">
              {groups.map(g => (
                <button key={g.id} onClick={() => setSelectedGroup(g.id)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${selectedGroup === g.id ? 'bg-primary-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}>
                  {g.name}
                </button>
              ))}
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <span className="text-gray-500 font-bold text-sm uppercase tracking-wider">Предмет:</span>
            <div className="flex gap-2 bg-black/40 p-1 rounded-xl flex-wrap">
              <button onClick={() => { setSelectedSubject(null); setSelectedTopic(null); }}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${!selectedSubject ? 'bg-secondary-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}>
                Все предметы
              </button>
              {subjects.map(s => (
                <button key={s.id} onClick={() => { setSelectedSubject(s.id); setSelectedTopic(null); }}
                  className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${selectedSubject === s.id ? 'bg-secondary-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Topic Filter */}
        {selectedSubject && topics.length > 0 && (
          <div className="flex items-center gap-3 mt-2 border-t border-white/5 pt-4">
            <span className="text-gray-500 font-bold text-sm uppercase tracking-wider">Тема:</span>
            <div className="flex gap-2 bg-black/40 p-1 rounded-xl flex-wrap">
              <button onClick={() => setSelectedTopic(null)}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${!selectedTopic ? 'bg-purple-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}>
                Все темы
              </button>
              {topics.map(t => (
                <button key={t.id} onClick={() => setSelectedTopic(t.id)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${selectedTopic === t.id ? 'bg-purple-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}>
                  {t.order_num}. {t.title || t.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Topics mastery (only if subject selected) */}
      {selectedSubject && topicMastery.length > 0 && (
        <div className="bg-dark-200/60 backdrop-blur-md rounded-2xl border border-white/5 p-5">
          <h3 className="font-bold text-white mb-4 flex items-center gap-2 text-sm uppercase tracking-wider">
            <BookOpenIcon className="w-5 h-5 text-purple-400" /> Темы с низким средним баллом
          </h3>
          <div className="flex flex-wrap gap-2">
            {topicMastery.sort((a, b) => (a.avg ?? 100) - (b.avg ?? 100)).map(({ topic: t, avg, struggling }) => {
              const pct = avg ?? 0
              if (pct >= 75) return null // Only show problem ones
              return (
                <div key={t.id} className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 px-3 py-1.5 rounded-xl text-xs font-semibold">
                  <span className="truncate max-w-[200px]">{t.order_num}. {t.title || t.name}</span>
                  <span className="px-1.5 py-0.5 bg-red-500/20 rounded-md">{pct.toFixed(0)} баллов</span>
                  {struggling > 0 && <span className="opacity-70">({struggling} отстают)</span>}
                </div>
              )
            })}
            {topicMastery.every(tm => (tm.avg ?? 0) >= 75) && (
              <p className="text-gray-500 text-sm">Группа отлично справляется со всеми пройденными темами!</p>
            )}
          </div>
        </div>
      )}

      {/* WOW Gradebook Table */}
      {grades.length === 0 ? (
        <div className="flex flex-col items-center py-20 bg-dark-200/30 rounded-3xl border border-white/5">
          <AcademicCapIcon className="w-16 h-16 text-gray-600 mb-4" />
          <p className="text-xl font-bold text-white mb-2">Оценок пока нет</p>
          <p className="text-gray-500">По выбранному фильтру не найдено ни одной оценки.</p>
        </div>
      ) : (
        <div className="bg-dark-200/60 backdrop-blur-xl rounded-3xl border border-white/5 overflow-hidden shadow-2xl">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[1400px] border-collapse text-sm">
              <thead>
                <tr className="bg-black/40 border-b border-white/10 text-xs font-black text-gray-500 uppercase tracking-widest text-center">
                  <th className="py-5 px-6 text-left sticky left-0 bg-dark-200 z-20 shadow-[4px_0_15px_rgba(0,0,0,0.2)] w-[250px]">
                    Студент
                  </th>
                  {WEEKS.map(w => (
                    <th key={w} className="py-5 px-1 min-w-[50px] w-[50px]">
                      <span className={w === 7 ? "text-amber-500" : w === 15 ? "text-purple-500" : ""}>{w}</span>
                    </th>
                  ))}
                  <th className="py-5 px-3 min-w-[80px] text-amber-500"><div className="flex items-center justify-center gap-1"><StarIcon className="w-4 h-4"/> РК 1</div></th>
                  <th className="py-5 px-3 min-w-[80px] text-purple-500"><div className="flex items-center justify-center gap-1"><TrophyIcon className="w-4 h-4"/> РК 2</div></th>
                  <th className="py-5 px-3 min-w-[80px] text-blue-500">Экзамен</th>
                  <th className="py-5 px-6 sticky right-0 bg-dark-200 z-20 shadow-[-4px_0_15px_rgba(0,0,0,0.2)] w-[120px] text-right">
                    Итог
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {studentsMatrix.map(({ student, weeks, rk1, rk2, exam, overallPct }) => (
                  <tr key={student.id} className="hover:bg-white/[0.02] transition-colors group">
                    {/* Student Name */}
                    <td className="py-4 px-6 sticky left-0 bg-dark-200 group-hover:bg-dark-300 z-20 shadow-[4px_0_15px_rgba(0,0,0,0.2)] transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {student.name.split(' ').slice(0, 2).map(n => n[0]).join('')}
                        </div>
                        <Link to={`/teacher/students/${student.id}`} className="font-bold text-white hover:text-primary-400 transition-colors truncate max-w-[160px]">
                          {student.name}
                        </Link>
                      </div>
                    </td>

                    {/* Weeks 1-15 */}
                    {weeks.map(({ week, grades }) => {
                      if (!grades.length) return <td key={week} className="py-4 px-1 text-center text-gray-700 font-mono">—</td>
                      
                      // Calculate avg for the week
                      const avgPct = grades.reduce((a, g) => a + (g.score / g.max_score) * 100, 0) / grades.length
                      return (
                        <td key={week} className="py-4 px-1 text-center">
                          <div className={`mx-auto w-10 py-1.5 rounded-lg border ${gradeBgColor(avgPct, 100)} flex flex-col items-center justify-center cursor-help`}
                               title={grades.map(g => `${g.score}/${g.max_score} (${g.topic_name || 'без темы'})`).join('\n')}>
                            <span className={`text-xs font-bold ${gradeColor(avgPct, 100)}`}>{avgPct.toFixed(0)}</span>
                          </div>
                        </td>
                      )
                    })}

                    {/* RK1 */}
                    <td className="py-4 px-3 text-center">
                      {rk1 ? (
                        <div className="mx-auto w-14 py-2 rounded-xl border bg-amber-500/10 border-amber-500/30">
                          <span className="text-sm font-black text-amber-500">{(rk1.score/rk1.max_score*100).toFixed(0)}</span>
                        </div>
                      ) : <span className="text-gray-700 font-mono">—</span>}
                    </td>

                    {/* RK2 */}
                    <td className="py-4 px-3 text-center">
                      {rk2 ? (
                        <div className="mx-auto w-14 py-2 rounded-xl border bg-purple-500/10 border-purple-500/30">
                          <span className="text-sm font-black text-purple-500">{(rk2.score/rk2.max_score*100).toFixed(0)}</span>
                        </div>
                      ) : <span className="text-gray-700 font-mono">—</span>}
                    </td>

                    {/* Exam */}
                    <td className="py-4 px-3 text-center">
                      {exam ? (
                        <div className="mx-auto w-14 py-2 rounded-xl border bg-blue-500/10 border-blue-500/30">
                          <span className="text-sm font-black text-blue-500">{(exam.score/exam.max_score*100).toFixed(0)}</span>
                        </div>
                      ) : <span className="text-gray-700 font-mono">—</span>}
                    </td>

                    {/* Overall */}
                    <td className="py-4 px-6 text-right sticky right-0 bg-dark-200 group-hover:bg-dark-300 z-20 shadow-[-4px_0_15px_rgba(0,0,0,0.2)] transition-colors">
                      {overallPct !== null ? (
                        <span className={`text-xl font-black ${gradeColor(overallPct, 100)}`}>
                          {overallPct.toFixed(1)}
                        </span>
                      ) : <span className="text-gray-700 font-mono">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Global CSS for scrollbar if not defined elsewhere */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { height: 8px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(0,0,0,0.2); border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }
      `}</style>
    </motion.div>
  )
}
