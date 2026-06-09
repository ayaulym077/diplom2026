/**
 * StudentAnalysisView — WOW-level topic-based AI analysis for students.
 * Shows: overall score ring, topic heatmap by subject, strengths/weaknesses, recommendations.
 */
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Card, CardHeader, Button } from '@/components/ui'
import { aiService } from '@/services/aiService'
import { toast } from 'react-hot-toast'
import { localizeRuntimeText } from '@/runtimeLocalization'
import {
  SparklesIcon, ArrowPathIcon, AcademicCapIcon,
  CheckCircleIcon, ExclamationTriangleIcon,
  LightBulbIcon, ChartBarIcon, BookOpenIcon,
  FireIcon, ArrowTrendingUpIcon, ArrowTrendingDownIcon,
} from '@heroicons/react/24/outline'
import AILoadingAnimation from '@/components/ui/AILoadingAnimation'

const tx = (value?: string | number | null) => localizeRuntimeText(String(value ?? ''))

type Lang = 'ru' | 'kk' | 'en' | 'tr'

const ANALYSIS_COPY = {
  ru: {
    title: 'AI Аналитика',
    realData: 'Реальные данные',
    loadingTitle: 'AI анализирует ваши темы...',
    loadingSub: 'Проверяем успеваемость по каждой из тем силлабуса',
    loadError: 'Не удалось получить анализ',
    retry: 'Попробовать снова',
    refresh: 'Обновить',
    refreshed: 'Анализ обновлён!',
    refreshError: 'Ошибка обновления',
    personalAnalysis: (count: number) => `Персональный анализ по темам силлабуса · ${count} ${pluralRu(count, 'тема проверена', 'темы проверены', 'тем проверено')}`,
    topicsChecked: 'Тем проверено',
    weakTopics: 'Слабых тем',
    strongTopics: 'Сильных тем',
    strengthsCount: 'Сильных сторон',
    recommendationsCount: 'Рекомендаций',
    growthAreasCount: 'Зон роста',
    trendUp: 'Растёт',
    trendDown: 'Падает',
    trendStable: 'Стабильно',
    needsAttention: (count: number) => `Требуют внимания: ${count} ${pluralRu(count, 'тема', 'темы', 'тем')}`,
    topicAnalysis: 'Анализ по темам силлабуса',
    noTopicData: 'Нет данных по темам — получите оценки по предметам',
    strengths: 'Сильные стороны',
    growthAreas: 'Зоны роста',
    noData: 'Нет данных',
    aiRecommendations: 'AI Рекомендации',
    other: 'Прочее',
    scoreUnit: (score: number) => pluralRu(score, 'балл', 'балла', 'баллов'),
  },
  kk: {
    title: 'AI аналитика',
    realData: 'Нақты деректер',
    loadingTitle: 'AI тақырыптарыңызды талдап жатыр...',
    loadingSub: 'Силлабустың әр тақырыбы бойынша үлгерімді тексереміз',
    loadError: 'Талдауды алу мүмкін болмады',
    retry: 'Қайта көру',
    refresh: 'Жаңарту',
    refreshed: 'Талдау жаңартылды!',
    refreshError: 'Жаңарту қатесі',
    personalAnalysis: (count: number) => `Силлабус тақырыптары бойынша жеке талдау · ${count} тақырып тексерілді`,
    topicsChecked: 'Тақырып тексерілді',
    weakTopics: 'Әлсіз тақырыптар',
    strongTopics: 'Күшті тақырыптар',
    strengthsCount: 'Күшті жақтар',
    recommendationsCount: 'Ұсыныстар',
    growthAreasCount: 'Өсу аймақтары',
    trendUp: 'Өсіп келеді',
    trendDown: 'Төмендеп келеді',
    trendStable: 'Тұрақты',
    needsAttention: (count: number) => `Назар аудару қажет: ${count} тақырып`,
    topicAnalysis: 'Силлабус тақырыптары бойынша талдау',
    noTopicData: 'Тақырыптар бойынша дерек жоқ — пәндерден баға алыңыз',
    strengths: 'Күшті жақтар',
    growthAreas: 'Өсу аймақтары',
    noData: 'Деректер жоқ',
    aiRecommendations: 'AI ұсыныстары',
    other: 'Басқа',
    scoreUnit: () => 'балл',
  },
  en: {
    title: 'AI Analytics',
    realData: 'Real data',
    loadingTitle: 'AI is analyzing your topics...',
    loadingSub: 'Checking performance across every syllabus topic',
    loadError: 'Could not load analysis',
    retry: 'Try again',
    refresh: 'Refresh',
    refreshed: 'Analysis refreshed!',
    refreshError: 'Refresh failed',
    personalAnalysis: (count: number) => `Personal syllabus-topic analysis · ${count} topics checked`,
    topicsChecked: 'Topics checked',
    weakTopics: 'Weak topics',
    strongTopics: 'Strong topics',
    strengthsCount: 'Strengths',
    recommendationsCount: 'Recommendations',
    growthAreasCount: 'Growth areas',
    trendUp: 'Improving',
    trendDown: 'Declining',
    trendStable: 'Stable',
    needsAttention: (count: number) => `Needs attention: ${count} topics`,
    topicAnalysis: 'Syllabus topic analysis',
    noTopicData: 'No topic data yet — receive grades by subject first',
    strengths: 'Strengths',
    growthAreas: 'Growth areas',
    noData: 'No data',
    aiRecommendations: 'AI recommendations',
    other: 'Other',
    scoreUnit: (score: number) => score === 1 ? 'point' : 'points',
  },
  tr: {
    title: 'AI Analitik',
    realData: 'Gerçek veriler',
    loadingTitle: 'AI konularınızı analiz ediyor...',
    loadingSub: 'Müfredattaki her konuya göre başarı kontrol ediliyor',
    loadError: 'Analiz alınamadı',
    retry: 'Tekrar dene',
    refresh: 'Yenile',
    refreshed: 'Analiz yenilendi!',
    refreshError: 'Yenileme hatası',
    personalAnalysis: (count: number) => `Kişisel müfredat konu analizi · ${count} konu kontrol edildi`,
    topicsChecked: 'Konu kontrol edildi',
    weakTopics: 'Zayıf konular',
    strongTopics: 'Güçlü konular',
    strengthsCount: 'Güçlü yönler',
    recommendationsCount: 'Öneriler',
    growthAreasCount: 'Gelişim alanları',
    trendUp: 'Yükseliyor',
    trendDown: 'Düşüyor',
    trendStable: 'Stabil',
    needsAttention: (count: number) => `Dikkat gerekiyor: ${count} konu`,
    topicAnalysis: 'Müfredat konu analizi',
    noTopicData: 'Konu verisi yok — önce derslerden not alın',
    strengths: 'Güçlü yönler',
    growthAreas: 'Gelişim alanları',
    noData: 'Veri yok',
    aiRecommendations: 'AI önerileri',
    other: 'Diğer',
    scoreUnit: () => 'puan',
  },
} satisfies Record<Lang, Record<string, string | ((count: number) => string)>>

