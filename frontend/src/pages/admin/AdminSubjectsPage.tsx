import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'react-hot-toast'
import api from '@/services/api'
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  BookOpenIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  XMarkIcon,
  AcademicCapIcon,
  ClockIcon,
  ListBulletIcon,
} from '@heroicons/react/24/outline'

// ─── Types ──────────────────────────────────────────────────────
interface SubjectItem {
  id: number
  name: string
  code: string
  credits: number
  semester: string | null
  course_year: string | null
  is_elective: boolean
  description: string | null
}

interface TopicItem {
  id: number
  title: string
  title_kz: string | null
  title_en: string | null
  description: string | null
  week_number: number
  order: number
  learning_outcomes: string | null
  hours: number
  lesson_type: string
}

// ─── Modal wrapper ──────────────────────────────────────────────
function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-white dark:bg-dark-100 rounded-3xl border border-gray-200 dark:border-white/10 shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-white/5">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 text-gray-400 transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </motion.div>
    </div>
  )
}

// ─── Form field ─────────────────────────────────────────────────
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{label}</label>
      {children}
    </div>
  )
}

const inputCls = "w-full px-4 py-2.5 rounded-xl bg-gray-50 dark:bg-dark-200 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500/40 transition-all"
const btnPrimary = "px-5 py-2.5 rounded-xl text-sm font-bold bg-primary-500 hover:bg-primary-600 text-white shadow-sm transition-all"
const btnSecondary = "px-5 py-2.5 rounded-xl text-sm font-bold bg-gray-100 dark:bg-dark-200 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-300 transition-all"

