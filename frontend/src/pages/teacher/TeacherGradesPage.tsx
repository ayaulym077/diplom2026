import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import api from '@/services/api'
import {
  AcademicCapIcon,
  ArrowPathIcon,
  BookOpenIcon,
  CheckCircleIcon,
  CloudArrowUpIcon,
  StarIcon,
  TrophyIcon,
} from '@heroicons/react/24/outline'

interface Group {
  id: number
  name: string
  subject_ids?: number[]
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

interface TeacherScheduleItem {
  group_id: number
  subject?: {
    id: number
    name: string
    code?: string
  } | null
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
  graded_at?: string
}

const WEEKS = Array.from({ length: 15 }, (_, i) => i + 1)
const ACADEMIC_YEAR = '2025-2026'
const SEMESTER = 'fall'

function keyOf(studentId: number, week: number) {
  return `${studentId}:${week}`
}

function gradePercent(grade: GradeRecord) {
  return grade.max_score > 0 ? (grade.score / grade.max_score) * 100 : 0
}

function gradeColor(score: number, max = 100) {
  const pct = (score / max) * 100
  if (pct >= 90) return 'text-green-500'
  if (pct >= 75) return 'text-blue-500'
  if (pct >= 60) return 'text-yellow-500'
  return 'text-red-500'
}

function gradeBgColor(score: number, max = 100) {
  const pct = (score / max) * 100
  if (pct >= 90) return 'bg-green-500/10 border-green-500/30 focus:ring-green-500/40'
  if (pct >= 75) return 'bg-blue-500/10 border-blue-500/30 focus:ring-blue-500/40'
  if (pct >= 60) return 'bg-yellow-500/10 border-yellow-500/30 focus:ring-yellow-500/40'
  return 'bg-red-500/10 border-red-500/30 focus:ring-red-500/40'
}

function cleanScoreInput(raw: string) {
  const value = raw.replace(',', '.').trim()
  if (value === '') return ''
  if (!/^\d{1,3}(\.\d{0,1})?$/.test(value)) return null
  const score = Number(value)
  if (Number.isNaN(score) || score < 0 || score > 100) return null
  return value
}

export default function TeacherGradesPage() {
  const [groups, setGroups] = useState<Group[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [scheduleItems, setScheduleItems] = useState<TeacherScheduleItem[]>([])
  const [topics, setTopics] = useState<Topic[]>([])
  const [selectedGroup, setSelectedGroup] = useState<number | null>(null)
  const [selectedSubject, setSelectedSubject] = useState<number | null>(null)
  const [grades, setGrades] = useState<GradeRecord[]>([])
  const [draftScores, setDraftScores] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      api.get<Group[]>('/teacher/my-groups'),
      api.get<Subject[]>('/teacher/my-subjects'),
      api.get<TeacherScheduleItem[]>('/teacher/schedule'),
    ]).then(([groupData, subjectData, scheduleData]) => {
      const nextGroups = Array.isArray(groupData) ? groupData : []
      const nextSubjects = Array.isArray(subjectData) ? subjectData : []
      const nextSchedule = Array.isArray(scheduleData) ? scheduleData : []
      setGroups(nextGroups)
      setSubjects(nextSubjects)
      setScheduleItems(nextSchedule)
      const firstGroup = nextGroups[0]
      if (firstGroup) {
        setSelectedGroup(firstGroup.id)
        const groupSubjectIds = Array.isArray(firstGroup.subject_ids) && firstGroup.subject_ids.length
          ? firstGroup.subject_ids
          : nextSchedule
              .filter(item => item.group_id === firstGroup.id && item.subject?.id)
              .map(item => item.subject!.id)
        const firstSubject = nextSubjects.find(subject => groupSubjectIds.includes(subject.id)) ?? nextSubjects[0]
        if (firstSubject) setSelectedSubject(firstSubject.id)
      } else if (nextSubjects.length) {
        setSelectedSubject(nextSubjects[0].id)
      }
    }).catch(() => {
      setGroups([])
      setSubjects([])
      setScheduleItems([])
    }).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!selectedSubject) {
      setTopics([])
      return
    }
    api.get<Topic[]>(`/topics/?subject_id=${selectedSubject}`)
      .then(data => setTopics(Array.isArray(data) ? data : []))
      .catch(() => setTopics([]))
  }, [selectedSubject])

  const loadGrades = useCallback(async () => {
    if (!selectedGroup) return
    const params = selectedSubject ? `?subject_id=${selectedSubject}` : ''
    try {
      const data = await api.get<GradeRecord[]>(`/teacher/groups/${selectedGroup}/grades${params}`)
      setGrades(Array.isArray(data) ? data : [])
    } catch {
      setGrades([])
    }
  }, [selectedGroup, selectedSubject])

  useEffect(() => {
    loadGrades()
  }, [loadGrades])

  useEffect(() => {
    setDraftScores({})
    setSaveStatus(null)
  }, [selectedGroup, selectedSubject])

  const currentGroup = groups.find(group => group.id === selectedGroup)
  const availableSubjects = useMemo(() => {
    if (!currentGroup) return subjects
    const groupSubjectIds = Array.isArray(currentGroup.subject_ids) && currentGroup.subject_ids.length
      ? currentGroup.subject_ids
      : scheduleItems
          .filter(item => item.group_id === currentGroup.id && item.subject?.id)
          .map(item => item.subject!.id)
    if (!groupSubjectIds.length) return subjects
    return subjects.filter(subject => groupSubjectIds.includes(subject.id))
  }, [currentGroup, scheduleItems, subjects])
  const currentSubject = availableSubjects.find(subject => subject.id === selectedSubject)

  useEffect(() => {
    if (!availableSubjects.length) {
      setSelectedSubject(null)
      return
    }
    if (!selectedSubject || !availableSubjects.some(subject => subject.id === selectedSubject)) {
      setSelectedSubject(availableSubjects[0].id)
    }
  }, [availableSubjects, selectedSubject])

  const topicByWeek = useMemo(() => {
    const map = new Map<number, Topic>()
    topics.forEach(topic => map.set(topic.order_num, topic))
    return map
  }, [topics])

  const weeklyGradeMap = useMemo(() => {
    const map = new Map<string, GradeRecord>()
    grades.forEach(grade => {
      if (grade.grade_type !== 'weekly' || !grade.week_number) return
      const key = keyOf(grade.student_id, grade.week_number)
      const existing = map.get(key)
      if (!existing || grade.id > existing.id) map.set(key, grade)
    })
    return map
  }, [grades])

  const studentsMatrix = useMemo(() => {
    return currentGroup?.students.map(student => {
      const studentGrades = grades.filter(grade => grade.student_id === student.id)
      const rk1 = studentGrades.find(grade => grade.grade_type === 'midterm1') ?? null
      const rk2 = studentGrades.find(grade => grade.grade_type === 'midterm2') ?? null
      const exam = studentGrades.find(grade => grade.grade_type === 'exam') ?? null
      const overallPct = studentGrades.length
        ? studentGrades.reduce((sum, grade) => sum + gradePercent(grade), 0) / studentGrades.length
        : null

      return { student, rk1, rk2, exam, overallPct }
    }) ?? []
  }, [currentGroup?.students, grades, weeklyGradeMap])

  const topicMastery = useMemo(() => {
    return topics.map(topic => {
      const topicGrades = grades.filter(grade => grade.topic_id === topic.id)
      const avg = topicGrades.length
        ? topicGrades.reduce((sum, grade) => sum + gradePercent(grade), 0) / topicGrades.length
        : null
      const struggling = topicGrades.filter(grade => gradePercent(grade) < 60).length
      return { topic, avg, count: topicGrades.length, struggling }
    }).filter(item => item.count > 0)
  }, [grades, topics])

  const changedCount = Object.keys(draftScores).length

  const setDraftScore = (studentId: number, week: number, raw: string) => {
    const next = cleanScoreInput(raw)
    if (next === null) return
    const key = keyOf(studentId, week)
    setDraftScores(prev => {
      const currentGrade = weeklyGradeMap.get(key)
      const currentValue = currentGrade ? String(Math.round(gradePercent(currentGrade))) : ''
      const copy = { ...prev }
      if (next === currentValue) delete copy[key]
      else copy[key] = next
      return copy
    })
  }

  const cellValue = (studentId: number, week: number) => {
    const key = keyOf(studentId, week)
    if (Object.prototype.hasOwnProperty.call(draftScores, key)) return draftScores[key]
    const grade = weeklyGradeMap.get(key)
    return grade ? String(Math.round(gradePercent(grade))) : ''
  }

  const handleSave = async () => {
    if (!selectedGroup || !selectedSubject || !changedCount) return

    const grouped = new Map<number, { student_id: number; score: number }[]>()
    for (const [key, value] of Object.entries(draftScores)) {
      if (!value) continue
      const [studentId, week] = key.split(':').map(Number)
      const score = Number(value)
      if (!studentId || !week || Number.isNaN(score) || score < 0 || score > 100) continue
      const list = grouped.get(week) ?? []
      list.push({ student_id: studentId, score })
      grouped.set(week, list)
    }

    const validCount = Array.from(grouped.values()).reduce((sum, list) => sum + list.length, 0)
    if (!validCount) {
      setSaveStatus('Нет корректных оценок для сохранения')
      return
    }

    setSaving(true)
    setSaveStatus(null)
    try {
      try {
        await Promise.all(Array.from(grouped.entries()).map(([week, gradeItems]) =>
          api.post('/grades/weekly-bulk', {
            group_id: selectedGroup,
            subject_id: selectedSubject,
            week_number: week,
            grades: gradeItems,
            academic_year: ACADEMIC_YEAR,
            semester: SEMESTER,
          })
        ))
      } catch (bulkError) {
        const message = bulkError instanceof Error ? bulkError.message : ''
        if (!/not\s*found/i.test(message)) throw bulkError

        await Promise.all(Array.from(grouped.entries()).flatMap(([week, gradeItems]) =>
          gradeItems.map(item => api.post('/teacher/grades', {
            student_id: item.student_id,
            subject_id: selectedSubject,
            grade_type: 'weekly',
            score: item.score,
            max_score: 100,
            week_number: week,
            academic_year: ACADEMIC_YEAR,
            semester: SEMESTER,
          }))
        ))
      }
      await loadGrades()
      setDraftScores({})
      setSaveStatus(`Сохранено: ${validCount}`)
      window.setTimeout(() => setSaveStatus(null), 2500)
    } catch (error) {
      setSaveStatus(error instanceof Error ? error.message : 'Не удалось сохранить оценки')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 pb-12">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-dark-200 to-dark-300 border border-white/5 shadow-2xl p-6 md:p-8">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-20 -left-20 h-56 w-56 rounded-full bg-primary-500/10 blur-3xl" />
          <div className="absolute -bottom-24 right-4 h-64 w-64 rounded-full bg-secondary-500/10 blur-3xl" />
        </div>
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">Журнал оценок</h1>
            <p className="mt-2 text-gray-400 font-medium">{currentGroup?.name ?? 'Группа'} · 15 учебных недель · оценки 0-100</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {saveStatus && (
              <span className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm font-bold text-gray-200">
                {saveStatus}
              </span>
            )}
            <button
              onClick={loadGrades}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm font-bold text-gray-300 transition hover:border-white/20 hover:text-white"
            >
              <ArrowPathIcon className="h-5 w-5" />
              Обновить
            </button>
            <button
              onClick={handleSave}
              disabled={!changedCount || saving}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-black text-white shadow-[0_0_22px_rgba(14,165,233,0.35)] transition hover:bg-primary-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {saving ? (
                <span className="h-5 w-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
              ) : (
                <CloudArrowUpIcon className="h-5 w-5" />
              )}
              Сохранить{changedCount ? ` (${changedCount})` : ''}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/5 bg-dark-200/50 p-4 backdrop-blur-xl">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            <span className="shrink-0 text-xs font-black uppercase tracking-widest text-gray-500">Группа</span>
            {groups.map(group => (
              <button
                key={group.id}
                onClick={() => setSelectedGroup(group.id)}
                className={`shrink-0 rounded-xl px-4 py-2 text-sm font-black transition ${
                  selectedGroup === group.id
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/30'
                    : 'bg-black/30 text-gray-400 hover:text-white'
                }`}
              >
                {group.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            <span className="shrink-0 text-xs font-black uppercase tracking-widest text-gray-500">Предмет</span>
            {availableSubjects.map(subject => (
              <button
                key={subject.id}
                onClick={() => setSelectedSubject(subject.id)}
                className={`shrink-0 rounded-xl px-4 py-2 text-sm font-black transition ${
                  selectedSubject === subject.id
                    ? 'bg-secondary-600 text-white shadow-lg shadow-secondary-900/30'
                    : 'bg-black/30 text-gray-400 hover:text-white'
                }`}
              >
                {subject.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {selectedSubject && topicMastery.some(item => (item.avg ?? 100) < 75) && (
        <div className="rounded-2xl border border-red-500/15 bg-red-500/5 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-red-300">
            <BookOpenIcon className="h-5 w-5" /> Темы с низким средним баллом
          </h3>
          <div className="flex flex-wrap gap-2">
            {topicMastery
              .filter(item => (item.avg ?? 100) < 75)
              .sort((a, b) => (a.avg ?? 100) - (b.avg ?? 100))
              .slice(0, 8)
              .map(({ topic, avg, struggling }) => (
                <span key={topic.id} className="inline-flex max-w-full items-center gap-2 rounded-xl border border-red-500/20 bg-black/25 px-3 py-2 text-xs font-bold text-red-200">
                  <span className="truncate">{topic.order_num}. {topic.title || topic.name}</span>
                  <span className="shrink-0 text-red-400">{avg?.toFixed(0)}%</span>
                  {struggling > 0 && <span className="shrink-0 text-red-300/70">{struggling} студ.</span>}
                </span>
              ))}
          </div>
        </div>
      )}

      {!currentGroup || !currentSubject ? (
        <div className="flex flex-col items-center py-20 rounded-3xl border border-white/5 bg-dark-200/30">
          <AcademicCapIcon className="w-16 h-16 text-gray-600 mb-4" />
          <p className="text-xl font-bold text-white">Нет доступной группы или предмета</p>
        </div>
      ) : (
        <div className="rounded-3xl border border-white/5 bg-dark-200/70 shadow-2xl backdrop-blur-xl overflow-hidden">
          <div className="border-b border-white/5 px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-gray-500">Текущий журнал</p>
              <h2 className="text-lg font-black text-white">{currentSubject.name}</h2>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-gray-400">
              <CheckCircleIcon className="h-4 w-4 text-emerald-400" />
              {currentGroup.students.length} студентов
            </div>
          </div>

          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full min-w-[1320px] border-collapse text-sm">
              <thead>
                <tr className="bg-black/35 text-center text-xs font-black uppercase tracking-widest text-gray-500">
                  <th className="sticky left-0 z-20 w-[260px] bg-dark-200 px-5 py-4 text-left shadow-[4px_0_16px_rgba(0,0,0,0.25)]">
                    Студент
                  </th>
                  {WEEKS.map(week => {
                    const topic = topicByWeek.get(week)
                    return (
                      <th key={week} title={topic ? `${week}. ${topic.title || topic.name}` : `Неделя ${week}`} className="w-[58px] px-1 py-4">
                        <span className={week === 7 ? 'text-amber-400' : week === 15 ? 'text-purple-400' : ''}>{week}</span>
                      </th>
                    )
                  })}
                  <th className="w-[82px] px-2 py-4 text-amber-400">
                    <span className="inline-flex items-center justify-center gap-1"><StarIcon className="h-4 w-4" /> РК 1</span>
                  </th>
                  <th className="w-[82px] px-2 py-4 text-purple-400">
                    <span className="inline-flex items-center justify-center gap-1"><TrophyIcon className="h-4 w-4" /> РК 2</span>
                  </th>
                  <th className="w-[82px] px-2 py-4 text-blue-400">Экз.</th>
                  <th className="sticky right-0 z-20 w-[110px] bg-dark-200 px-5 py-4 text-right shadow-[-4px_0_16px_rgba(0,0,0,0.25)]">
                    Итог
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {studentsMatrix.map(({ student, rk1, rk2, exam, overallPct }) => (
                  <tr key={student.id} className="group transition hover:bg-white/[0.025]">
                    <td className="sticky left-0 z-20 bg-dark-200 px-5 py-3 shadow-[4px_0_16px_rgba(0,0,0,0.25)] transition group-hover:bg-dark-300">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-primary-400 to-secondary-500 flex items-center justify-center text-xs font-black text-white">
                          {student.name.split(' ').slice(0, 2).map(part => part[0]).join('')}
                        </div>
                        <div className="min-w-0">
                          <Link to={`/teacher/students/${student.id}`} className="block truncate font-black text-white transition hover:text-primary-300">
                            {student.name}
                          </Link>
                          <p className="truncate text-xs font-semibold text-gray-500">{student.student_id}</p>
                        </div>
                      </div>
                    </td>

                    {WEEKS.map((week, index) => {
                      const value = cellValue(student.id, week)
                      const numericValue = value === '' ? null : Number(value)
                      const key = keyOf(student.id, week)
                      const changed = Object.prototype.hasOwnProperty.call(draftScores, key)
                      const topic = topicByWeek.get(week)
                      return (
                        <td key={week} className="px-1 py-3 text-center">
                          <input
                            aria-label={`${student.name}, неделя ${week}`}
                            title={topic ? `${week}. ${topic.title || topic.name}` : `Неделя ${week}`}
                            inputMode="decimal"
                            value={value}
                            onChange={event => setDraftScore(student.id, week, event.target.value)}
                            onFocus={event => event.currentTarget.select()}
                            placeholder="—"
                            className={`h-9 w-12 rounded-lg border px-1 text-center text-xs font-black outline-none transition focus:ring-2 ${
                              numericValue == null
                                ? 'border-white/10 bg-black/25 text-gray-500 focus:ring-primary-500/30'
                                : `${gradeBgColor(numericValue)} ${gradeColor(numericValue)}`
                            } ${changed ? 'ring-2 ring-primary-400/50 border-primary-400/60' : ''} ${index === 6 ? 'shadow-[inset_0_0_0_1px_rgba(245,158,11,0.18)]' : ''}`}
                          />
                        </td>
                      )
                    })}

                    <td className="px-2 py-3 text-center">
                      {rk1 ? (
                        <span className="inline-flex h-9 min-w-12 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 px-2 text-xs font-black text-amber-400">
                          {gradePercent(rk1).toFixed(0)}
                        </span>
                      ) : <span className="text-gray-700">—</span>}
                    </td>
                    <td className="px-2 py-3 text-center">
                      {rk2 ? (
                        <span className="inline-flex h-9 min-w-12 items-center justify-center rounded-lg border border-purple-500/25 bg-purple-500/10 px-2 text-xs font-black text-purple-400">
                          {gradePercent(rk2).toFixed(0)}
                        </span>
                      ) : <span className="text-gray-700">—</span>}
                    </td>
                    <td className="px-2 py-3 text-center">
                      {exam ? (
                        <span className="inline-flex h-9 min-w-12 items-center justify-center rounded-lg border border-blue-500/25 bg-blue-500/10 px-2 text-xs font-black text-blue-400">
                          {gradePercent(exam).toFixed(0)}
                        </span>
                      ) : <span className="text-gray-700">—</span>}
                    </td>
                    <td className="sticky right-0 z-20 bg-dark-200 px-5 py-3 text-right shadow-[-4px_0_16px_rgba(0,0,0,0.25)] transition group-hover:bg-dark-300">
                      {overallPct !== null ? (
                        <span className={`text-xl font-black ${gradeColor(overallPct)}`}>
                          {overallPct.toFixed(1)}
                        </span>
                      ) : <span className="text-gray-700">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { height: 8px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: rgba(0,0,0,0.2); border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.22); }
      `}</style>
    </motion.div>
  )
}
