import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card } from '@/components/ui'
import { toast } from 'react-hot-toast'
import {
  BuildingLibraryIcon,
  UserGroupIcon,
  AcademicCapIcon,
  PlusIcon,
  TrashIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  ArrowLeftIcon,
  XMarkIcon,
  UsersIcon,
} from '@heroicons/react/24/outline'
import api from '@/services/api'

/* ── types ─────────────────────────────────── */
interface Faculty { id: number; name: string; name_kz?: string; code: string; is_active: boolean }
interface Department { id: number; faculty_id: number; name: string; code: string; is_active: boolean }
interface Specialization { id: number; faculty_id: number; name: string; code: string; category: string; is_active: boolean }
interface GroupData {
  id: number; name: string; course_year: string; enrollment_year: number
  max_students: number; specialization_id: number; students_count?: number
}
interface StudentCard { id: number; user_id: number; student_id: string; name: string; gpa: number; current_course: string }

type View = 'faculties' | 'faculty-detail' | 'group-students'

const courseLabels: Record<string, string> = {
  FIRST: '1 курс', SECOND: '2 курс', THIRD: '3 курс', FOURTH: '4 курс',
  first: '1 курс', second: '2 курс', third: '3 курс', fourth: '4 курс',
}

/* ── reusable inline add-form ───────────────── */
function AddForm({ title, fields, onSubmit, onClose }: {
  title: string
  fields: { key: string; placeholder: string; small?: boolean }[]
  onSubmit: (v: Record<string, string>) => Promise<void>
  onClose: () => void
}) {
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(fields.map(f => [f.key, ''])))
  const [saving, setSaving] = useState(false)
  const handleSubmit = async () => {
    const missing = fields.filter(f => !values[f.key]?.trim())
    if (missing.length) { toast.error(`Заполните: ${missing.map(f => f.placeholder).join(', ')}`); return }
    setSaving(true)
    try { await onSubmit(values) } catch { toast.error('Ошибка при создании') } finally { setSaving(false) }
  }
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div className="p-4 rounded-xl bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 mt-2">
        <p className="text-sm font-semibold text-primary-700 dark:text-primary-300 mb-3">{title}</p>
        <div className="flex flex-wrap gap-2">
          {fields.map(f => (
            <input key={f.key} value={values[f.key]} onChange={e => setValues(v => ({ ...v, [f.key]: e.target.value }))}
              placeholder={f.placeholder}
              className={`px-3 py-2 rounded-xl bg-white dark:bg-dark-200 border border-black dark:border-gray-700 text-sm ${f.small ? 'w-28' : 'flex-1 min-w-[160px]'}`} />
          ))}
          <button onClick={handleSubmit} disabled={saving}
            className="px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 disabled:opacity-50">
            {saving ? '...' : 'Создать'}
          </button>
          <button onClick={onClose} className="p-2 rounded-xl bg-white dark:bg-gray-800 text-gray-500">
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  )
}