const STATUS_LABELS: Record<Lang, Record<string, string>> = {
  ru: { отлично: 'Отлично', хорошо: 'Хорошо', удовлетворительно: 'Удовлетворительно', 'требует внимания': 'Требует внимания' },
  kk: { отлично: 'Өте жақсы', хорошо: 'Жақсы', удовлетворительно: 'Қанағаттанарлық', 'требует внимания': 'Назар аудару қажет' },
  en: { отлично: 'Excellent', хорошо: 'Good', удовлетворительно: 'Satisfactory', 'требует внимания': 'Needs attention' },
  tr: { отлично: 'Mükemmel', хорошо: 'İyi', удовлетворительно: 'Yeterli', 'требует внимания': 'Dikkat gerekiyor' },
}

function activeLang(value?: string): Lang {
  const lang = (value || document.documentElement.lang || 'ru').split('-')[0]
  return (['ru', 'kk', 'en', 'tr'].includes(lang) ? lang : 'ru') as Lang
}

function localeForLang(lang: Lang) {
  if (lang === 'kk') return 'kk-KZ'
  if (lang === 'en') return 'en-US'
  if (lang === 'tr') return 'tr-TR'
  return 'ru-RU'
}

function statusLabel(status: string | undefined, lang: Lang) {
  const key = (status || '').toLowerCase()
  return STATUS_LABELS[lang][key] ?? localizeRuntimeText(status || '')
}

