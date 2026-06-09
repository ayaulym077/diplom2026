export interface ProfileShowcaseUser {
  id?: number | string
  first_name?: string | null
  last_name?: string | null
  role?: string | null
  email?: string | null
}

export interface ShowcaseProject {
  id: number
  title: string
  description: string
  tags: string[]
  link?: string
  endorsed: boolean
  endorsedBy?: string
  endorsedAt?: string
}

export interface ShowcaseCertification {
  id: number
  title: string
  issuer: string
  date: string
  link?: string
  verified: boolean
  documentUrl?: string
}

export interface ShowcaseSkill {
  id: number
  name: string
  endorsements: number
  endorsedByMe: boolean
}

export interface ShowcaseExperience {
  id: number
  title: string
  organization: string
  period: string
  description: string
  type: 'education' | 'work' | 'project' | 'achievement'
}

export interface ProfileShowcase {
  bio: string
  projects: ShowcaseProject[]
  certs: ShowcaseCertification[]
  skills: ShowcaseSkill[]
  experiences: ShowcaseExperience[]
  documents: { name: string; type: string; url: string }[]
}

const projectPool: Omit<ShowcaseProject, 'id'>[] = [
  {
    title: 'Campus AI Navigator',
    description: 'Помощник для студентов: находит кабинет, дедлайны, преподавателей и учебные материалы по контексту расписания.',
    tags: ['React', 'FastAPI', 'RAG'],
    link: 'https://github.com/example/campus-ai-navigator',
    endorsed: true,
    endorsedBy: 'Yassawi Digital Hub',
    endorsedAt: 'Апрель 2026',
  },
  {
    title: 'Attendance Insight',
    description: 'Панель посещаемости с прогнозом риска: сравнивает пропуски, оценки и активность по неделям семестра.',
    tags: ['Python', 'Analytics', 'Charts'],
    link: 'https://github.com/example/attendance-insight',
    endorsed: true,
    endorsedBy: 'Куратор академической группы',
    endorsedAt: 'Март 2026',
  },
  {
    title: 'Smart Syllabus Cards',
    description: 'Набор интерактивных карточек по темам силлабуса с интервальными повторениями и мини-квизами.',
    tags: ['TypeScript', 'Learning UX', 'Quizzes'],
    endorsed: false,
  },
  {
    title: 'MKTU Club Portal',
    description: 'Витрина студенческих клубов: события, заявки, участники и быстрые объявления для факультетов.',
    tags: ['React', 'UI/UX', 'Community'],
    link: 'https://github.com/example/mktu-club-portal',
    endorsed: true,
    endorsedBy: 'Студенческий совет',
    endorsedAt: 'Февраль 2026',
  },
  {
    title: 'GradeLab Assistant',
    description: 'Сервис для разбора слабых тем: собирает оценки по заданиям и предлагает маршрут повторения.',
    tags: ['FastAPI', 'SQL', 'AI analytics'],
    endorsed: true,
    endorsedBy: 'Кафедра программной инженерии',
    endorsedAt: 'Май 2026',
  },
  {
    title: 'Digital Portfolio Builder',
    description: 'Конструктор CV и портфолио: объединяет проекты, сертификаты, документы и академические достижения.',
    tags: ['React', 'Portfolio', 'Design System'],
    endorsed: false,
  },
]

const certPool: Omit<ShowcaseCertification, 'id'>[] = [
  { title: 'Google AI Essentials', issuer: 'Google / Coursera', date: 'Март 2026', link: 'https://www.coursera.org/', verified: true },
  { title: 'Python Backend Developer', issuer: 'MKTU Digital Lab', date: 'Февраль 2026', link: 'https://ayu.edu.kz/', verified: true },
  { title: 'Academic English B2', issuer: 'Language Center', date: 'Декабрь 2025', verified: false },
  { title: 'Data Analysis with Python', issuer: 'IBM SkillsBuild', date: 'Январь 2026', link: 'https://skillsbuild.org/', verified: true },
  { title: 'UI/UX Research Basics', issuer: 'Yassawi Design Club', date: 'Ноябрь 2025', verified: false },
  { title: 'Cyber Hygiene Fundamentals', issuer: 'Cisco Networking Academy', date: 'Апрель 2026', link: 'https://www.netacad.com/', verified: true },
]