export default function AdminFacultiesPage() {
  const [view, setView] = useState<View>('faculties')
  const [loading, setLoading] = useState(true)
  const [faculties, setFaculties] = useState<Faculty[]>([])
  const [selectedFaculty, setSelectedFaculty] = useState<Faculty | null>(null)
  const [departments, setDepartments] = useState<Department[]>([])
  const [specializations, setSpecializations] = useState<Specialization[]>([])
  const [groups, setGroups] = useState<GroupData[]>([])
  const [students, setStudents] = useState<StudentCard[]>([])
  const [selectedGroup, setSelectedGroup] = useState<GroupData | null>(null)
  const [expandedSpecId, setExpandedSpecId] = useState<number | null>(null)
  const [showAddFaculty, setShowAddFaculty] = useState(false)
  const [showAddDept, setShowAddDept] = useState(false)
  const [showAddSpec, setShowAddSpec] = useState(false)
  const [addGroupForSpec, setAddGroupForSpec] = useState<number | null>(null)

  /* ── load faculties ─────────────────────── */
  const loadFaculties = useCallback(() => {
    setLoading(true)
    api.get<Faculty[]>('/faculties/')
      .then(d => setFaculties(Array.isArray(d) ? d : []))
      .catch(() => toast.error('Ошибка загрузки факультетов'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { loadFaculties() }, [loadFaculties])

  /* ── open faculty detail ─────────────────── */
  const openFaculty = async (f: Faculty) => {
    setSelectedFaculty(f); setView('faculty-detail'); setLoading(true)
    setExpandedSpecId(null); setShowAddDept(false); setShowAddSpec(false); setAddGroupForSpec(null)
    try {
      const [deps, specs] = await Promise.all([
        api.get<Department[]>(`/faculties/${f.id}/departments`),
        api.get<Specialization[]>(`/faculties/${f.id}/specializations`),
      ])
      setDepartments(Array.isArray(deps) ? deps : [])
      const specList = Array.isArray(specs) ? specs : []
      setSpecializations(specList)
      const allGroups: GroupData[] = []
      for (const sp of specList) {
        try {
          const gData = await api.get<{ items: GroupData[] }>(`/groups/?specialization_id=${sp.id}&size=100`)
          if (gData?.items) allGroups.push(...gData.items)
        } catch { /* skip */ }
      }
      setGroups(allGroups)
    } catch { toast.error('Ошибка загрузки данных факультета') }
    finally { setLoading(false) }
  }

  const reloadGroupsForSpec = async (specId: number) => {
    try {
      const gData = await api.get<{ items: GroupData[] }>(`/groups/?specialization_id=${specId}&size=100`)
      setGroups(prev => [...prev.filter(g => g.specialization_id !== specId), ...(gData?.items || [])])
    } catch { /* skip */ }
  }

  const reloadDetail = async () => {
    if (!selectedFaculty) return
    try {
      const [deps, specs] = await Promise.all([
        api.get<Department[]>(`/faculties/${selectedFaculty.id}/departments`),
        api.get<Specialization[]>(`/faculties/${selectedFaculty.id}/specializations`),
      ])
      setDepartments(Array.isArray(deps) ? deps : [])
      const specList = Array.isArray(specs) ? specs : []
      setSpecializations(specList)
      const allGroups: GroupData[] = []
      for (const sp of specList) {
        try {
          const gData = await api.get<{ items: GroupData[] }>(`/groups/?specialization_id=${sp.id}&size=100`)
          if (gData?.items) allGroups.push(...gData.items)
        } catch { /* skip */ }
      }
      setGroups(allGroups)
    } catch { /* silent */ }
  }

  /* ── open group students ─────────────────── */
  const openGroupStudents = async (g: GroupData) => {
    setSelectedGroup(g); setView('group-students'); setLoading(true)
    try {
      const data = await api.get<StudentCard[]>(`/groups/${g.id}/students`)
      setStudents(Array.isArray(data) ? data : [])
    } catch { setStudents([]) }
    finally { setLoading(false) }
  }

  /* ── CRUD helpers ────────────────────────── */
  const addFaculty = async (v: Record<string, string>) => {
    await api.post('/faculties/', { name: v.name, code: v.code.toUpperCase() })
    toast.success('Факультет создан'); setShowAddFaculty(false); loadFaculties()
  }
  const addDepartment = async (v: Record<string, string>) => {
    await api.post(`/faculties/${selectedFaculty!.id}/departments`, { name: v.name, code: v.code.toUpperCase(), faculty_id: selectedFaculty!.id })
    toast.success('Кафедра создана'); setShowAddDept(false); await reloadDetail()
  }
  const addSpec = async (v: Record<string, string>) => {
    await api.post(`/faculties/${selectedFaculty!.id}/specializations`, { name: v.name, code: v.code.toUpperCase(), category: v.category || 'IT', faculty_id: selectedFaculty!.id })
    toast.success('Специальность создана'); setShowAddSpec(false); await reloadDetail()
  }
  const addGroup = async (specId: number, v: Record<string, string>) => {
    const courseMap: Record<string, string> = { '1': 'FIRST', '2': 'SECOND', '3': 'THIRD', '4': 'FOURTH' }
    await api.post('/groups/', { name: v.name, specialization_id: specId, course_year: courseMap[v.course] || 'FIRST', enrollment_year: parseInt(v.year) || new Date().getFullYear(), max_students: 30 })
    toast.success('Группа создана'); setAddGroupForSpec(null); await reloadGroupsForSpec(specId)
  }
  const deleteFaculty = async (id: number) => {
    if (!confirm('Удалить факультет?')) return
    try { await api.delete(`/faculties/${id}`); toast.success('Удалено'); loadFaculties() }
    catch { toast.error('Ошибка удаления') }
  }
  const goBack = () => {
    if (view === 'group-students') { setView('faculty-detail'); setSelectedGroup(null) }
    else { setView('faculties'); setSelectedFaculty(null) }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header + Breadcrumb */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          {view !== 'faculties' && (
            <button onClick={goBack} className="p-2 rounded-xl bg-white dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700">
              <ArrowLeftIcon className="w-5 h-5 text-black dark:text-gray-400" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-1 text-xs text-black mb-0.5">
              <button onClick={() => { setView('faculties'); setSelectedFaculty(null) }} className="hover:text-primary-500">Факультеты</button>
              {selectedFaculty && <><ChevronRightIcon className="w-3 h-3" /><span className="text-black dark:text-gray-300">{selectedFaculty.name}</span></>}
              {selectedGroup && <><ChevronRightIcon className="w-3 h-3" /><span className="text-black dark:text-gray-300">{selectedGroup.name}</span></>}
            </div>
            <h1 className="text-2xl font-display font-bold text-black dark:text-white">
              {view === 'faculties' ? 'Структура университета' : view === 'faculty-detail' ? selectedFaculty?.name : `Группа ${selectedGroup?.name}`}
            </h1>
          </div>
        </div>
        {view === 'faculties' && (
          <button onClick={() => setShowAddFaculty(v => !v)}
            className="px-4 py-2 rounded-xl bg-primary-500 text-white hover:bg-primary-600 text-sm font-medium flex items-center gap-2">
            <PlusIcon className="w-4 h-4" /> Добавить факультет
          </button>
        )}
      </div>

      {/* ═══════════ FACULTIES LIST ═══════════ */}
      {view === 'faculties' && (
        <>
          <AnimatePresence>
            {showAddFaculty && (
              <AddForm title="Новый факультет"
                fields={[{ key: 'name', placeholder: 'Название факультета' }, { key: 'code', placeholder: 'Код (FIT)', small: true }]}
                onSubmit={addFaculty} onClose={() => setShowAddFaculty(false)} />
            )}
          </AnimatePresence>
          {loading && <div className="text-center py-12 text-gray-500">Загрузка...</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faculties.filter(f => f.is_active).map((f) => (
              <Card key={f.id} className="hover:shadow-glow transition-all cursor-pointer" onClick={() => openFaculty(f)}>
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center shrink-0">
                    <BuildingLibraryIcon className="w-7 h-7 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-medium text-primary-500 bg-primary-50 dark:bg-primary-900/20 px-2 py-0.5 rounded-full">{f.code}</span>
                    <h3 className="text-base font-semibold text-black dark:text-white mt-1">{f.name}</h3>
                    {f.name_kz && <p className="text-xs text-gray-500">{f.name_kz}</p>}
                  </div>
                  <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                    <button onClick={() => deleteFaculty(f.id)} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
                      <TrashIcon className="w-4 h-4" />
                    </button>
                    <ChevronRightIcon className="w-5 h-5 text-black self-center mr-1" />
                  </div>
                </div>
              </Card>
            ))}
            {!loading && faculties.filter(f => f.is_active).length === 0 && (
              <Card><p className="text-center text-black py-8">Нет факультетов. Добавьте первый.</p></Card>
            )}
          </div>
        </>
      )}

      {/* ═══════════ FACULTY DETAIL ═══════════ */}
      {view === 'faculty-detail' && selectedFaculty && (
        <div className="space-y-4">
          {/* DEPARTMENTS */}
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-black dark:text-white flex items-center gap-2">
                <UserGroupIcon className="w-5 h-5 text-primary-500" /> Кафедры ({departments.length})
              </h3>
              <button onClick={() => setShowAddDept(v => !v)}
                className="px-3 py-1.5 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-600 text-xs font-medium hover:bg-primary-100 dark:hover:bg-primary-900/30 flex items-center gap-1.5">
                <PlusIcon className="w-3.5 h-3.5" /> Кафедру
              </button>
            </div>
            <AnimatePresence>
              {showAddDept && (
                <AddForm title="Новая кафедра"
                  fields={[{ key: 'name', placeholder: 'Название кафедры' }, { key: 'code', placeholder: 'Код (КИТ)', small: true }]}
                  onSubmit={addDepartment} onClose={() => setShowAddDept(false)} />
              )}
            </AnimatePresence>
            {departments.length === 0 && !showAddDept && <p className="text-sm text-black py-1">Нет кафедр</p>}
            <div className="space-y-2 mt-2">
              {departments.map(d => (
                <div key={d.id} className="p-3 rounded-xl bg-white dark:bg-gray-800 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center shrink-0">
                    <UserGroupIcon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-black dark:text-white">{d.name}</p>
                    <p className="text-xs text-gray-500">Код: {d.code}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* SPECIALIZATIONS + GROUPS */}
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-black dark:text-white flex items-center gap-2">
                <AcademicCapIcon className="w-5 h-5 text-secondary-500" /> Специальности ({specializations.length})
              </h3>
              <button onClick={() => setShowAddSpec(v => !v)}
                className="px-3 py-1.5 rounded-xl bg-secondary-50 dark:bg-secondary-900/20 text-secondary-600 text-xs font-medium hover:bg-secondary-100 dark:hover:bg-secondary-900/30 flex items-center gap-1.5">
                <PlusIcon className="w-3.5 h-3.5" /> Специальность
              </button>
            </div>
            <AnimatePresence>
              {showAddSpec && (
                <AddForm title="Новая специальность"
                  fields={[
                    { key: 'name', placeholder: 'Название специальности' },
                    { key: 'code', placeholder: 'Код (6B06)', small: true },
                    { key: 'category', placeholder: 'Категория (IT)', small: true },
                  ]}
                  onSubmit={addSpec} onClose={() => setShowAddSpec(false)} />
              )}
            </AnimatePresence>
            {specializations.length === 0 && !showAddSpec && <p className="text-sm text-black py-1">Нет специальностей</p>}
            <div className="space-y-2 mt-2">
              {specializations.map(sp => {
                const specGroups = groups.filter(g => g.specialization_id === sp.id)
                const isExpanded = expandedSpecId === sp.id
                return (
                  <div key={sp.id} className="rounded-xl border border-black dark:border-gray-700 overflow-hidden">
                    <button onClick={() => setExpandedSpecId(isExpanded ? null : sp.id)}
                      className="w-full p-3 flex items-center gap-3 hover:bg-white dark:hover:bg-gray-800 transition-colors text-left bg-white dark:bg-dark-100">
                      <div className="w-8 h-8 rounded-lg bg-secondary-100 dark:bg-secondary-900/30 flex items-center justify-center shrink-0">
                        <AcademicCapIcon className="w-4 h-4 text-secondary-600 dark:text-secondary-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-black dark:text-white">{sp.name}</p>
                        <p className="text-xs text-gray-500">{sp.code} · {sp.category} · {specGroups.length} групп</p>
                      </div>
                      {isExpanded ? <ChevronDownIcon className="w-4 h-4 text-black shrink-0" /> : <ChevronRightIcon className="w-4 h-4 text-black shrink-0" />}
                    </button>
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden bg-white dark:bg-gray-800/60 border-t border-black dark:border-gray-700">
                          <div className="p-3 space-y-1.5">
                            {specGroups.map(g => (
                              <button key={g.id} onClick={() => openGroupStudents(g)}
                                className="w-full flex items-center gap-3 p-2.5 rounded-lg bg-white dark:bg-dark-100 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors text-left border border-black dark:border-gray-700">
                                <UsersIcon className="w-4 h-4 text-primary-500 shrink-0" />
                                <span className="text-sm font-medium text-black dark:text-white">{g.name}</span>
                                <span className="text-xs text-gray-500">{courseLabels[g.course_year] || g.course_year}</span>
                                <span className="text-xs text-black ml-auto">Набор {g.enrollment_year}</span>
                                <ChevronRightIcon className="w-3.5 h-3.5 text-black shrink-0" />
                              </button>
                            ))}
                            {specGroups.length === 0 && addGroupForSpec !== sp.id && (
                              <p className="text-xs text-black py-1">Нет групп</p>
                            )}
                            <AnimatePresence>
                              {addGroupForSpec === sp.id ? (
                                <AddForm title={`Новая группа — ${sp.name}`}
                                  fields={[
                                    { key: 'name', placeholder: 'ИТ-24-1' },
                                    { key: 'course', placeholder: 'Курс (1-4)', small: true },
                                    { key: 'year', placeholder: 'Год набора', small: true },
                                  ]}
                                  onSubmit={v => addGroup(sp.id, v)}
                                  onClose={() => setAddGroupForSpec(null)} />
                              ) : (
                                <button onClick={() => setAddGroupForSpec(sp.id)}
                                  className="w-full mt-1 p-2 rounded-lg border border-dashed border-primary-300 dark:border-primary-700 text-primary-500 text-xs font-medium hover:bg-primary-50 dark:hover:bg-primary-900/20 flex items-center justify-center gap-1.5">
                                  <PlusIcon className="w-3.5 h-3.5" /> Добавить группу
                                </button>
                              )}
                            </AnimatePresence>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}

      {/* ═══════════ GROUP STUDENTS ═══════════ */}
      {view === 'group-students' && (
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{students.length} студентов</p>
          {loading && <div className="text-center py-12 text-gray-500">Загрузка...</div>}
          {!loading && students.length === 0 && <Card><p className="text-center text-black py-12">Нет студентов в этой группе</p></Card>}
          {students.map(st => (
            <Card key={st.id} className="hover:shadow-sm transition-shadow">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center text-white font-bold text-sm shrink-0">
                  {st.name?.split(' ').map(w => w[0]).join('').slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-black dark:text-white">{st.name}</p>
                  <p className="text-sm text-gray-500">ID: {st.student_id} · {courseLabels[st.current_course] || st.current_course}</p>
                </div>
                <div className="text-right">
                  <p className={`text-lg font-bold ${st.gpa >= 3.5 ? 'text-green-600' : st.gpa >= 2.5 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {st.gpa.toFixed(2)}
                  </p>
                  <p className="text-xs text-gray-500">GPA</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </motion.div>
  )
}