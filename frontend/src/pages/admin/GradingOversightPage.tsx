import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import api from '@/services/api'
import {
  AcademicCapIcon,
  MagnifyingGlassIcon,
  
  ArrowPathIcon,
  ExclamationTriangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  BuildingLibraryIcon,
  TrophyIcon,
  ExclamationCircleIcon,
} from '@heroicons/react/24/outline'

/* ─── types ─── */
interface GradeItem {
  id: number
  student_name: string
  subject_name: string
  teacher_name: string
  grade_type: string | null
  score: number | null
  max_score: number | null
  comment: string | null
  graded_at: string | null
}

interface GroupOption { id: number; name: string }
interface SubjectOption { id: number; name: string }
interface TeacherOption { id: number; name: string }
interface FacultyOption { id: number; name: string }

interface FacultyStats {
  id: number; name: string; students: number; avg: number; below_50: number; above_80: number
}
interface GradeStats {
  total_grades: number; overall_avg: number
  by_faculty: FacultyStats[]
  by_group: { id: number; name: string; student_count: number; grade_count: number; avg: number; below_50: number }[]
}

const GRADE_TYPE_LABELS: Record<string, string> = {
  homework: 'ДЗ', classwork: 'Работа', exam: 'Экзамен', midterm: 'Рубеж',
  final: 'Итог', quiz: 'Тест', project: 'Проект', attendance: 'Посещ.', test: 'Тест',
}

function fmtDate(iso: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('ru', { day: 'numeric', month: 'short', year: 'numeric' })
}

function scoreColor(score: number | null, max: number | null): string {
  if (score === null || max === null || max === 0) return 'text-gray-500'
  const pct = (score / max) * 100
  if (pct >= 90) return 'text-green-500 font-bold'
  if (pct >= 70) return 'text-blue-400 font-bold'
  if (pct >= 50) return 'text-yellow-500 font-bold'
  return 'text-red-500 font-bold'
}

function isAnomaly(score: number | null, max: number | null): boolean {
  if (score === null || max === null) return false
  return score > max || score < 0
}

