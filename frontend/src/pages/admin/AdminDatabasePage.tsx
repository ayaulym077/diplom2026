import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/services/api'
import { toast } from 'react-hot-toast'
import {
  CircleStackIcon,
  TableCellsIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  XMarkIcon,
  CheckIcon,
  ClockIcon,
} from '@heroicons/react/24/outline'

interface TableInfo {
  name: string
  row_count: number
}

interface Column {
  name: string
  type: string
}

interface TableData {
  table: string
  columns: Column[]
  rows: Record<string, string | null>[]
  total: number
}

interface ChangeLog {
  id: number
  user: { first_name: string; last_name: string } | null
  action: string
  target_type: string | null
  target_id: number | null
  details: string | null
  created_at: string
}

const PAGE_SIZE = 30

export default function AdminDatabasePage() {
  const [tables, setTables] = useState<TableInfo[]>([])
  const [tableSearch, setTableSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [tableData, setTableData] = useState<TableData | null>(null)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)

  // Search within table
  const [dataSearch, setDataSearch] = useState('')
  const [searchCol, setSearchCol] = useState('')

  // Edit modal
  const [editRow, setEditRow] = useState<Record<string, string | null> | null>(null)
  const [editDraft, setEditDraft] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  // Change log panel
  const [showLog, setShowLog] = useState(false)
  const [logs, setLogs] = useState<ChangeLog[]>([])

  useEffect(() => {
    api.get<{ tables: TableInfo[] }>('/admin/db/tables').then(r => setTables(r.tables)).catch(() => {})
  }, [])

  const loadTable = useCallback((name: string, p = 0, search = '', col = '') => {
    setSelected(name)
    setPage(p)
    setLoading(true)
    const url = search
      ? `/admin/db/tables/${name}/search`
      : `/admin/db/tables/${name}`
    const params: Record<string, unknown> = { skip: p * PAGE_SIZE, limit: PAGE_SIZE }
    if (search) { params.q = search; if (col) params.column = col }
    api.get<TableData>(url, params)
      .then(r => setTableData(r))
      .catch(() => toast.error('Ошибка загрузки'))
      .finally(() => setLoading(false))
  }, [])

  const openTable = (name: string) => {
    setDataSearch('')
    setSearchCol('')
    loadTable(name, 0)
  }

  const doSearch = () => {
    if (selected) loadTable(selected, 0, dataSearch, searchCol)
  }

  const openEdit = (row: Record<string, string | null>) => {
    setEditRow(row)
    const d: Record<string, string> = {}
    for (const [k, v] of Object.entries(row)) d[k] = v ?? ''
    setEditDraft(d)
  }

  const saveEdit = async () => {
    if (!editRow || !tableData || !selected) return
    const pk = tableData.columns[0]?.name || 'id'
    const rowId = editRow[pk]
    if (!rowId) return
    // Compute changed fields only
    const changes: Record<string, string> = {}
    for (const [k, v] of Object.entries(editDraft)) {
      const orig = editRow[k] ?? ''
      if (v !== orig && k !== pk) changes[k] = v
    }
    if (Object.keys(changes).length === 0) {
      toast('Нет изменений')
      setEditRow(null)
      return
    }
    setSaving(true)
    try {
      const res = await api.put<{ ok: boolean; changes: string[] }>(`/admin/db/tables/${selected}/${rowId}`, changes)
      if (res.ok) {
        toast.success(`Сохранено (${res.changes.length} изм.)`)
        setEditRow(null)
        loadTable(selected, page, dataSearch, searchCol)
        loadLogs()
      }
    } catch {
      toast.error('Ошибка сохранения')
    } finally {
      setSaving(false)
    }
  }

  const loadLogs = () => {
    api.get<{ items: ChangeLog[]; total: number }>('/admin/audit?limit=30')
      .then(r => setLogs(r.items.filter(l => l.action === 'db_edit')))
      .catch(() => {})
  }

  useEffect(() => { loadLogs() }, [])

  const filteredTables = tables.filter(t => t.name.toLowerCase().includes(tableSearch.toLowerCase()))
  const totalPages = tableData ? Math.ceil(tableData.total / PAGE_SIZE) : 0
  const totalRows = tables.reduce((s, t) => s + t.row_count, 0)

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100 dark:from-dark-100 dark:via-dark-200 dark:to-dark-300">
      <div className="max-w-[1600px] mx-auto px-4 py-5">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <CircleStackIcon className="w-6 h-6 text-primary-500" />
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">База данных</h1>
          <span className="text-xs text-gray-400 ml-1">{tables.length} таблиц · {totalRows.toLocaleString()} записей</span>
          <div className="ml-auto">
            <button onClick={() => { setShowLog(!showLog); if (!showLog) loadLogs() }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors
                ${showLog ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300' : 'bg-white dark:bg-dark-200/50 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5'}`}>
              <ClockIcon className="w-3.5 h-3.5" /> Журнал изменений
            </button>
          </div>
        </div>

        <div className="flex gap-3">
          {/* Sidebar – table list */}
          <div className="w-56 shrink-0 space-y-1.5">
            <div className="relative">
              <MagnifyingGlassIcon className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-gray-400" />
              <input type="text" value={tableSearch} onChange={e => setTableSearch(e.target.value)}
                placeholder="Таблица..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-dark-200/50 text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-1 focus:ring-primary-500 outline-none" />
            </div>
            <div className="space-y-px max-h-[calc(100vh-180px)] overflow-y-auto">
              {filteredTables.map(t => (
                <button key={t.name} onClick={() => openTable(t.name)}
                  className={`w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left text-xs transition-colors
                    ${selected === t.name
                      ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 font-medium'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'}`}>
                  <TableCellsIcon className="w-3 h-3 shrink-0 opacity-40" />
                  <span className="truncate flex-1">{t.name}</span>
                  <span className="text-[10px] text-gray-400 font-mono tabular-nums">{t.row_count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Main content area */}
          <div className="flex-1 min-w-0">
            {!selected ? (
              <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                <CircleStackIcon className="w-10 h-10 mb-2 opacity-20" />
                <p className="text-sm">Выберите таблицу</p>
              </div>
            ) : (
              <motion.div key={selected} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="space-y-2.5">
                {/* Toolbar */}
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">{tableData?.table}</h2>
                  <span className="text-[11px] text-gray-400">{tableData?.total ?? 0} строк</span>
                  <div className="ml-auto flex items-center gap-2">
                    {/* Column filter for search */}
                    {tableData && (
                      <select value={searchCol} onChange={e => setSearchCol(e.target.value)}
                        className="text-xs rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-dark-200/50 text-gray-700 dark:text-gray-300 px-2 py-1.5 outline-none">
                        <option value="">Все колонки</option>
                        {tableData.columns.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                      </select>
                    )}
                    <div className="relative">
                      <MagnifyingGlassIcon className="w-3.5 h-3.5 absolute left-2 top-2 text-gray-400" />
                      <input type="text" value={dataSearch}
                        onChange={e => setDataSearch(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && doSearch()}
                        placeholder="Поиск..."
                        className="pl-7 pr-2 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-dark-200/50 text-gray-900 dark:text-white placeholder:text-gray-400 w-40 focus:ring-1 focus:ring-primary-500 outline-none" />
                    </div>
                    <button onClick={doSearch} className="px-2.5 py-1.5 text-xs rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-colors">Найти</button>
                  </div>
                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button disabled={page === 0} onClick={() => loadTable(selected, page - 1, dataSearch, searchCol)}
                        className="p-1 rounded border border-gray-200 dark:border-white/10 disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-white/5">
                        <ChevronLeftIcon className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] text-gray-500 min-w-[50px] text-center">{page + 1}/{totalPages}</span>
                      <button disabled={page >= totalPages - 1} onClick={() => loadTable(selected, page + 1, dataSearch, searchCol)}
                        className="p-1 rounded border border-gray-200 dark:border-white/10 disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-white/5">
                        <ChevronRightIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Data table */}
                {loading ? (
                  <div className="flex items-center justify-center py-16">
                    <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : tableData ? (
                  <div className="bg-white dark:bg-dark-200/50 border border-gray-200 dark:border-white/5 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-gray-200 dark:border-white/5 bg-gray-50/80 dark:bg-black/10">
                            <th className="px-2 py-2 text-left text-[10px] font-semibold text-gray-500 w-8">#</th>
                            {tableData.columns.map(c => (
                              <th key={c.name} className="px-2 py-2 text-left text-[10px] font-semibold text-gray-500 whitespace-nowrap">
                                {c.name} <span className="font-normal text-gray-400">{c.type}</span>
                              </th>
                            ))}
                            <th className="px-2 py-2 w-8" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {tableData.rows.map((row, i) => (
                            <tr key={i} className="hover:bg-blue-50/50 dark:hover:bg-white/[0.02] transition-colors">
                              <td className="px-2 py-1.5 text-[10px] text-gray-400">{page * PAGE_SIZE + i + 1}</td>
                              {tableData.columns.map(c => (
                                <td key={c.name} className="px-2 py-1.5 text-gray-700 dark:text-gray-300 whitespace-nowrap max-w-[180px] truncate" title={row[c.name] ?? ''}>
                                  {row[c.name] === null
                                    ? <span className="text-gray-300 dark:text-gray-600 italic text-[10px]">NULL</span>
                                    : row[c.name]}
                                </td>
                              ))}
                              <td className="px-1 py-1 sticky right-0 bg-white dark:bg-dark-200/50">
                                <button onClick={() => openEdit(row)}
                                  className="p-1 rounded hover:bg-primary-100 dark:hover:bg-primary-900/30 text-gray-400 hover:text-primary-600 transition-colors" title="Редактировать">
                                  <PencilSquareIcon className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                          {tableData.rows.length === 0 && (
                            <tr>
                              <td colSpan={tableData.columns.length + 2} className="px-3 py-8 text-center text-gray-400 text-sm">
                                {dataSearch ? 'Ничего не найдено' : 'Таблица пуста'}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </motion.div>
            )}
          </div>

          {/* Change log sidebar */}
          <AnimatePresence>
            {showLog && (
              <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: 280, opacity: 1 }} exit={{ width: 0, opacity: 0 }}
                className="shrink-0 overflow-hidden">
                <div className="w-[280px] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                      <ClockIcon className="w-3.5 h-3.5" /> Журнал изменений БД
                    </h3>
                    <button onClick={() => setShowLog(false)} className="p-0.5 rounded hover:bg-gray-200 dark:hover:bg-white/10">
                      <XMarkIcon className="w-3.5 h-3.5 text-gray-400" />
                    </button>
                  </div>
                  <div className="max-h-[calc(100vh-180px)] overflow-y-auto space-y-1">
                    {logs.length === 0 && <p className="text-xs text-gray-400 text-center py-4">Нет записей</p>}
                    {logs.map(l => (
                      <div key={l.id} className="bg-white dark:bg-dark-200/40 border border-gray-200 dark:border-white/5 rounded-lg p-2 text-[11px]">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-medium text-gray-800 dark:text-gray-200">
                            {l.user ? `${l.user.first_name} ${l.user.last_name}` : 'Система'}
                          </span>
                          <span className="text-gray-400">{new Date(l.created_at).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <p className="text-gray-500">
                          <span className="font-mono text-primary-600 dark:text-primary-400">{l.target_type}</span>
                          {l.target_id != null && <span className="text-gray-400"> #{l.target_id}</span>}
                        </p>
                        {l.details && <p className="text-gray-600 dark:text-gray-400 mt-0.5 break-words">{l.details}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Edit Modal */}
      <AnimatePresence>
        {editRow && tableData && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
            onClick={() => setEditRow(null)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-white dark:bg-dark-200 border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-white/5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Редактирование · <span className="font-mono text-primary-500">{tableData.table}</span>
                  <span className="text-gray-400 ml-1">#{editRow[tableData.columns[0]?.name || 'id']}</span>
                </h3>
                <button onClick={() => setEditRow(null)} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10">
                  <XMarkIcon className="w-4 h-4" />
                </button>
              </div>
              <div className="px-5 py-4 space-y-3 overflow-y-auto max-h-[60vh]">
                {tableData.columns.map((c, idx) => {
                  const isPk = idx === 0
                  return (
                    <div key={c.name}>
                      <label className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                        <span className="font-medium">{c.name}</span>
                        <span className="text-[10px] text-gray-400">{c.type}</span>
                        {isPk && <span className="text-[10px] text-orange-500 font-medium">PK</span>}
                      </label>
                      <input
                        type="text"
                        disabled={isPk}
                        value={editDraft[c.name] ?? ''}
                        onChange={e => setEditDraft(d => ({ ...d, [c.name]: e.target.value }))}
                        className={`w-full px-3 py-1.5 text-sm rounded-lg border transition-colors outline-none
                          ${isPk
                            ? 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-white/5 text-gray-400 cursor-not-allowed'
                            : editDraft[c.name] !== (editRow[c.name] ?? '')
                              ? 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-300 dark:border-yellow-700/50 text-gray-900 dark:text-white ring-1 ring-yellow-200 dark:ring-yellow-800/30'
                              : 'bg-white dark:bg-dark-300/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white focus:ring-1 focus:ring-primary-500'}`}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-200 dark:border-white/5">
                <button onClick={() => setEditRow(null)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5">
                  Отмена
                </button>
                <button onClick={saveEdit} disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-xs rounded-lg bg-primary-500 text-white hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  <CheckIcon className="w-3.5 h-3.5" />
                  {saving ? 'Сохранение...' : 'Сохранить'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
