import api from '@/services/api'

export interface NextLevelRisk {
  score: number
  level: 'ok' | 'warning' | 'critical'
  signals: Record<string, number>
  recommendations: string[]
}

export interface NextLevelTopic {
  subject_id?: number | null
  subject: string
  topic_id?: number | null
  topic: string
  average: number
  count?: number
  trend?: number
  errors?: number
  weeks?: number[]
}

export interface NextLevelOverview {
  risk: NextLevelRisk
  error_map: {
    weak_topics: NextLevelTopic[]
    timeline: Array<{ week?: number | null; score: number; subject: string; topic: string; reason: string }>
    clusters: Array<{ subject: string; count: number; avg: number; topics: string[]; fix: string }>
    visual_steps?: Array<{ index: number; subject: string; topic: string; score: number; height: number; severity: string; fall_reason: string }>
  }
  digital_twin: {
    current_forecast: number
    improved_forecast: number
    gap: number
    energy_peak: string
    study_style: string
    confidence: number
    student_progress?: number
    twin_progress?: number
    daily_tracks?: Array<{ day: string; student: number; twin: number; task: string }>
  }
  panic: {
    active: boolean
    trigger_count: number
    reason: string
    topic?: string | null
    next_action: string
  }
  primary_topic: NextLevelTopic
  modules: Array<{ id: string; title: string; status: string; count: number }>
}

export interface PanicModeResponse {
  session_id?: number
  active: boolean
  urgency: string
  topic: string
  subject?: string | null
  questions: string[]
  mode: string[]
  answers?: Array<{ question: string; answer: string }>
  feedback?: {
    understanding?: number
    gaps?: string[]
    action_plan?: string[]
    memory_note?: string
  } | null
  context?: Record<string, unknown>
  status?: string
}

export interface BossBattleSession {
  id: number
  topic: string
  subject?: string | null
  hp: number
  score: number
  status: 'active' | 'won' | 'lost'
  current_index: number
  total: number
  completed: boolean
  question?: {
    index: number
    prompt: string
    options: string[]
    difficulty: string
  } | null
  game_map?: {
    boss: { name: string; hp: number; max_hp: number }
    map_title: string
    current_node_id?: string | null
    completed_nodes: string[]
    nodes: Array<{
      id: string
      kind: 'fragment' | 'quiz' | 'draw'
      title: string
      prompt: string
      expected?: string
      options?: string[]
      correct_index?: number
      x: number
      y: number
      damage: number
      status?: string
    }>
  } | null
  last_result?: {
    correct: boolean
    correct_index?: number
    explanation: string
    node_id?: string
  }
}

export interface DebateSession {
  id: number
  topic: string
  subject?: string | null
  status: 'active' | 'completed'
  score: number
  feedback?: string | null
  questions: string[]
  answers: Array<{ question_index: number; answer: string; answered_at: string }>
  next_question?: string | null
  progress: { answered: number; total: number }
}

export interface SOSResponse {
  risk: NextLevelRisk
  weak_topics: NextLevelTopic[]
  recovery_plan: Array<{ day: number; stage: string; task: string; subject?: string; duration_min: number; risk_level: string }>
}

export interface StaffNextLevelOverview {
  summary: {
    students: number
    critical: number
    warning: number
    avg_risk: number
  }
  students: Array<{
    user_id: number
    student_profile_id: number
    name: string
    group?: string | null
    gpa: number
    risk: NextLevelRisk
    primary_topic: NextLevelTopic
    forecast: NextLevelOverview['digital_twin']
    weak_count: number
  }>
}

export interface IndependentWorkItem {
  id: number
  assignment_id?: number | null
  title: string
  work_type: string
  week_number?: number | null
  subject_id?: number | null
  subject_name?: string | null
  student?: { id: number; name: string } | null
  original_filename?: string | null
  ai_score?: number | null
  ai_feedback?: {
    score?: number | null
    summary?: string
    strengths?: string[]
    issues?: string[]
    recommendations?: string[]
    risk_impact?: string
  } | null
  teacher_score?: number | null
  teacher_comment?: string | null
  status: string
  created_at?: string | null
}

