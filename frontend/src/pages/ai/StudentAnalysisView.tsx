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
  ChevronDownIcon,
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
  const bySubject: Record<string, TopicAnalysis[]> = {}
  for (const t of topics) {
    const key = t.subject || labels.other
    if (!bySubject[key]) bySubject[key] = []
    bySubject[key].push(t)
  }
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(() => new Set())

  function toggleSubject(subject: string) {
    setExpandedSubjects(prev => {
      const next = new Set(prev)
      if (next.has(subject)) next.delete(subject)
      else next.add(subject)
      return next
    })
  }

  return (
    <div className="space-y-3">
      {Object.entries(bySubject).map(([subject, items], subjectIndex) => {
        const scores = items.map(t => t.mastery ?? STATUS_SCORE[t.status?.toLowerCase()] ?? 70)
        const subjectScore = Math.round(scores.reduce((sum, n) => sum + n, 0) / Math.max(scores.length, 1))
        const weakCount = scores.filter(n => n < 65).length
        const expanded = expandedSubjects.has(subject)

        return (
          <div key={subject} className="overflow-hidden rounded-xl border border-gray-200/80 bg-white/70 dark:border-white/10 dark:bg-white/[0.03]">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => toggleSubject(subject)}
              className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                expanded ? 'bg-gray-100/90 dark:bg-white/[0.06]' : 'bg-gray-50/90 hover:bg-gray-100 dark:bg-white/[0.035] dark:hover:bg-white/[0.06]'
              }`}
            >
              <AcademicCapIcon className="h-4 w-4 shrink-0 text-primary-500" />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <h4 className="min-w-0 truncate text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-300">
                    {smartText(subject, lang)}
                  </h4>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                    <div className={`h-full rounded-full ${subjectScore >= 85 ? 'bg-emerald-500' : subjectScore >= 70 ? 'bg-blue-500' : subjectScore >= 55 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${subjectScore}%` }} />
                  </div>
                  <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400">
                    {items.length}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {weakCount > 0 && (
                  <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-black text-red-500">
                    {weakCount}
                  </span>
                )}
                <span className={`min-w-[28px] text-right text-sm font-black ${scoreColor(subjectScore)}`}>{subjectScore}</span>
                <ChevronDownIcon className={`h-4 w-4 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {expanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                transition={{ duration: 0.18 }}
                className="grid grid-cols-1 gap-2 border-t border-gray-200/70 p-2.5 dark:border-white/10 sm:grid-cols-2 2xl:grid-cols-3"
              >
                {items.map((item, i) => {
                  const score = item.mastery ?? STATUS_SCORE[item.status?.toLowerCase()] ?? 70
                  const statusKey = item.status?.toLowerCase() ?? ''
                  const badgeClass = STATUS_COLOR[statusKey] ?? 'text-gray-600 bg-gray-100'
                  const bar = BAR_COLOR[statusKey] ?? 'bg-gray-400'
                  const isWeak = score < 65

                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: subjectIndex * 0.02 + i * 0.015 }}
                      title={item.recommendation ? smartText(item.recommendation, lang) : `${score} ${formatPoints(score, lang)}`}
                      className={`min-w-0 rounded-lg border px-2.5 py-2 transition-colors ${
                        isWeak
                          ? 'border-red-500/25 bg-red-50/70 dark:bg-red-950/20'
                          : 'border-gray-200/80 bg-white/60 hover:bg-gray-50 dark:border-white/10 dark:bg-white/[0.025] dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <BookOpenIcon className={`h-3.5 w-3.5 shrink-0 ${isWeak ? 'text-red-500' : 'text-indigo-500'}`} />
                        <p className="min-w-0 flex-1 truncate text-xs font-black text-gray-900 dark:text-white">
                          {smartText(item.topic, lang)}
                        </p>
                        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black ${badgeClass}`}>
                          {score}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${score}%` }}
                            transition={{ duration: 0.35, delay: i * 0.02 }}
                            className={`h-full rounded-full ${bar}`}
                          />
                        </div>
                        {isWeak && <span className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_0_4px_rgba(239,68,68,0.14)]" />}
                      </div>
                    </motion.div>
                  )
                })}
              </motion.div>
            )}
          </div>
        )
      })}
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
  const priorityTopics = [...weakTopics]
    .sort((a, b) => (a.mastery ?? STATUS_SCORE[a.status?.toLowerCase()] ?? 70) - (b.mastery ?? STATUS_SCORE[b.status?.toLowerCase()] ?? 70))
    .slice(0, 12)
  const hiddenPriorityCount = Math.max(weakTopics.length - priorityTopics.length, 0)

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

      {/* Compact overview */}
      <div className="grid grid-cols-1 items-start xl:grid-cols-[380px_minmax(0,1fr)] gap-4">
        <Card variant="gradient" padding="lg">
          <div className="flex items-center gap-5">
            <div className="relative h-28 w-28 shrink-0">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="none"
                  stroke={ringColor(overallScore)}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${overallScore * 3.015} 301.5`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black text-white">{overallScore}</span>
                <span className="text-[11px] text-white/60">/ 100</span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-lg font-black capitalize text-white">{statusLabel(data.overall_rating, lang)}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ${
                  trendUp ? 'bg-emerald-500/20 text-emerald-200' : trendDown ? 'bg-red-500/20 text-red-200' : 'bg-white/10 text-white/70'
                }`}>
                  {trendUp ? <ArrowTrendingUpIcon className="h-3.5 w-3.5" /> : trendDown ? <ArrowTrendingDownIcon className="h-3.5 w-3.5" /> : null}
                  {trendUp ? labels.trendUp as string : trendDown ? labels.trendDown as string : labels.trendStable as string}
                </span>
                {data.generated_at && (
                  <span className="text-[11px] font-semibold text-white/45">
                    {new Date(data.generated_at).toLocaleDateString(localeForLang(lang))}
                  </span>
                )}
              </div>
              {data.motivational_message && (
                <p className="mt-3 line-clamp-3 text-sm font-medium leading-relaxed text-white/75">
                  {smartText(data.motivational_message, lang)}
                </p>
              )}
            </div>
          </div>

          {data.attendance_impact && (
            <p className="mt-4 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium leading-relaxed text-white/70">
              {smartText(data.attendance_impact, lang)}
            </p>
          )}
        </Card>

        <Card className="self-start p-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {[
              { val: data.topic_analysis.length, label: labels.topicsChecked as string, Icon: BookOpenIcon, cls: 'text-indigo-500', bg: 'bg-indigo-500/10 border-indigo-500/20' },
              { val: weakTopics.length, label: labels.weakTopics as string, Icon: ExclamationTriangleIcon, cls: 'text-red-500', bg: 'bg-red-500/10 border-red-500/20' },
              { val: strongTopics.length, label: labels.strongTopics as string, Icon: FireIcon, cls: 'text-emerald-500', bg: 'bg-emerald-500/10 border-emerald-500/20' },
              { val: data.strengths.length, label: labels.strengthsCount as string, Icon: CheckCircleIcon, cls: 'text-blue-500', bg: 'bg-blue-500/10 border-blue-500/20' },
              { val: data.recommendations.length, label: labels.recommendationsCount as string, Icon: LightBulbIcon, cls: 'text-amber-500', bg: 'bg-amber-500/10 border-amber-500/20' },
              { val: data.weaknesses.length, label: labels.growthAreasCount as string, Icon: ChartBarIcon, cls: 'text-purple-500', bg: 'bg-purple-500/10 border-purple-500/20' },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${item.bg}`}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/60 dark:bg-white/5">
                  <item.Icon className={`h-5 w-5 ${item.cls}`} />
                </div>
                <div className="min-w-0">
                  <p className={`text-xl font-black leading-none ${item.cls}`}>{item.val}</p>
                  <p className="mt-1 truncate text-[10px] font-black uppercase leading-tight text-gray-500 dark:text-gray-400">
                    {item.label}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </Card>
      </div>

      {/* Weak topics highlight */}
      {weakTopics.length > 0 && (
        <Card className="border border-red-500/25 bg-red-50/40 dark:bg-red-950/10">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/10">
                <ExclamationTriangleIcon className="h-5 w-5 text-red-500" />
              </div>
              <div>
                <h2 className="text-base font-black text-gray-900 dark:text-white">
                  {(labels.needsAttention as (count: number) => string)(weakTopics.length)}
                </h2>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {priorityTopics.length} / {weakTopics.length}
                </p>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {priorityTopics.map((t, i) => {
                const score = t.mastery ?? STATUS_SCORE[t.status?.toLowerCase()] ?? null
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex min-w-0 items-center gap-2 rounded-xl border border-red-500/20 bg-white/80 px-3 py-2 dark:bg-white/[0.04]"
                  >
                    <BookOpenIcon className="h-4 w-4 shrink-0 text-red-500" />
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-red-700 dark:text-red-300">
                      {smartText(t.topic, lang)}
                    </span>
                    <span className="shrink-0 text-xs font-black text-red-500">
                      {score ?? '?'}
                    </span>
                  </motion.div>
                )
              })}
              {hiddenPriorityCount > 0 && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-black text-red-500">
                  +{hiddenPriorityCount}
                </div>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Topic heatmap + Strengths/Weaknesses */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.9fr)] gap-4">
        {/* Topic heatmap — wide */}
        <Card>
          <CardHeader title={labels.topicAnalysis as string} action={<BookOpenIcon className="w-5 h-5 text-indigo-500" />} />
          {data.topic_analysis.length > 0
            ? <TopicHeatmap topics={data.topic_analysis} lang={lang} />
            : <p className="py-6 text-center text-sm text-gray-400">{labels.noTopicData as string}</p>
          }
        </Card>

        {/* Strengths & Weaknesses */}
        <Card>
          <CardHeader title={labels.aiRecommendations as string} action={<SparklesIcon className="w-5 h-5 text-primary-500" />} />

          <div className="space-y-5">
            <section>
              <div className="mb-2 flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 text-emerald-500" />
                <h3 className="text-xs font-black uppercase tracking-wide text-gray-500 dark:text-gray-400">{labels.strengths as string}</h3>
              </div>
              <ul className="space-y-2">
                {data.strengths.map((s, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-semibold leading-relaxed text-gray-700 dark:text-gray-200"
                  >
                    {smartText(s, lang)}
                  </motion.li>
                ))}
                {data.strengths.length === 0 && <p className="text-xs text-gray-400">{labels.noData as string}</p>}
              </ul>
            </section>

            <section>
              <div className="mb-2 flex items-center gap-2">
                <ExclamationTriangleIcon className="h-4 w-4 text-amber-500" />
                <h3 className="text-xs font-black uppercase tracking-wide text-gray-500 dark:text-gray-400">{labels.growthAreas as string}</h3>
              </div>
              <ul className="space-y-2">
                {data.weaknesses.map((w, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-semibold leading-relaxed text-gray-700 dark:text-gray-200"
                  >
                    {smartText(w, lang)}
                  </motion.li>
                ))}
                {data.weaknesses.length === 0 && <p className="text-xs text-gray-400">{labels.noData as string}</p>}
              </ul>
            </section>

            {data.recommendations.length > 0 && (
              <section>
                <div className="mb-2 flex items-center gap-2">
                  <LightBulbIcon className="h-4 w-4 text-primary-500" />
                  <h3 className="text-xs font-black uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    {labels.recommendationsCount as string}
                  </h3>
                </div>
                <ol className="space-y-2">
                  {data.recommendations.map((rec, i) => (
                    <motion.li
                      key={i}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="grid grid-cols-[24px_minmax(0,1fr)] gap-2 rounded-xl border border-primary-500/15 bg-primary-500/10 px-3 py-2"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary-500/15 text-[11px] font-black text-primary-500">
                        {i + 1}
                      </span>
                      <span className="text-xs font-semibold leading-relaxed text-gray-700 dark:text-gray-200">
                        {smartText(rec, lang)}
                      </span>
                    </motion.li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        </Card>
      </div>

    </motion.div>
  )
}