function formatPoints(score: number, lang: Lang) {
  const formatter = ANALYSIS_COPY[lang].scoreUnit as (count: number) => string
  return formatter(score)
}

function smartText(value: string | number | null | undefined, lang: Lang) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  if (lang === 'ru') return tx(text)

  const direct = directDynamicTranslation(text, lang)
  if (direct) return direct

  const localized = localizeRuntimeText(text)
  return directDynamicTranslation(localized, lang) || localized
}

function directDynamicTranslation(text: string, lang: Lang) {
  if (lang === 'kk') {
    const attendanceGood = text.match(/Посещаемость\s+([\d.,]+)%\.\s*Отличный показатель!?/i)
    if (attendanceGood) return `Қатысу ${attendanceGood[1]}%. Көрсеткіш өте жақсы!`
    const attendanceImprove = text.match(/Посещаемость\s+([\d.,]+)%\.\s*Рекомендуется повысить посещаемость для улучшения результатов\./i)
    if (attendanceImprove) return `Қатысу ${attendanceImprove[1]}%. Нәтижені жақсарту үшін қатысуды арттыру ұсынылады.`
    const topicAverage = text.match(/Средний балл по теме\s+([\d.,]+)\.\s*(.+)/i)
    if (topicAverage) {
      const action = /Можно переходить/i.test(topicAverage[2])
        ? 'Күрделірек тапсырмаларға өтуге болады.'
        : 'Теорияны қайталау және қосымша практика қажет.'
      return `Тақырып бойынша орташа балл ${topicAverage[1]}. ${action}`
    }
    const highAttendance = text.match(/High attendance\s*-\s*([\d.,]+)%/i)
    if (highAttendance) return `Қатысу жоғары - ${highAttendance[1]}%`
    const highAttendanceRu = text.match(/Высокая посещаемость\s*[—-]\s*([\d.,]+)%/i)
    if (highAttendanceRu) return `Қатысу жоғары - ${highAttendanceRu[1]}%`
    const lowAttendanceRu = text.match(/Низкая посещаемость\s*[—-]\s*([\d.,]+)%/i)
    if (lowAttendanceRu) return `Қатысу төмен - ${lowAttendanceRu[1]}%`
    const goodAverage = text.match(/Good average score\s*-\s*([\d.,]+)/i)
    if (goodAverage) return `Орташа балл жақсы - ${goodAverage[1]}`
    const goodAverageRu = text.match(/Хороший средний балл\s*[—-]\s*([\d.,]+)/i)
    if (goodAverageRu) return `Орташа балл жақсы - ${goodAverageRu[1]}`
    const strongTopics = text.match(/Strong topics:\s*(.+)/i)
    if (strongTopics) return `Күшті тақырыптар: ${localizeRuntimeText(strongTopics[1])}`
    const strongTopicsRu = text.match(/Сильные темы:\s*(.+)/i)
    if (strongTopicsRu) return `Күшті тақырыптар: ${localizeRuntimeText(strongTopicsRu[1])}`
    const weakTopics = text.match(/Weak topics:\s*(.+)/i)
    if (weakTopics) return `Әлсіз тақырыптар: ${localizeRuntimeText(weakTopics[1])}`
    const weakTopicsRu = text.match(/Слабые темы:\s*(.+)/i)
    if (weakTopicsRu) return `Әлсіз тақырыптар: ${localizeRuntimeText(weakTopicsRu[1])}`
    if (/Поддерживайте посещаемость выше/i.test(text)) return 'Қатысуды 85%-дан жоғары ұстаңыз.'
    if (/Уделяйте внимание предметам с оценкой ниже/i.test(text)) return 'Бағасы төмен пәндерге көбірек көңіл бөліңіз.'
    if (/Используйте Smart Learning/i.test(text)) return 'Қайталау үшін Smart Learning модульдерін пайдаланыңыз.'
    if (/Продолжайте работать/i.test(text)) return 'Оқуды жалғастырыңыз - әр қадам сізді мақсатқа жақындатады!'
    if (/Существенных проблем не выявлено/i.test(text)) return 'Айқын мәселелер анықталған жоқ.'
    if (/Данные загружены из системы|The system already has enough data/i.test(text)) return 'Жүйеде даму бағытын құруға жеткілікті дерек бар.'
  }

  if (lang === 'en') {
    const attendanceGood = text.match(/Посещаемость\s+([\d.,]+)%\.\s*Отличный показатель!?/i)
    if (attendanceGood) return `Attendance ${attendanceGood[1]}%. Excellent result.`
    const topicAverage = text.match(/Средний балл по теме\s+([\d.,]+)\.\s*(.+)/i)
    if (topicAverage) return `Average topic score ${topicAverage[1]}. ${/Можно переходить/i.test(topicAverage[2]) ? 'You can move to more advanced tasks.' : 'Review the theory and add more practice.'}`
    if (/Продолжайте работать/i.test(text)) return 'Keep going - every step brings you closer to your goal.'
  }

  if (lang === 'tr') {
    const attendanceGood = text.match(/Посещаемость\s+([\d.,]+)%\.\s*Отличный показатель!?/i)
    if (attendanceGood) return `Devam ${attendanceGood[1]}%. Harika sonuç.`
    const topicAverage = text.match(/Средний балл по теме\s+([\d.,]+)\.\s*(.+)/i)
    if (topicAverage) return `Konu ortalama puanı ${topicAverage[1]}. ${/Можно переходить/i.test(topicAverage[2]) ? 'Daha zor görevlere geçebilirsiniz.' : 'Teoriyi tekrar etmek ve ek pratik yapmak gerekiyor.'}`
    if (/Продолжайте работать/i.test(text)) return 'Devam edin - her adım sizi hedefinize yaklaştırır.'
  }

  return ''
}