export default function GradingOversightPage() {
  const [items, setItems] = useState<GradeItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const limit = 50

  /* ─── Filter options (loaded once) ─── */
  const [groups, setGroups] = useState<GroupOption[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [teachers, setTeachers] = useState<TeacherOption[]>([])
  const [faculties, setFaculties] = useState<FacultyOption[]>([])
  const [gradeStats, setGradeStats] = useState<GradeStats | null>(null)

  /* ─── Active filters (server-side) ─── */
  const [filterGroupId, setFilterGroupId] = useState<number | ''>('')
  const [filterTeacherId, setFilterTeacherId] = useState<number | ''>('')
  const [filterSubjectId, setFilterSubjectId] = useState<number | ''>('')
  const [filterFacultyId, setFilterFacultyId] = useState<number | ''>('')
  const [filterType, setFilterType] = useState('')
  const [filterMinScore, setFilterMinScore] = useState('')
  const [filterMaxScore, setFilterMaxScore] = useState('')

  /* Load filter options */
  useEffect(() => {
    api.get<{ items: GroupOption[] }>('/groups/?size=100').then(d => setGroups(d.items || [])).catch(() => {})
    api.get<{ items: SubjectOption[] }>('/subjects/').then(d => setSubjects(d.items || [])).catch(() => {})
    api.get<{ items: Array<{ id: number; first_name: string; last_name: string }> }>('/admin/users?role=teacher&limit=100')
      .then(d => setTeachers((d.items || []).map(u => ({ id: u.id, name: `${u.last_name} ${u.first_name}` })))).catch(() => {})
    api.get<any[]>('/admin/faculties')
      .then(f => setFaculties((Array.isArray(f) ? f : []).map(fa => ({ id: fa.id, name: fa.name })))).catch(() => {})
    api.get<GradeStats>('/admin/grades/stats').then(setGradeStats).catch(() => {})
  }, [])

  const loadGrades = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('skip', String(page * limit))
      params.set('limit', String(limit))
      if (filterGroupId) params.set('group_id', String(filterGroupId))
      if (filterTeacherId) params.set('teacher_id', String(filterTeacherId))
      if (filterSubjectId) params.set('subject_id', String(filterSubjectId))
      if (filterFacultyId) params.set('faculty_id', String(filterFacultyId))
      if (filterMinScore) params.set('min_score', filterMinScore)
      if (filterMaxScore) params.set('max_score', filterMaxScore)
      const data = await api.get<{ items: GradeItem[]; total: number }>(`/admin/grades/oversight?${params}`)
      setItems(data.items || [])
      setTotal(data.total || 0)
    } catch {
      setItems([])
      setTotal(0)
      toast.error('Ошибка загрузки оценок')
    } finally {
      setLoading(false)
    }
  }, [page, filterGroupId, filterTeacherId, filterSubjectId, filterFacultyId, filterMinScore, filterMaxScore])

  useEffect(() => { loadGrades() }, [loadGrades])

  /* Client-side search + type filter on top of server-side filtered data */
  const filtered = items.filter(g => {
    const q = search.toLowerCase()
    const matchSearch = !q || g.student_name.toLowerCase().includes(q) || g.subject_name.toLowerCase().includes(q) || g.teacher_name.toLowerCase().includes(q)
    const matchType = !filterType || g.grade_type === filterType
    return matchSearch && matchType
  })

  const totalPages = Math.ceil(total / limit)
  const anomalies = items.filter(g => isAnomaly(g.score, g.max_score))

  const clearFilters = () => {
    setFilterGroupId(''); setFilterTeacherId(''); setFilterSubjectId(''); setFilterFacultyId(''); setFilterType('')
    setFilterMinScore(''); setFilterMaxScore(''); setSearch(''); setPage(0)
  }

  const hasFilters = filterGroupId || filterTeacherId || filterSubjectId || filterFacultyId || filterType || filterMinScore || filterMaxScore || search

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      
      {/* ─── Ultra-Compact Header & Stats ─── */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch">
        
        {/* Title Card */}
        <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl p-4 flex flex-col justify-center flex-1 lg:max-w-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-500/20 rounded-xl shrink-0">
              <AcademicCapIcon className="w-6 h-6 text-primary-400" />
            </div>
            <div>
              <h1 className="text-lg font-display font-bold text-gray-900 dark:text-white leading-tight">Журнал Оценок</h1>
              <p className="text-[11px] text-gray-500 font-medium">Мониторинг успеваемости</p>
            </div>
          </div>
        </div>

        {/* Dense Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 flex-1">
          {[
            { label: 'Всего оценок', value: total, color: 'text-primary-400' },
            { label: 'На странице', value: filtered.length, color: 'text-blue-400' },
            { label: 'Предметов', value: new Set(items.map(g => g.subject_name)).size, color: 'text-green-400' },
            { label: 'Аномалий', value: anomalies.length, color: anomalies.length > 0 ? 'text-red-500' : 'text-gray-500' },
          ].map((s, i) => (
            <div key={i} className={`bg-white/70 dark:bg-dark-200/40 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-xl p-3 flex flex-col justify-center ${s.label === 'Аномалий' && anomalies.length > 0 ? 'bg-red-500/10 border-red-500/30' : ''}`}>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold">{s.label}</p>
              <p className={`text-xl font-bold font-display ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      </div>

      {anomalies.length > 0 && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
          className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-2.5 flex items-center justify-between shadow-glass">
            <div className="flex items-center gap-2">
              <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />
              <p className="text-xs font-medium text-red-400">Обнаружено {anomalies.length} аномалий (оценки превышающие максимум или отрицательные).</p>
            </div>
        </motion.div>
      )}

      {/* ─── Faculty Grade Overview ─── */}
      {gradeStats && gradeStats.by_faculty.length > 0 && (
        <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <BuildingLibraryIcon className="w-5 h-5 text-primary-500" />
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Статистика по факультетам</h3>
            <span className="text-xs text-gray-500 ml-auto">Средний балл: <span className="font-bold text-primary-500">{gradeStats.overall_avg}</span></span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {gradeStats.by_faculty.map(f => (
              <button key={f.id} onClick={() => { setFilterFacultyId(f.id); setPage(0) }}
                className={`p-3 rounded-xl border text-left transition-all hover:shadow-md ${
                  filterFacultyId === f.id
                    ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-300 dark:border-primary-700'
                    : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-white/5 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{f.name}</span>
                  <span className={`text-lg font-bold ${f.avg >= 80 ? 'text-green-500' : f.avg >= 50 ? 'text-yellow-500' : 'text-red-500'}`}>
                    {f.avg}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1 text-[11px] text-gray-500">
                  <span>{f.students} студентов</span>
                  {f.above_80 > 0 && <span className="text-green-500 flex items-center gap-0.5"><TrophyIcon className="w-3 h-3" />{f.above_80}</span>}
                  {f.below_50 > 0 && <span className="text-red-500 flex items-center gap-0.5"><ExclamationCircleIcon className="w-3 h-3" />{f.below_50}</span>}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Seamless Glass Filters ─── */}
      <div className="bg-white/70 dark:bg-dark-200/40 backdrop-blur-xl border border-gray-200 dark:border-white/5 shadow-glass rounded-2xl p-2 flex flex-col md:flex-row gap-2">
        
        {/* Dropdowns */}
        <div className="flex flex-1 flex-col sm:flex-row gap-2">

          <div className="relative flex-1">
            <select value={filterFacultyId} onChange={e => { setFilterFacultyId(e.target.value ? Number(e.target.value) : ''); setPage(0) }}
              className="w-full appearance-none bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-white/10 pl-3 pr-8 py-2 rounded-xl text-xs text-gray-900 dark:text-gray-300 focus:ring-1 focus:ring-primary-500/50 outline-none cursor-pointer">
              <option value="" className="bg-dark-200">Факультет: Все</option>
              {faculties.map(f => <option key={f.id} value={f.id} className="bg-dark-200">{f.name}</option>)}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>
          
          <div className="relative flex-1">
            <select value={filterGroupId} onChange={e => { setFilterGroupId(e.target.value ? Number(e.target.value) : ''); setPage(0) }}
              className="w-full appearance-none bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-white/10 pl-3 pr-8 py-2 rounded-xl text-xs text-gray-900 dark:text-gray-300 focus:ring-1 focus:ring-primary-500/50 outline-none cursor-pointer">
              <option value="" className="bg-dark-200">Группа: Все</option>
              {groups.map(g => <option key={g.id} value={g.id} className="bg-dark-200">{g.name}</option>)}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>

          <div className="relative flex-1">
            <select value={filterTeacherId} onChange={e => { setFilterTeacherId(e.target.value ? Number(e.target.value) : ''); setPage(0) }}
              className="w-full appearance-none bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-white/10 pl-3 pr-8 py-2 rounded-xl text-xs text-gray-900 dark:text-gray-300 focus:ring-1 focus:ring-primary-500/50 outline-none cursor-pointer">
              <option value="" className="bg-dark-200">Преподаватель: Все</option>
              {teachers.map(t => <option key={t.id} value={t.id} className="bg-dark-200">{t.name}</option>)}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>

          <div className="relative flex-1">
            <select value={filterSubjectId} onChange={e => { setFilterSubjectId(e.target.value ? Number(e.target.value) : ''); setPage(0) }}
              className="w-full appearance-none bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-white/10 pl-3 pr-8 py-2 rounded-xl text-xs text-gray-900 dark:text-gray-300 focus:ring-1 focus:ring-primary-500/50 outline-none cursor-pointer">
              <option value="" className="bg-dark-200">Предмет: Все</option>
              {subjects.map(s => <option key={s.id} value={s.id} className="bg-dark-200">{s.name}</option>)}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>

          <div className="relative flex-1 sm:max-w-[140px]">
            <select value={filterType} onChange={e => { setFilterType(e.target.value); setPage(0) }}
              className="w-full appearance-none bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-white/10 pl-3 pr-8 py-2 rounded-xl text-xs text-gray-900 dark:text-gray-300 focus:ring-1 focus:ring-primary-500/50 outline-none cursor-pointer">
              <option value="" className="bg-dark-200">Тип: Все</option>
              {Object.entries(GRADE_TYPE_LABELS).map(([k, v]) => <option key={k} value={k} className="bg-dark-200">{v}</option>)}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          </div>

          {/* Score range */}
          <div className="flex gap-1 flex-1 sm:max-w-[160px]">
            <input type="number" value={filterMinScore} onChange={e => { setFilterMinScore(e.target.value); setPage(0) }}
              placeholder="Мин"
              className="w-1/2 bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-white/10 px-2 py-2 rounded-xl text-xs text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            <input type="number" value={filterMaxScore} onChange={e => { setFilterMaxScore(e.target.value); setPage(0) }}
              placeholder="Макс"
              className="w-1/2 bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-white/10 px-2 py-2 rounded-xl text-xs text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
          </div>
        </div>

        {/* Actions / Search */}
        <div className="flex gap-2 w-full md:w-[30%] shrink-0">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Поиск..."
              className="w-full pl-8 pr-3 py-2 bg-white/50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
          </div>
          
          <button onClick={loadGrades} disabled={loading}
            className="px-3 py-2 bg-primary-500/20 text-primary-400 border border-primary-500/30 rounded-xl hover:bg-primary-500 hover:text-white transition-colors flex shrink-0 items-center justify-center">
            <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {hasFilters && (
            <button onClick={clearFilters}
              className="px-3 py-2 bg-red-500/10 text-red-500 border border-red-500/20 rounded-xl text-xs font-bold hover:bg-red-500 hover:text-white transition-colors shrink-0">
              Сброс
            </button>
          )}
        </div>
      </div>

      {/* ─── Dense Table ─── */}
      <div className="bg-white/70 dark:bg-dark-200/20 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-glass">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <AcademicCapIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Нет оценок по выбранным фильтрам</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left whitespace-nowrap">
              <thead>
                <tr className="bg-white/50 dark:bg-dark-300/30 border-b border-gray-200 dark:border-white/10 text-[10px] text-gray-500 uppercase tracking-wider">
                  <th className="px-4 py-2.5 font-semibold">Студент</th>
                  <th className="px-4 py-2.5 font-semibold">Предмет</th>
                  <th className="px-4 py-2.5 font-semibold">Преподаватель</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Тип</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Оценка</th>
                  <th className="px-4 py-2.5 font-semibold">Дата</th>
                  <th className="px-4 py-2.5 font-semibold">Комментарий</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {filtered.map(g => {
                  const anomaly = isAnomaly(g.score, g.max_score)
                  return (
                    <tr key={g.id} className={`hover:bg-white/50 dark:hover:bg-white/[0.03] transition-colors ${anomaly ? 'bg-red-500/5' : ''}`}>
                      <td className="px-4 py-2 text-[13px] font-medium text-gray-900 dark:text-gray-200">{g.student_name}</td>
                      <td className="px-4 py-2 text-xs text-gray-500 dark:text-gray-400">{g.subject_name}</td>
                      <td className="px-4 py-2 text-xs text-gray-500 dark:text-gray-400">{g.teacher_name}</td>
                      <td className="px-4 py-2 text-center">
                        {g.grade_type ? (
                          <span className="inline-block px-1.5 py-0.5 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-400 rounded text-[9px] uppercase font-bold tracking-wider">
                            {GRADE_TYPE_LABELS[g.grade_type] || g.grade_type}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-2 text-center text-[13px]">
                        <span className={`${scoreColor(g.score, g.max_score)}`}>
                          {g.score !== null ? Math.round(g.score) : '—'}
                        </span>
                        {g.max_score !== null && (
                          <span className="text-gray-500 text-[10px]">/{g.max_score}</span>
                        )}
                        {anomaly && (
                          <ExclamationTriangleIcon className="w-3.5 h-3.5 text-red-500 inline ml-1 drop-shadow-[0_0_5px_rgba(239,68,68,0.5)]" />
                        )}
                      </td>
                      <td className="px-4 py-2 text-[11px] text-gray-500">{fmtDate(g.graded_at)}</td>
                      <td className="px-4 py-2 text-[11px] text-gray-500 max-w-[150px] truncate" title={g.comment || ''}>{g.comment || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination Micro */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-[11px] text-gray-500 tracking-wide">
            СТРАНИЦА {page + 1} ИЗ {totalPages} <span className="mx-2 opacity-50">•</span> ВСЕГО {total} ЗАПИСЕЙ
          </p>
          <div className="flex gap-1">
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
              className="p-1.5 rounded-md bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 hover:bg-gray-200 dark:hover:bg-white/10 disabled:opacity-30 transition-colors">
              <ChevronLeftIcon className="w-3.5 h-3.5 text-gray-400" />
            </button>
            <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}
              className="p-1.5 rounded-md bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 hover:bg-gray-200 dark:hover:bg-white/10 disabled:opacity-30 transition-colors">
              <ChevronRightIcon className="w-3.5 h-3.5 text-gray-400" />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}