const skillPool = [
  'React',
  'Python',
  'FastAPI',
  'SQL',
  'Data Analysis',
  'UI/UX',
  'Prompt Engineering',
  'Cybersecurity',
  'Team Leadership',
  'Research',
  'Public Speaking',
  'Machine Learning',
]

const experiencePool: Omit<ShowcaseExperience, 'id'>[] = [
  {
    title: 'AI Product Intern',
    organization: 'Yassawi Digital Hub',
    period: 'Февраль 2026 - Май 2026',
    description: 'Готовил сценарии для учебного ассистента, проверял навигацию и собирал обратную связь от студентов.',
    type: 'work',
  },
  {
    title: 'Финалист хакатона Smart Campus',
    organization: 'Tech Orda Community',
    period: 'Ноябрь 2025',
    description: 'Команда представила прототип сервиса для анализа академических рисков и получила приз за UX.',
    type: 'achievement',
  },
  {
    title: 'Frontend trainee',
    organization: 'MKTU IT Office',
    period: 'Сентябрь 2025 - Декабрь 2025',
    description: 'Разрабатывал интерфейсы личного кабинета, страницы групп и элементы дизайн-системы.',
    type: 'work',
  },
  {
    title: 'Исследовательский мини-проект',
    organization: 'Кафедра программной инженерии',
    period: 'Весна 2026',
    description: 'Изучал влияние AI-рекомендаций на повторение слабых тем и подготовил короткий отчет.',
    type: 'project',
  },
  {
    title: 'Web-разработка',
    organization: 'Международный казахско-турецкий университет имени Ходжи Ахмеда Ясави',
    period: '2024 - 2026',
    description: 'Основной трек обучения: React, Python, базы данных, проектирование интерфейсов и командные проекты.',
    type: 'education',
  },
  {
    title: 'Координатор учебной группы',
    organization: 'Студенческое сообщество МКТУ',
    period: '2025 - 2026',
    description: 'Помогал распределять задачи в команде, вести объявления и собирать материалы перед рубежными контролями.',
    type: 'achievement',
  },
]

function seedFromUser(user?: ProfileShowcaseUser | null) {
  const source = [
    user?.id ?? '',
    user?.first_name ?? '',
    user?.last_name ?? '',
    user?.email ?? '',
    user?.role ?? '',
  ].join('|') || 'eduai'

  let hash = 0
  for (let i = 0; i < source.length; i += 1) {
    hash = (hash * 31 + source.charCodeAt(i)) >>> 0
  }
  return hash || 17
}

function takeRotated<T>(items: T[], seed: number, count: number) {
  const start = seed % items.length
  return Array.from({ length: count }, (_, index) => items[(start + index) % items.length])
}

function fullName(user?: ProfileShowcaseUser | null) {
  const name = `${user?.first_name || ''} ${user?.last_name || ''}`.trim()
  return name || 'студента'
}

export function buildProfileShowcase(user?: ProfileShowcaseUser | null): ProfileShowcase {
  const seed = seedFromUser(user)
  const name = fullName(user)
  const projectCount = 2 + (seed % 2)
  const certCount = 3
  const projects = takeRotated(projectPool, seed, projectCount).map((project, index) => ({
    ...project,
    id: index + 1,
  }))
  const certs = takeRotated(certPool, Math.floor(seed / 3), certCount).map((cert, index) => ({
    ...cert,
    id: index + 1,
  }))
  const skills = takeRotated(skillPool, Math.floor(seed / 5), 7).map((name, index) => ({
    id: index + 1,
    name,
    endorsements: 8 + ((seed + index * 7) % 18),
    endorsedByMe: (seed + index) % 3 === 0,
  }))
  const experiences = takeRotated(experiencePool, Math.floor(seed / 7), 4).map((item, index) => ({
    ...item,
    id: index + 1,
  }))

  return {
    bio: `Профиль ${name} в EduAI: проекты, навыки, сертификаты и учебный путь собраны как демонстрационная витрина развития.`,
    projects,
    certs,
    skills,
    experiences,
    documents: [
      {
        name: `Portfolio_${name.replace(/[^\p{L}\p{N}]+/gu, '_') || 'EduAI'}.pdf`,
        type: 'application/pdf',
        url: 'data:text/plain;charset=utf-8,EduAI%20demo%20portfolio',
      },
      {
        name: 'Recommendation_DigitalHub.pdf',
        type: 'application/pdf',
        url: 'data:text/plain;charset=utf-8,Internship%20recommendation%20demo',
      },
    ],
  }
}