/* ─── Types ─────────────────────────────────────────────────── */
interface TopicAnalysis {
  topic: string
  subject: string
  status: string
  recommendation: string
  mastery?: number
}
interface AnalysisData {
  overall_rating: string
  gpa_trend: string
  strengths: string[]
  weaknesses: string[]
  topic_analysis: TopicAnalysis[]
  attendance_impact: string
  recommendations: string[]
  motivational_message: string
  generated_at?: string
}

/* ─── Score helpers ──────────────────────────────────────────── */
const RATING_SCORE: Record<string, number> = {
  'отлично': 93, 'хорошо': 80, 'удовлетворительно': 63, 'требует внимания': 45,
}
const STATUS_SCORE: Record<string, number> = {
  'отлично': 92, 'хорошо': 78, 'удовлетворительно': 62, 'требует внимания': 45,
}
const STATUS_COLOR: Record<string, string> = {
  'отлично':             'text-emerald-600 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400',
  'хорошо':             'text-blue-600 bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400',
  'удовлетворительно':  'text-amber-600 bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400',
  'требует внимания':   'text-red-600 bg-red-100 dark:bg-red-900/30 dark:text-red-400',
}
const BAR_COLOR: Record<string, string> = {
  'отлично': 'bg-emerald-500', 'хорошо': 'bg-blue-500',
  'удовлетворительно': 'bg-amber-500', 'требует внимания': 'bg-red-500',
}

function scoreColor(n: number) {
  return n >= 85 ? 'text-emerald-500' : n >= 70 ? 'text-blue-500' : n >= 55 ? 'text-amber-500' : 'text-red-500'
}
function ringColor(n: number) {
  return n >= 85 ? '#10b981' : n >= 70 ? '#3b82f6' : n >= 55 ? '#f59e0b' : '#ef4444'
}

