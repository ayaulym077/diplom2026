import api from './api'

export const smartService = {
  // ===== Cognitive State =====
  recordEvent(event: { event_type: string; page_url?: string; metadata?: Record<string, any> }) {
    return api.post('/smart/cognitive/event', event)
  },
  getCognitiveState() {
    return api.get<{
      state: string; confidence: number; recommendation: string
      metrics: Record<string, any>
    }>('/smart/cognitive/state')
  },

  // ===== Knowledge Graph =====
  getKnowledgeGraph(subjectId?: number) {
    const params = subjectId ? { subject_id: subjectId } : {}
    return api.get<{
      nodes: Array<{ id: number; title: string; description: string; difficulty: number; estimated_hours: number; category: string; x: number; y: number; mastery: number; color: string; times_reviewed: number }>
      edges: Array<{ id: number; from: number; to: number; type: string }>
    }>('/smart/knowledge-graph', params)
  },
  checkPrerequisites(nodeId: number) {
    return api.get<{ ready: boolean; missing: Array<{ id: number; title: string; current_mastery: number; required_mastery: number }>; message: string }>(`/smart/knowledge-graph/prerequisites/${nodeId}`)
  },
  seedDemoGraph() {
    return api.post('/smart/knowledge-graph/seed-demo')
  },

  // ===== Spaced Repetition =====
  getDueCards(limit = 20) {
    return api.get<Array<{ id: number; question: string; answer: string; interval_days: number; repetition_number: number; streak: number; total_reviews: number; node_id?: number }>>('/smart/repetition/cards', { limit })
  },
  createCard(data: { question: string; answer: string; node_id?: number }) {
    return api.post('/smart/repetition/cards', data)
  },
  reviewCard(cardId: number, quality: number) {
    return api.post<{ next_review: string; interval_days: number; easiness_factor: number; streak: number; message: string }>(`/smart/repetition/cards/${cardId}/review`, { quality })
  },
  getRepetitionStats() {
    return api.get<{ total_cards: number; due_today: number; due_this_week: number; mastered: number; avg_easiness: number; retention_rate: number }>('/smart/repetition/stats')
  },

  // ===== Early Warning =====
  analyzeRisk() {
    return api.get<{ overall_risk: number; risk_level: string; alerts: Array<Record<string, any>>; total_alerts: number; analyzed_at: string }>('/smart/warnings/analyze')
  },
  getAlerts(unreadOnly = false) {
    return api.get<Array<{ id: number; type: string; severity: string; title: string; description: string; recommendation?: string; risk_score: number; is_read: boolean; created_at: string }>>('/smart/warnings/alerts', { unread_only: unreadOnly })
  },

  // ===== Explainable Recommendations =====
  getExplainableRecommendations() {
    return api.get<Array<{ topic: string; topic_id?: number; current_mastery?: number; priority: string; why: string; why_now: string; if_skipped: string; action: string; estimated_time_min: number }>>('/smart/recommendations/explainable')
  },

  // ===== What-If Simulator =====
  runSimulation(data: { hours_per_day: number; days_until_exam: number; focus_topics?: number[] }) {
    return api.post<{
      projected_grade: number; current_average: number; topics_coverable: number; total_topics: number
      total_study_hours: number; risk_zones: Array<Record<string, any>>
      weekly_plan: Array<Record<string, any>>; confidence_level: number; message: string
    }>('/smart/simulator/what-if', data)
  },

  // ===== Peer Matching =====
  findPeerMatches(limit = 5) {
    return api.get<Array<{
      user_id: number; name: string; avatar_url?: string; compatibility_score: number
      complementary_topics: Array<Record<string, any>>; shared_weak_topics: number[]; reason: string
    }>>('/smart/peers/matches', { limit })
  },

  // ===== Anti-Procrastination =====
  getStreak() {
    return api.get<{
      current_streak: number; longest_streak: number; total_study_days: number
      micro_tasks_today: number; total_micro_tasks: number; streak_message: string
      next_milestone: { target: number; remaining: number; reward: string }
    }>('/smart/streak')
  },
  recordActivity() {
    return api.post('/smart/streak/activity')
  },
  getMicroTasks(limit = 5) {
    return api.get<Array<{
      id: number; title: string; description: string; type: string
      difficulty: number; minutes: number; points: number; completed: boolean
    }>>('/smart/micro-tasks', { limit })
  },
  completeMicroTask(taskId: number) {
    return api.post<{ completed: boolean; points_earned: number; message: string }>(`/smart/micro-tasks/${taskId}/complete`)
  },

  // ===== Dynamic Difficulty =====
  getDifficultyProfile() {
    return api.get<{
      current_difficulty: number; target_success_rate: number; recent_success_rate: number
      comfort_zone: { min: number; max: number }; tasks_completed: number; status: string
    }>('/smart/difficulty/profile')
  },
  recordDifficultyResult(data: { difficulty: number; correct: boolean; time_seconds?: number }) {
    return api.post<{ new_difficulty: number; success_rate: number; adjustment: string; message: string }>('/smart/difficulty/result', data)
  },

  // ===== Telegram =====
  bindTelegram(data: { telegram_chat_id: string; telegram_username?: string }) {
    return api.post('/smart/telegram/bind', data)
  },
  getTelegramBinding() {
    return api.get<Record<string, any>>('/smart/telegram/binding')
  },
  updateTelegramSettings(data: Record<string, any>) {
    return api.patch('/smart/telegram/settings', data)
  },
}

export default smartService
