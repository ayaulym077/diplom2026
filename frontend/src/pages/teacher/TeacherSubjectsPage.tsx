import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BookOpenIcon, AcademicCapIcon, ClockIcon, UserGroupIcon } from '@heroicons/react/24/outline'
import api from '@/services/api'

interface SubjectItem {
    id: number
    name: string
    code: string
    credits: number
    semester: string
}

interface ScheduleItem {
    id: number
    group_name: string
    subject: { id: number; name: string; code: string } | null
    day_of_week: string
    start_time: string
    end_time: string
    room: string
    lesson_type: string
}

const DAY_LABELS: Record<string, string> = {
    monday: 'Понедельник', tuesday: 'Вторник', wednesday: 'Среда', thursday: 'Четверг',
    friday: 'Пятница', saturday: 'Суббота', sunday: 'Воскресенье',
}

const DAY_ORDER: Record<string, number> = {
    monday: 1, tuesday: 2, wednesday: 3, thursday: 4,
    friday: 5, saturday: 6, sunday: 7,
}

const TYPE_LABELS: Record<string, string> = {
    lecture: 'Лекция', lab: 'Лабораторная', seminar: 'Семинар', practice: 'Практика', exam: 'Экзамен',
}

export default function TeacherSubjectsPage() {
    const [subjects, setSubjects] = useState<SubjectItem[]>([])
    const [schedule, setSchedule] = useState<ScheduleItem[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedSubject, setSelectedSubject] = useState<number | null>(null)

    useEffect(() => {
        Promise.all([
            api.get('/teacher/my-subjects'),
            api.get('/teacher/schedule'),
        ]).then(([subjRes, schedRes]: any[]) => {
            setSubjects(Array.isArray(subjRes) ? subjRes : [])
            setSchedule(Array.isArray(schedRes) ? schedRes : [])
        }).catch(console.error).finally(() => setLoading(false))
    }, [])

    const filteredSchedule = selectedSubject
        ? schedule.filter(s => s.subject?.id === selectedSubject)
        : schedule

    // Group schedule by subject
    const bySubject: Record<string, ScheduleItem[]> = {}
    for (const s of filteredSchedule) {
        const key = s.subject?.name || 'Другое'
        bySubject[key] = bySubject[key] || []
        bySubject[key].push(s)
    }

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full" />
        </div>
    )

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-black dark:text-white">Мои предметы</h1>
                <p className="text-black dark:text-gray-400">Предметы, которые вы ведёте, и расписание по ним</p>
            </div>

            {/* Subject Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {subjects.map((subj, i) => {
                    const subSchedule = schedule.filter(s => s.subject?.id === subj.id)
                    const groups = [...new Set(subSchedule.map(s => s.group_name))]
                    const isSelected = selectedSubject === subj.id

                    return (
                        <motion.div
                            key={subj.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            onClick={() => setSelectedSubject(isSelected ? null : subj.id)}
                            className={`cursor-pointer p-5 rounded-2xl border transition-all
                                ${isSelected
                                    ? 'bg-primary-500/10 border-primary-500/40 dark:bg-primary-900/20'
                                    : 'bg-white dark:bg-dark-200/60 border-black dark:border-white/5 hover:bg-white dark:hover:bg-dark-100/50'
                                }`}
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="w-10 h-10 rounded-xl bg-primary-500/20 flex items-center justify-center">
                                    <BookOpenIcon className="w-5 h-5 text-primary-500" />
                                </div>
                                <span className="text-xs font-mono bg-white dark:bg-dark-300 px-2 py-1 rounded-lg">
                                    {subj.code}
                                </span>
                            </div>
                            <h3 className="font-semibold text-black dark:text-white mb-2">{subj.name}</h3>
                            <div className="flex items-center gap-4 text-xs text-black dark:text-gray-400">
                                <span className="flex items-center gap-1">
                                    <AcademicCapIcon className="w-3.5 h-3.5" /> {subj.credits} кредитов
                                </span>
                                <span className="flex items-center gap-1">
                                    <ClockIcon className="w-3.5 h-3.5" /> {subSchedule.length} пар/нед.
                                </span>
                                <span className="flex items-center gap-1">
                                    <UserGroupIcon className="w-3.5 h-3.5" /> {groups.length} гр.
                                </span>
                            </div>
                            {groups.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                    {groups.map(g => (
                                        <span key={g} className="text-[10px] bg-primary-500/10 text-primary-600 dark:text-primary-400 px-2 py-0.5 rounded-full">
                                            {g}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </motion.div>
                    )
                })}
            </div>

            {subjects.length === 0 && (
                <div className="text-center py-16 text-black dark:text-gray-400">
                    <BookOpenIcon className="w-12 h-12 mx-auto mb-3 opacity-40" />
                    <p>Предметы не назначены</p>
                </div>
            )}

            {/* Schedule by Subject */}
            <div>
                <h2 className="text-lg font-semibold text-black dark:text-white mb-4">
                    {selectedSubject ? `Расписание: ${subjects.find(s => s.id === selectedSubject)?.name}` : 'Всё расписание'}
                </h2>
                <div className="space-y-3">
                    {Object.entries(bySubject).map(([subjName, items]) => (
                        <div key={subjName} className="bg-white dark:bg-dark-200/60 rounded-2xl p-4 border border-black dark:border-white/5">
                            <h3 className="font-medium text-black dark:text-white mb-3">{subjName}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                                {items.sort((a, b) => (DAY_ORDER[a.day_of_week] ?? 9) - (DAY_ORDER[b.day_of_week] ?? 9)).map(item => (
                                    <div key={item.id} className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-dark-300/40">
                                        <div className="text-center min-w-[60px]">
                                            <div className="text-xs font-medium text-primary-600 dark:text-primary-400">
                                                {DAY_LABELS[item.day_of_week]?.slice(0, 3)}
                                            </div>
                                            <div className="text-sm font-bold text-black dark:text-white">
                                                {item.start_time?.slice(0, 5)}
                                            </div>
                                        </div>
                                        <div className="flex-1">
                                            <div className="text-sm font-medium text-black dark:text-white">{item.group_name}</div>
                                            <div className="text-xs text-black dark:text-gray-400">
                                                {TYPE_LABELS[item.lesson_type] || item.lesson_type} • {item.room}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
