import pathlib

# AIAnalysisPage.tsx - fixed encoding
ai_analysis = '''\
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card, CardHeader, Button } from '@/components/ui'
import { aiService } from '@/services/aiService'
import { toast } from 'react-hot-toast'
import {
  SparklesIcon,
  ArrowPathIcon,
  AcademicCapIcon,
  ClockIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  LightBulbIcon,
} from '@heroicons/react/24/outline'

interface AnalysisData {
  overall_rating: string
  gpa_trend: string
  strengths: string[]
  weaknesses: string[]
  subject_analysis: { subject: string; status: string; recommendation: string }[]
  attendance_impact: string
  recommendations: string[]
  motivational_message: string
  generated_at?: string
  overall_score: number
  attendance_rate: number
  subjects_performance: { name: string; score: number; trend: string }[]
}

const defaultAnalysis: AnalysisData = {
  overall_rating: 'хорошо',
  gpa_trend: 'растет',
  overall_score: 85,
  attendance_rate: 92,
  strengths: [
    'Отличные результаты по программированию',
    'Активное участие в семинарах',
    'Своевременная сдача заданий',
  ],
  weaknesses: [
    'Математический анализ требует внимания',
    'Низкая посещаемость физкультуры',
  ],
  subject_analysis: [],
  attendance_impact: 'Посещаемость оказывает положительное влияние на успеваемость.',
  recommendations: [
    'Рекомендуем записаться на дополнительные занятия по математике',
    'Выделяйте 2 часа в день на самостоятельное изучение алгоритмов',
    'Участвуйте в олимпиадах по программированию',
  ],
  motivational_message: 'Вы на правильном пути! Продолжайте в том же духе.',
  subjects_performance: [
    { name: 'Программирование', score: 95, trend: 'up' },
    { name: 'Математика', score: 72, trend: 'down' },
    { name: 'Английский язык', score: 88, trend: 'up' },
    { name: 'Базы данных', score: 91, trend: 'stable' },
    { name: 'Физика', score: 78, trend: 'up' },
  ],
}

const ratingToScore: Record<string, number> = {
  'отлично': 95,
  'хорошо': 80,
  'удовлетворительно': 65,
  'требует внимания': 45,
}

export default function AIAnalysisPage() {
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState<AnalysisData>(defaultAnalysis)
  const [isRealData, setIsRealData] = useState(false)

  useEffect(() => { loadAnalysis() }, [])

  const loadAnalysis = async () => {
    try {
      setIsAnalyzing(true)
      const result = await aiService.analyzeStudent({ student_id: 0 })
      const apiData = result as unknown as AnalysisData
      const score = ratingToScore[apiData.overall_rating?.toLowerCase()] ?? 80
      setAnalysis({
        ...defaultAnalysis,
        ...apiData,
        overall_score: score,
        subjects_performance: apiData.subject_analysis?.map((s) => ({
          name: s.subject,
          score: s.status === 'отлично' ? 92 : s.status === 'хорошо' ? 78 : s.status === 'требует внимания' ? 55 : 70,
          trend: 'stable',
        })) || defaultAnalysis.subjects_performance,
      })
      setIsRealData(true)
    } catch { setIsRealData(false) }
    finally { setIsAnalyzing(false) }
  }

  const handleNewAnalysis = async () => {
    setIsAnalyzing(true)
    try {
      const result = await aiService.analyzeStudent({ student_id: 0 })
      const apiData = result as unknown as AnalysisData
      const score = ratingToScore[apiData.overall_rating?.toLowerCase()] ?? 80
      setAnalysis({
        ...defaultAnalysis,
        ...apiData,
        overall_score: score,
        subjects_performance: apiData.subject_analysis?.map((s) => ({
          name: s.subject,
          score: s.status === 'отлично' ? 92 : s.status === 'хорошо' ? 78 : s.status === 'требует внимания' ? 55 : 70,
          trend: 'stable',
        })) || defaultAnalysis.subjects_performance,
      })
      setIsRealData(true)
      toast.success('Анализ обновлён!')
    } catch { toast.error('Не удалось получить AI анализ. Используются демо-данные.') }
    finally { setIsAnalyzing(false) }
  }

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-500'
    if (score >= 75) return 'text-blue-500'
    if (score >= 60) return 'text-yellow-500'
    return 'text-red-500'
  }

  const getTrendIcon = (trend: string) => {
    if (trend === 'up') return <span className="text-green-500 font-bold">↑</span>
    if (trend === 'down') return <span className="text-red-500 font-bold">↓</span>
    return <span className="text-gray-400">→</span>
  }

  const getGpaTrendLabel = (trend: string) => {
    const t = trend.toLowerCase()
    if (['improving', 'растет', 'растёт'].includes(t)) return 'Растёт ↑'
    if (['falling', 'падает'].includes(t)) return 'Падает ↓'
    return 'Стабильно →'
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-display font-bold text-gray-900 dark:text-white">AI Аналитика</h1>
            {isRealData && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 flex items-center gap-1">
                <SparklesIcon className="w-3 h-3" /> Groq AI
              </span>
            )}
          </div>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Персонализированный анализ вашей успеваемости</p>
        </div>
        <Button onClick={handleNewAnalysis} loading={isAnalyzing} icon={<ArrowPathIcon className="w-5 h-5" />}>
          {isAnalyzing ? 'Анализирую...' : 'Обновить анализ'}
        </Button>
      </div>

      <Card variant="gradient" padding="lg">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative w-32 h-32 flex-shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="8" className="text-gray-200 dark:text-gray-700" />
              <circle cx="50" cy="50" r="40" fill="none" stroke="url(#scoreGrad)" strokeWidth="8" strokeLinecap="round"
                strokeDasharray={`${analysis.overall_score * 2.51} 251`} />
              <defs>
                <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0ea5e9" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-gray-900 dark:text-white">{analysis.overall_score}</span>
              <span className="text-xs text-gray-400">/ 100</span>
            </div>
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Общая оценка: <span className="text-primary-500 capitalize">{analysis.overall_rating}</span>
            </h2>
            {analysis.motivational_message && (
              <p className="text-gray-600 dark:text-gray-300 mt-2 italic">&quot;{analysis.motivational_message}&quot;</p>
            )}
            <div className="flex items-center gap-4 mt-4 flex-wrap justify-center sm:justify-start">
              <div className="flex items-center gap-2">
                <AcademicCapIcon className="w-5 h-5 text-primary-500" />
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  GPA: <span className="font-semibold text-gray-900 dark:text-white">{getGpaTrendLabel(analysis.gpa_trend)}</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ClockIcon className="w-5 h-5 text-accent-500" />
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Посещаемость: <span className="font-semibold text-gray-900 dark:text-white">{analysis.attendance_rate}%</span>
                </span>
              </div>
            </div>
            {analysis.attendance_impact && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg px-3 py-2">
                📊 {analysis.attendance_impact}
              </p>
            )}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Успеваемость по предметам" />
          <div className="space-y-4">
            {analysis.subjects_performance.map((subject) => (
              <div key={subject.name} className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{subject.name}</span>
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-semibold ${getScoreColor(subject.score)}`}>{subject.score}%</span>
                      {getTrendIcon(subject.trend)}
                    </div>
                  </div>
                  <div className="w-full h-2 bg-gray-100 dark:bg-dark-200 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${subject.score}%` }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                      className={`h-full rounded-full ${subject.score >= 90 ? 'bg-green-500' : subject.score >= 75 ? 'bg-blue-500' : subject.score >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Сильные стороны" action={<CheckCircleIcon className="w-5 h-5 text-green-500" />} />
            <ul className="space-y-2">
              {analysis.strengths.map((strength, index) => (
                <li key={index} className="flex items-start gap-2">
                  <CheckCircleIcon className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">{strength}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Области для улучшения" action={<ExclamationTriangleIcon className="w-5 h-5 text-yellow-500" />} />
            <ul className="space-y-2">
              {analysis.weaknesses.map((weakness, index) => (
                <li key={index} className="flex items-start gap-2">
                  <ExclamationTriangleIcon className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">{weakness}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card variant="gradient">
        <CardHeader title="AI Рекомендации (Groq Llama 3.3)" action={<SparklesIcon className="w-5 h-5 text-primary-500" />} />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {analysis.recommendations.map((rec, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="p-4 rounded-xl bg-white/60 dark:bg-dark-100/60 border border-primary-100 dark:border-primary-800/30"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-400 to-secondary-400 flex items-center justify-center mb-3 shadow-sm">
                <LightBulbIcon className="w-4 h-4 text-white" />
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{rec}</p>
            </motion.div>
          ))}
        </div>
      </Card>
    </motion.div>
  )
}
'''

p = pathlib.Path(r'c:/Users/shadow/Desktop/MKTU/python/ayadiplom/frontend/src/pages/ai/AIAnalysisPage.tsx')
p.write_text(ai_analysis, encoding='utf-8')
print(f'AIAnalysisPage written: {p.stat().st_size} bytes')

# Verify
text = p.read_text(encoding='utf-8')
checks = ['AI Аналитика', 'Рекомендации', 'программирование', 'растет', 'хорошо', 'Отличные', '↑']
for c in checks:
    status = 'OK' if c in text else 'MISSING'
    print(f'  {status}: {c}')