// ═════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═════════════════════════════════════════════════════════════════
export default function AdminSubjectsPage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [topics, setTopics] = useState<Record<number, TopicItem[]>>({})
  const [topicsLoading, setTopicsLoading] = useState<Record<number, boolean>>({})

  // Subject modal
  const [subjectModal, setSubjectModal] = useState<{ open: boolean; editing: SubjectItem | null }>({ open: false, editing: null })
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '', credits: 3, semester: '', description: '', is_elective: false })

  // Topic modal
  const [topicModal, setTopicModal] = useState<{ open: boolean; subjectId: number | null; editing: TopicItem | null }>({ open: false, subjectId: null, editing: null })
  const [topicForm, setTopicForm] = useState({ title: '', description: '', week_number: 1, order: 1, learning_outcomes: '', hours: 2, lesson_type: 'lecture' })

  // ─── Fetch subjects ─────────────────────────────────────────
  const fetchSubjects = useCallback(async () => {
    try {
      const res = await api.get<{ items: SubjectItem[]; total: number }>('/subjects?limit=200')
      setSubjects(res.items)
    } catch { /* ignore */ } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchSubjects() }, [fetchSubjects])

  // ─── Fetch topics for a subject ─────────────────────────────
  const fetchTopics = useCallback(async (subjectId: number) => {
    setTopicsLoading(prev => ({ ...prev, [subjectId]: true }))
    try {
      const res = await api.get<{ topics: TopicItem[] }>(`/subjects/${subjectId}/topics`)
      setTopics(prev => ({ ...prev, [subjectId]: res.topics }))
    } catch { /* ignore */ } finally {
      setTopicsLoading(prev => ({ ...prev, [subjectId]: false }))
    }
  }, [])

  const toggleExpand = (id: number) => {
    if (expandedId === id) {
      setExpandedId(null)
    } else {
      setExpandedId(id)
      if (!topics[id]) fetchTopics(id)
    }
  }

  // ─── Subject CRUD ───────────────────────────────────────────
  const openSubjectCreate = () => {
    setSubjectForm({ name: '', code: '', credits: 3, semester: '', description: '', is_elective: false })
    setSubjectModal({ open: true, editing: null })
  }
  const openSubjectEdit = (s: SubjectItem) => {
    setSubjectForm({ name: s.name, code: s.code, credits: s.credits, semester: s.semester || '', description: s.description || '', is_elective: s.is_elective })
    setSubjectModal({ open: true, editing: s })
  }
  const saveSubject = async () => {
    try {
      if (subjectModal.editing) {
        await api.put(`/subjects/${subjectModal.editing.id}`, subjectForm)
        toast.success('Предмет обновлён')
      } else {
        await api.post('/subjects', subjectForm)
        toast.success('Предмет создан')
      }
      setSubjectModal({ open: false, editing: null })
      fetchSubjects()
    } catch (err: any) {
      toast.error(err?.message || 'Ошибка')
    }
  }
  const deleteSubject = async (id: number) => {
    if (!confirm('Удалить предмет?')) return
    try {
      await api.delete(`/subjects/${id}`)
      toast.success('Предмет удалён')
      fetchSubjects()
    } catch (err: any) {
      toast.error(err?.message || 'Ошибка')
    }
  }

  // ─── Topic CRUD ─────────────────────────────────────────────
  const openTopicCreate = (subjectId: number) => {
    setTopicForm({ title: '', description: '', week_number: 1, order: 1, learning_outcomes: '', hours: 2, lesson_type: 'lecture' })
    setTopicModal({ open: true, subjectId, editing: null })
  }
  const openTopicEdit = (subjectId: number, t: TopicItem) => {
    setTopicForm({ title: t.title, description: t.description || '', week_number: t.week_number, order: t.order, learning_outcomes: t.learning_outcomes || '', hours: t.hours, lesson_type: t.lesson_type })
    setTopicModal({ open: true, subjectId, editing: t })
  }
  const saveTopic = async () => {
    const sid = topicModal.subjectId
    if (!sid) return
    try {
      if (topicModal.editing) {
        await api.put(`/subjects/${sid}/topics/${topicModal.editing.id}`, topicForm)
        toast.success('Тема обновлена')
      } else {
        await api.post(`/subjects/${sid}/topics`, topicForm)
        toast.success('Тема создана')
      }
      setTopicModal({ open: false, subjectId: null, editing: null })
      fetchTopics(sid)
    } catch (err: any) {
      toast.error(err?.message || 'Ошибка')
    }
  }
  const deleteTopic = async (subjectId: number, topicId: number) => {
    if (!confirm('Удалить тему?')) return
    try {
      await api.delete(`/subjects/${subjectId}/topics/${topicId}`)
      toast.success('Тема удалена')
      fetchTopics(subjectId)
    } catch (err: any) {
      toast.error(err?.message || 'Ошибка')
    }
  }

  // ─── Render ─────────────────────────────────────────────────
  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
    </div>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-black dark:text-white">Предметы и Силлабус</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Управление предметами и темами учебного плана</p>
        </div>
        <button onClick={openSubjectCreate} className={btnPrimary + ' flex items-center gap-2'}>
          <PlusIcon className="w-5 h-5" />
          Новый предмет
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Всего предметов', value: subjects.length, icon: BookOpenIcon, color: 'text-primary-500 bg-primary-50 dark:bg-primary-500/10' },
          { label: 'Обязательных', value: subjects.filter(s => !s.is_elective).length, icon: AcademicCapIcon, color: 'text-green-500 bg-green-50 dark:bg-green-500/10' },
          { label: 'Элективных', value: subjects.filter(s => s.is_elective).length, icon: ListBulletIcon, color: 'text-amber-500 bg-amber-50 dark:bg-amber-500/10' },
          { label: 'Всего кредитов', value: subjects.reduce((s, x) => s + x.credits, 0), icon: ClockIcon, color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-500/10' },
        ].map((s, i) => (
          <div key={i} className="rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${s.color}`}>
              <s.icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900 dark:text-white leading-none">{s.value}</p>
              <p className="text-xs font-medium text-gray-500 mt-0.5">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Subjects list */}
      <div className="space-y-3">
        {subjects.length === 0 && (
          <div className="rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 p-10 text-center">
            <BookOpenIcon className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">Предметы не найдены</p>
          </div>
        )}

        {subjects.map((s, i) => (
          <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
            <div className="rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-xl border border-gray-200/50 dark:border-white/10 overflow-hidden shadow-sm hover:shadow-md transition-all">
              {/* Subject header */}
              <div className="p-4 sm:p-5 flex items-center gap-4 cursor-pointer" onClick={() => toggleExpand(s.id)}>
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-400 to-secondary-500 flex items-center justify-center flex-shrink-0 text-white shadow-lg">
                  <BookOpenIcon className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-gray-900 dark:text-white text-base truncate">{s.name}</h3>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-500/10 px-2 py-0.5 rounded-full border border-primary-100 dark:border-primary-500/20">
                      {s.code}
                    </span>
                    {s.is_elective && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-100 dark:border-amber-500/20">
                        Электив
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-gray-500 dark:text-gray-400">
                    <span>{s.credits} кредитов</span>
                    {s.semester && <span>• {s.semester === 'fall' ? 'Осень' : s.semester === 'spring' ? 'Весна' : s.semester}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={(e) => { e.stopPropagation(); openSubjectEdit(s) }} className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 text-gray-400 hover:text-primary-500 transition-all">
                    <PencilSquareIcon className="w-4.5 h-4.5" />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); deleteSubject(s.id) }} className="p-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-500/10 text-gray-400 hover:text-red-500 transition-all">
                    <TrashIcon className="w-4.5 h-4.5" />
                  </button>
                  {expandedId === s.id ? <ChevronUpIcon className="w-5 h-5 text-gray-400" /> : <ChevronDownIcon className="w-5 h-5 text-gray-400" />}
                </div>
              </div>

              {/* Topics panel */}
              <AnimatePresence>
                {expandedId === s.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 border-t border-gray-100 dark:border-white/5">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Темы силлабуса</h4>
                        <button onClick={() => openTopicCreate(s.id)} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-500/20 transition-colors flex items-center gap-1.5">
                          <PlusIcon className="w-3.5 h-3.5" />
                          Добавить
                        </button>
                      </div>

                      {topicsLoading[s.id] && (
                        <div className="flex items-center justify-center py-6">
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500" />
                        </div>
                      )}

                      {!topicsLoading[s.id] && (topics[s.id]?.length === 0 || !topics[s.id]) && (
                        <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-4">Темы не добавлены</p>
                      )}

                      {!topicsLoading[s.id] && topics[s.id]?.map((t) => (
                        <div key={t.id} className="flex items-start gap-3 py-2.5 border-b border-gray-50 dark:border-white/5 last:border-0 group">
                          <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-dark-200 flex items-center justify-center flex-shrink-0 text-xs font-bold text-gray-500 dark:text-gray-400">
                            {t.week_number}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 leading-tight">{t.title}</p>
                            <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-400">
                              <span>Неделя {t.week_number}</span>
                              <span>•</span>
                              <span>{t.hours}ч</span>
                              <span>•</span>
                              <span className="capitalize">{t.lesson_type === 'lecture' ? 'Лекция' : t.lesson_type === 'practice' ? 'Практика' : t.lesson_type === 'lab' ? 'Лаб.' : t.lesson_type}</span>
                            </div>
                            {t.description && <p className="text-xs text-gray-400 mt-1 line-clamp-1">{t.description}</p>}
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                            <button onClick={() => openTopicEdit(s.id, t)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-400 hover:text-primary-500 transition-all">
                              <PencilSquareIcon className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => deleteTopic(s.id, t.id)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 text-gray-400 hover:text-red-500 transition-all">
                              <TrashIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ─── Subject Modal ─────────────────────────────────────── */}
      <Modal open={subjectModal.open} onClose={() => setSubjectModal({ open: false, editing: null })} title={subjectModal.editing ? 'Редактировать предмет' : 'Новый предмет'}>
        <div className="space-y-4">
          <Field label="Название *">
            <input className={inputCls} value={subjectForm.name} onChange={e => setSubjectForm(p => ({ ...p, name: e.target.value }))} placeholder="Высшая математика" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Код *">
              <input className={inputCls} value={subjectForm.code} onChange={e => setSubjectForm(p => ({ ...p, code: e.target.value }))} placeholder="MATH101" />
            </Field>
            <Field label="Кредиты">
              <input type="number" className={inputCls} value={subjectForm.credits} onChange={e => setSubjectForm(p => ({ ...p, credits: Number(e.target.value) }))} min={1} max={20} />
            </Field>
          </div>
          <Field label="Семестр">
            <select className={inputCls} value={subjectForm.semester} onChange={e => setSubjectForm(p => ({ ...p, semester: e.target.value }))}>
              <option value="">—</option>
              <option value="fall">Осенний</option>
              <option value="spring">Весенний</option>
              <option value="summer">Летний</option>
            </select>
          </Field>
          <Field label="Описание">
            <textarea className={inputCls + ' min-h-[80px] resize-none'} value={subjectForm.description} onChange={e => setSubjectForm(p => ({ ...p, description: e.target.value }))} />
          </Field>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={subjectForm.is_elective} onChange={e => setSubjectForm(p => ({ ...p, is_elective: e.target.checked }))} className="rounded border-gray-300 text-primary-500 focus:ring-primary-500" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Элективный предмет</span>
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button className={btnSecondary} onClick={() => setSubjectModal({ open: false, editing: null })}>Отмена</button>
            <button className={btnPrimary} onClick={saveSubject}>{subjectModal.editing ? 'Сохранить' : 'Создать'}</button>
          </div>
        </div>
      </Modal>

      {/* ─── Topic Modal ───────────────────────────────────────── */}
      <Modal open={topicModal.open} onClose={() => setTopicModal({ open: false, subjectId: null, editing: null })} title={topicModal.editing ? 'Редактировать тему' : 'Новая тема'}>
        <div className="space-y-4">
          <Field label="Название темы *">
            <input className={inputCls} value={topicForm.title} onChange={e => setTopicForm(p => ({ ...p, title: e.target.value }))} placeholder="Введение в дифференциальное исчисление" />
          </Field>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Неделя">
              <input type="number" className={inputCls} value={topicForm.week_number} onChange={e => setTopicForm(p => ({ ...p, week_number: Number(e.target.value) }))} min={1} max={20} />
            </Field>
            <Field label="Порядок">
              <input type="number" className={inputCls} value={topicForm.order} onChange={e => setTopicForm(p => ({ ...p, order: Number(e.target.value) }))} min={1} max={10} />
            </Field>
            <Field label="Часы">
              <input type="number" className={inputCls} value={topicForm.hours} onChange={e => setTopicForm(p => ({ ...p, hours: Number(e.target.value) }))} min={1} max={10} />
            </Field>
          </div>
          <Field label="Тип занятия">
            <select className={inputCls} value={topicForm.lesson_type} onChange={e => setTopicForm(p => ({ ...p, lesson_type: e.target.value }))}>
              <option value="lecture">Лекция</option>
              <option value="practice">Практика</option>
              <option value="lab">Лабораторная</option>
              <option value="seminar">Семинар</option>
            </select>
          </Field>
          <Field label="Описание">
            <textarea className={inputCls + ' min-h-[60px] resize-none'} value={topicForm.description} onChange={e => setTopicForm(p => ({ ...p, description: e.target.value }))} />
          </Field>
          <Field label="Ожидаемые результаты обучения">
            <textarea className={inputCls + ' min-h-[60px] resize-none'} value={topicForm.learning_outcomes} onChange={e => setTopicForm(p => ({ ...p, learning_outcomes: e.target.value }))} placeholder="Студент должен уметь..." />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <button className={btnSecondary} onClick={() => setTopicModal({ open: false, subjectId: null, editing: null })}>Отмена</button>
            <button className={btnPrimary} onClick={saveTopic}>{topicModal.editing ? 'Сохранить' : 'Создать'}</button>
          </div>
        </div>
      </Modal>
    </motion.div>
  )
}