function pluralRu(count: number, one: string, few: string, many: string) {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/* ─── Topic Heatmap ──────────────────────────────────────────── */
function TopicHeatmap({ topics, lang }: { topics: TopicAnalysis[]; lang: Lang }) {
  const labels = ANALYSIS_COPY[lang]
  // Group by subject
  const bySubject: Record<string, TopicAnalysis[]> = {}
  for (const t of topics) {
    const key = t.subject || labels.other
    if (!bySubject[key]) bySubject[key] = []
    bySubject[key].push(t)
  }

  return (
    <div className="space-y-5">
      {Object.entries(bySubject).map(([subject, items]) => (
        <div key={subject}>
          {/* Subject header */}
          <div className="flex items-center gap-2 mb-3">
            <AcademicCapIcon className="w-4 h-4 text-primary-500" />
            <h4 className="text-xs font-black text-gray-700 dark:text-gray-300 uppercase tracking-widest">{smartText(subject, lang)}</h4>
            <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
          </div>

          {/* Topics grid as bar chart */}
          <div className="space-y-2.5">
            {items.map((item, i) => {
              const score = item.mastery ?? STATUS_SCORE[item.status?.toLowerCase()] ?? 70
              const statusKey = item.status?.toLowerCase() ?? ''
              const badgeClass = STATUS_COLOR[statusKey] ?? 'text-gray-600 bg-gray-100'
              const bar = BAR_COLOR[statusKey] ?? 'bg-gray-400'
              const isWeak = score < 65

              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`p-3 rounded-xl border transition-all ${
                    isWeak
                      ? 'border-red-200 dark:border-red-800/50 bg-red-50/50 dark:bg-red-900/10'
                      : 'border-gray-100 dark:border-white/5 bg-white dark:bg-white/[0.02] hover:bg-gray-50 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Topic icon */}
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isWeak ? 'bg-red-100 dark:bg-red-900/30' : 'bg-indigo-100 dark:bg-indigo-900/30'
                    }`}>
                      <BookOpenIcon className={`w-4 h-4 ${isWeak ? 'text-red-500' : 'text-indigo-500'}`} />
                    </div>

                    <div className="flex-1 min-w-0">
                      {/* Title row */}
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-xs font-semibold text-gray-900 dark:text-white truncate flex-1">{smartText(item.topic, lang)}</p>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${badgeClass}`}>
                          {statusLabel(item.status, lang)}
                        </span>
                        <span className={`text-xs font-black shrink-0 ${scoreColor(score)}`}>{score} {formatPoints(score, lang)}</span>
                      </div>

                      {/* Progress bar */}
                      <div className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${score}%` }}
                          transition={{ duration: 0.6, delay: i * 0.05 }}
                          className={`h-full rounded-full ${bar}`}
                        />
                      </div>

                      {/* Recommendation */}
                      {item.recommendation && (
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1 line-clamp-1 flex items-center gap-1">
                          <LightBulbIcon className="w-3 h-3 text-amber-500 shrink-0" /> {smartText(item.recommendation, lang)}
                        </p>
                      )}
                    </div>

                    {/* Weak indicator */}
                    {isWeak && (
                      <div className="shrink-0 flex items-center gap-0.5">
                        <span className="flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-red-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                        </span>
                      </div>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ─── Main component ─────────────────────────────────────────── */
export default function StudentAnalysisView() {
  const { i18n } = useTranslation()
  const lang = activeLang(i18n.resolvedLanguage || i18n.language)
  const labels = ANALYSIS_COPY[lang]
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<AnalysisData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { loadAnalysis() }, [])

  async function loadAnalysis() {
    setLoading(true); setError(null)
    try {
      const r = await aiService.analyzeStudent({ student_id: 0 })
      if (!r) { setError('Пустой ответ сервера'); return }
      setData(r as unknown as AnalysisData)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка получения анализа')
    } finally { setLoading(false) }
  }

  async function refresh() {
    setLoading(true); setError(null)
    try {
      const r = await aiService.analyzeStudent({ student_id: 0 })
      if (r) { setData(r as unknown as AnalysisData); toast.success(labels.refreshed as string) }
    } catch { toast.error(labels.refreshError as string) }
    finally { setLoading(false) }
  }

  /* Loading */
  if (loading && !data) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
      <AILoadingAnimation />
      <div className="text-center">
        <p className="text-gray-900 dark:text-gray-200 font-semibold text-lg animate-pulse">{labels.loadingTitle as string}</p>
        <p className="text-gray-500 text-sm mt-1">{labels.loadingSub as string}</p>
      </div>
    </div>
  )

  /* Error */
  if (error && !data) return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
      <ExclamationTriangleIcon className="w-16 h-16 text-amber-400" />
      <h2 className="text-lg font-bold text-gray-900 dark:text-white">{labels.loadError as string}</h2>
      <p className="text-gray-500 text-sm text-center max-w-sm">{smartText(error, lang)}</p>
      <Button onClick={loadAnalysis} icon={<ArrowPathIcon className="w-4 h-4" />}>{labels.retry as string}</Button>
    </motion.div>
  )

  if (!data) return null

  const overallScore = RATING_SCORE[data.overall_rating?.toLowerCase()] ?? 70
  const trendUp = ['improving', 'растёт', 'растет'].includes(data.gpa_trend?.toLowerCase())
  const trendDown = ['falling', 'падает'].includes(data.gpa_trend?.toLowerCase())
  const weakTopics = data.topic_analysis.filter(t => (t.mastery ?? STATUS_SCORE[t.status?.toLowerCase()] ?? 70) < 65)
  const strongTopics = data.topic_analysis.filter(t => (t.mastery ?? STATUS_SCORE[t.status?.toLowerCase()] ?? 70) >= 80)

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-display font-black text-gray-900 dark:text-white">{labels.title as string}</h1>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-gradient-to-r from-primary-500 to-secondary-500 text-white flex items-center gap-1">
              <SparklesIcon className="w-3 h-3" /> {labels.realData as string}
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {(labels.personalAnalysis as (count: number) => string)(data.topic_analysis.length)}
          </p>
        </div>
        <Button onClick={refresh} loading={loading} icon={<ArrowPathIcon className="w-4 h-4" />} variant="outline">
          {labels.refresh as string}
        </Button>
      </div>

      {/* Hero: Score Ring + Quick stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Big score */}
        <Card variant="gradient" padding="lg" className="lg:col-span-1">
          <div className="flex flex-col items-center gap-3">
            {/* Ring */}
            <div className="relative w-36 h-36">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
                <circle cx="60" cy="60" r="48" fill="none"
                  stroke={ringColor(overallScore)} strokeWidth="10" strokeLinecap="round"
                  strokeDasharray={`${overallScore * 3.015} 301.5`} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-black text-white">{overallScore}</span>
                <span className="text-xs text-white/60">/ 100</span>
              </div>
            </div>

            {/* Rating label */}
            <div className="text-center">
              <p className="text-white font-bold text-lg capitalize">{statusLabel(data.overall_rating, lang)}</p>
              {data.motivational_message && (
                <p className="text-white/70 text-xs mt-1 italic leading-relaxed">"{smartText(data.motivational_message, lang)}"</p>
              )}
            </div>

            {/* Trend + date */}
            <div className="flex items-center gap-3">
              <div className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                trendUp ? 'bg-emerald-500/20 text-emerald-300' : trendDown ? 'bg-red-500/20 text-red-300' : 'bg-white/10 text-white/60'
              }`}>
                {trendUp ? <ArrowTrendingUpIcon className="w-3.5 h-3.5" /> : trendDown ? <ArrowTrendingDownIcon className="w-3.5 h-3.5" /> : null}
                {trendUp ? labels.trendUp as string : trendDown ? labels.trendDown as string : labels.trendStable as string}
              </div>
              {data.generated_at && (
                <span className="text-white/40 text-[10px]">{new Date(data.generated_at).toLocaleDateString(localeForLang(lang))}</span>
              )}
            </div>

            {data.attendance_impact && (
              <p className="text-white/60 text-[11px] text-center bg-white/10 rounded-xl px-3 py-2">
                {smartText(data.attendance_impact, lang)}
              </p>
            )}
          </div>
        </Card>

        {/* Quick stats */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { val: data.topic_analysis.length, label: labels.topicsChecked as string, Icon: BookOpenIcon, cls: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800' },
            { val: weakTopics.length, label: labels.weakTopics as string, Icon: ExclamationTriangleIcon, cls: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800' },
            { val: strongTopics.length, label: labels.strongTopics as string, Icon: FireIcon, cls: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' },
            { val: data.strengths.length, label: labels.strengthsCount as string, Icon: CheckCircleIcon, cls: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' },
            { val: data.recommendations.length, label: labels.recommendationsCount as string, Icon: LightBulbIcon, cls: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800' },
            { val: data.weaknesses.length, label: labels.growthAreasCount as string, Icon: ChartBarIcon, cls: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800' },
          ].map((item, i) => (
            <motion.div key={i} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.06 }}>
              <Card className={`p-4 border flex flex-col items-center gap-2 text-center ${item.bg}`}>
                <item.Icon className={`w-6 h-6 ${item.cls}`} />
                <p className={`text-2xl font-black ${item.cls}`}>{item.val}</p>
                <p className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide leading-tight">{item.label}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Weak topics highlight */}
      {weakTopics.length > 0 && (
        <Card className="border-l-4 border-l-red-500 bg-red-50/30 dark:bg-red-900/10">
          <CardHeader
            title={(labels.needsAttention as (count: number) => string)(weakTopics.length)}
            action={<ExclamationTriangleIcon className="w-5 h-5 text-red-500" />}
          />
          <div className="flex flex-wrap gap-2">
            {weakTopics.map((t, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-dark-200 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-400 shadow-sm">
                <BookOpenIcon className="w-3 h-3" />
                {smartText(t.topic, lang)}
                {(() => {
                  const score = t.mastery ?? STATUS_SCORE[t.status?.toLowerCase()] ?? null
                  return (
                    <span className="ml-1 text-[10px] font-black">
                      {score ?? '?'} {typeof score === 'number' ? formatPoints(score, lang) : formatPoints(0, lang)}
                    </span>
                  )
                })()}
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Topic heatmap + Strengths/Weaknesses */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Topic heatmap — wide */}
        <Card className="lg:col-span-2">
          <CardHeader title={labels.topicAnalysis as string} action={<BookOpenIcon className="w-5 h-5 text-indigo-500" />} />
          {data.topic_analysis.length > 0
            ? <TopicHeatmap topics={data.topic_analysis} lang={lang} />
            : <p className="text-sm text-gray-400 py-6 text-center">{labels.noTopicData as string}</p>
          }
        </Card>

        {/* Strengths & Weaknesses */}
        <div className="space-y-4">
          <Card>
            <CardHeader title={labels.strengths as string} action={<CheckCircleIcon className="w-5 h-5 text-emerald-500" />} />
            <ul className="space-y-2">
              {data.strengths.map((s, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}
                  className="flex items-start gap-2">
                  <CheckCircleIcon className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">{smartText(s, lang)}</span>
                </motion.li>
              ))}
              {data.strengths.length === 0 && <p className="text-xs text-gray-400">{labels.noData as string}</p>}
            </ul>
          </Card>

          <Card>
            <CardHeader title={labels.growthAreas as string} action={<ExclamationTriangleIcon className="w-5 h-5 text-amber-500" />} />
            <ul className="space-y-2">
              {data.weaknesses.map((w, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}
                  className="flex items-start gap-2">
                  <ExclamationTriangleIcon className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">{smartText(w, lang)}</span>
                </motion.li>
              ))}
              {data.weaknesses.length === 0 && <p className="text-xs text-gray-400">{labels.noData as string}</p>}
            </ul>
          </Card>
        </div>
      </div>

      {/* AI Recommendations */}
      {data.recommendations.length > 0 && (
        <Card variant="gradient">
          <CardHeader title={labels.aiRecommendations as string} action={<SparklesIcon className="w-5 h-5 text-white" />} />
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {data.recommendations.map((rec, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
                className="p-3 rounded-xl bg-white/10 dark:bg-white/5 backdrop-blur-sm border border-white/20">
                <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center mb-2">
                  <LightBulbIcon className="w-4 h-4 text-white" />
                </div>
                <p className="text-xs text-white/90 leading-relaxed">{smartText(rec, lang)}</p>
              </motion.div>
            ))}
          </div>
        </Card>
      )}
    </motion.div>
  )
}