export interface IndependentWorkAssignment {
  id: number
  title: string
  work_type: string
  week_number: number
  instructions?: string | null
  status: string
  group_id: number
  group_name?: string | null
  subject_id: number
  subject_name?: string | null
  teacher_name?: string | null
  opens_at?: string | null
  due_at?: string | null
  created_at?: string | null
  submission?: IndependentWorkItem | null
  submissions?: IndependentWorkItem[]
  submitted_count?: number
  students_count?: number
  missing_count?: number
}

export interface BehaviorEventPayload {
  event_type: string
  source?: string
  page_url?: string
  subject_id?: number | null
  topic_id?: number | null
  plan_id?: number | null
  step_id?: number | null
  session_id?: string
  value_float?: number | null
  metadata?: Record<string, unknown>
}

export const nextLevelAIService = {
  overview: () => api.get<NextLevelOverview>('/next-level/student/overview'),

  recordEvents: (events: BehaviorEventPayload[]) =>
    api.post<{ saved: number }>('/next-level/events/batch', { events }),

  panicCheck: (payload: { topic?: string; subject?: string }) =>
    api.post<PanicModeResponse>('/next-level/panic/check', payload),

  answerPanic: (sessionId: number, answers: string[]) =>
    api.post<PanicModeResponse>(`/next-level/panic/${sessionId}/answer`, { answers }),

  startBoss: (payload: { topic: string; subject?: string }) =>
    api.post<BossBattleSession>('/next-level/boss/start', payload),

  answerBoss: (sessionId: number, answer_index: number) =>
    api.post<BossBattleSession>(`/next-level/boss/${sessionId}/answer`, { answer_index }),

  bossAction: (sessionId: number, payload: { node_id: string; answer_text?: string; answer_index?: number | null }) =>
    api.post<BossBattleSession>(`/next-level/boss/${sessionId}/action`, payload),

  startDebate: (payload: { topic: string; subject?: string; thesis: string }) =>
    api.post<DebateSession>('/next-level/debate/start', payload),

  answerDebate: (sessionId: number, answer: string) =>
    api.post<DebateSession>(`/next-level/debate/${sessionId}/answer`, { answer }),

  evaluateSOS: () => api.post<SOSResponse>('/next-level/sos/evaluate'),

  staffOverview: () => api.get<StaffNextLevelOverview>('/next-level/staff/overview'),

  adminOverview: () => api.get<StaffNextLevelOverview>('/next-level/admin/overview'),

  independentWorks: () => api.get<IndependentWorkItem[]>('/next-level/independent-work'),

  independentWorkAssignments: () => api.get<IndependentWorkAssignment[]>('/next-level/independent-work/assignments'),

  submitIndependentWorkText: (payload: { title: string; work_type: string; subject_id?: number | null; content_text: string; assignment_id?: number | null }) =>
    api.post<IndependentWorkItem>('/next-level/independent-work/text', payload),

  uploadIndependentWork: (formData: FormData) =>
    api.upload<IndependentWorkItem>('/next-level/independent-work/upload', formData),

  staffIndependentWorks: () => api.get<IndependentWorkItem[]>('/next-level/staff/independent-work'),

  staffIndependentWorkAssignments: () => api.get<IndependentWorkAssignment[]>('/next-level/staff/independent-work/assignments'),

  createIndependentWorkAssignment: (payload: { group_id: number; subject_id: number; work_type: string; title?: string; instructions?: string; due_at?: string }) =>
    api.post<IndependentWorkAssignment>('/next-level/staff/independent-work/assignments', payload),

  closeIndependentWorkAssignment: (assignmentId: number) =>
    api.post<IndependentWorkAssignment>(`/next-level/staff/independent-work/assignments/${assignmentId}/close`, {}),

  gradeIndependentWork: (workId: number, payload: { score?: number | null; comment?: string; status?: string }) =>
    api.post<IndependentWorkItem>(`/next-level/staff/independent-work/${workId}/grade`, payload),
}

export default nextLevelAIService
