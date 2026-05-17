import api from './api'
import type {
  AIAnalysis,
  AIChat,
  AIMessage,
  IndividualPlan,
  SpecializationAITool
} from '@/types'

export interface AnalyzeStudentRequest {
  student_id: number
  analysis_type?: 'performance' | 'behavior' | 'recommendation'
  period?: string
}

export interface AnalyzeGroupRequest {
  group_id: number
  analysis_type?: 'performance' | 'attendance' | 'comparison'
}

export interface GeneratePlanRequest {
  student_id: number
  focus_areas?: string[]
  duration_weeks?: number
}

export interface ChatMessageRequest {
  chat_id?: number
  message: string
  tool_id?: number
}

export const aiService = {
  // Analyze student performance
  async analyzeStudent(request: AnalyzeStudentRequest): Promise<AIAnalysis> {
    return api.post<AIAnalysis>('/ai/analyze', request)
  },

  // Analyze group performance
  async analyzeGroup(request: AnalyzeGroupRequest): Promise<AIAnalysis> {
    return api.post<AIAnalysis>('/ai/analyze/group', request)
  },

  // Generate individual learning plan
  async generatePlan(request: GeneratePlanRequest): Promise<IndividualPlan> {
    return api.post<IndividualPlan>('/ai/plan/generate', request)
  },

  // Get student's individual plans
  async getPlans(studentId?: number): Promise<IndividualPlan[]> {
    const params = studentId ? { student_id: studentId } : {}
    return api.get<IndividualPlan[]>('/ai/plans', params)
  },

  // Get specific plan
  async getPlan(planId: number): Promise<IndividualPlan> {
    return api.get<IndividualPlan>(`/ai/plans/${planId}`)
  },

  // Update plan step status
  async updatePlanStep(
    planId: number,
    stepId: number,
    status: 'pending' | 'in_progress' | 'completed' | 'skipped'
  ): Promise<void> {
    return api.patch(`/ai/plans/${planId}/steps/${stepId}`, { status })
  },

  // Get AI chats
  async getChats(): Promise<AIChat[]> {
    return api.get<AIChat[]>('/ai/chats')
  },

  // Get specific chat with messages
  async getChat(chatId: number): Promise<AIChat> {
    return api.get<AIChat>(`/ai/chats/${chatId}`)
  },

  // Create new chat
  async createChat(title?: string): Promise<AIChat> {
    return api.post<AIChat>('/ai/chats', { title })
  },

  // Send message to AI - creates chat if needed, then sends message
  async sendMessage(request: ChatMessageRequest): Promise<AIMessage & { chat_id?: number }> {
    let chatId = request.chat_id

    // If no chat_id, create a new chat first
    if (!chatId) {
      const newChat = await aiService.createChat('Новый чат')
      chatId = newChat.id
    }

    try {
      const result = await api.post<AIMessage>(`/ai/chats/${chatId}/messages`, {
        content: request.message,
      })
      return { ...result, chat_id: chatId }
    } catch (err) {
      // Chat was created but message send failed — still return chatId so UI can track it
      throw Object.assign(err as Error, { chat_id: chatId })
    }
  },

  // Stream AI response (for real-time)
  streamMessage(
    request: ChatMessageRequest,
    onChunk: (chunk: string) => void,
    onDone: () => void,
    onError: (error: Error) => void
  ): AbortController {
    const controller = new AbortController()

    fetch('/api/ai/chats/message/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${JSON.parse(localStorage.getItem('auth-storage') || '{}')?.state?.accessToken || ''}`,
      },
      body: JSON.stringify(request),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('Stream request failed')
        }

        const reader = response.body?.getReader()
        if (!reader) {
          throw new Error('No reader available')
        }

        const decoder = new TextDecoder()

        while (true) {
          const { done, value } = await reader.read()
          if (done) {
            onDone()
            break
          }

          const chunk = decoder.decode(value, { stream: true })
          onChunk(chunk)
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          onError(error)
        }
      })

    return controller
  },

  // Delete chat
  async deleteChat(chatId: number): Promise<void> {
    return api.delete(`/ai/chats/${chatId}`)
  },

  // Get specialization AI tools
  async getTools(specializationId?: number): Promise<SpecializationAITool[]> {
    const params = specializationId ? { specialization_id: specializationId } : {}
    return api.get<SpecializationAITool[]>('/ai/tools', params)
  },

  // Use specialization tool
  async useTool(toolId: number, input: Record<string, unknown>): Promise<unknown> {
    return api.post(`/ai/tools/${toolId}/use`, { input })
  },

  // Get AI analysis history
  async getAnalysisHistory(
    studentId?: number,
    limit?: number
  ): Promise<AIAnalysis[]> {
    return api.get<AIAnalysis[]>('/ai/analysis/history', {
      student_id: studentId,
      limit
    })
  },

  // Generate recommendations
  async generateRecommendations(studentId: number): Promise<string[]> {
    return api.post<string[]>('/ai/recommendations', { student_id: studentId })
  },

  // Analyze document (for document-based AI tools)
  async analyzeDocument(toolId: number, file: File): Promise<unknown> {
    const formData = new FormData()
    formData.append('file', file)
    return api.upload(`/ai/tools/${toolId}/analyze-document`, formData)
  },

  // Code analysis (for IT students)
  async analyzeCode(
    code: string,
    language: string,
    analysisType: 'review' | 'optimize' | 'debug' | 'explain'
  ): Promise<{ analysis: string; suggestions: string[] }> {
    return api.post('/ai/tools/code/analyze', {
      code,
      language,
      analysis_type: analysisType
    })
  },

  // Medical image analysis (for medical students)
  async analyzeMedicalImage(
    file: File,
    imageType: 'xray' | 'mri' | 'ct' | 'ultrasound'
  ): Promise<{ findings: string; recommendations: string[] }> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('image_type', imageType)
    return api.upload('/ai/tools/medical/analyze', formData)
  },

  // Budget analysis (for economics students)
  async analyzeBudget(
    data: Record<string, number>[],
    analysisType: 'forecast' | 'optimize' | 'compare'
  ): Promise<{ analysis: string; charts: unknown[] }> {
    return api.post('/ai/tools/budget/analyze', { data, analysis_type: analysisType })
  },
}

export default aiService
