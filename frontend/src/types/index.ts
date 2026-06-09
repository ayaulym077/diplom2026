// User types
export type UserRole = 
  | 'student' 
  | 'teacher' 
  | 'curator' 
  | 'dean' 
  | 'department_head' 
  | 'admin' 
  | 'super_admin'
  | 'it_specialist' 
  | 'media_specialist'

export const ADMIN_ROLES: UserRole[] = ['admin', 'super_admin', 'it_specialist']
export const TEACHER_ROLES: UserRole[] = ['teacher', 'curator', 'dean', 'department_head']
export const STUDENT_ROLES: UserRole[] = ['student']

export function isAdminRole(role?: string): boolean {
  return ADMIN_ROLES.includes(role as UserRole)
}
export function isTeacherRole(role?: string): boolean {
  return TEACHER_ROLES.includes(role as UserRole)
}
export function isStudentRole(role?: string): boolean {
  return role === 'student'
}

export const ROLE_LABELS: Record<string, string> = {
  student: 'Студент',
  teacher: 'Преподаватель',
  curator: 'Куратор',
  dean: 'Декан',
  department_head: 'Зав. кафедрой',
  admin: 'Администратор',
  super_admin: 'Суперадмин',
  it_specialist: 'IT-специалист',
  media_specialist: 'Медиа-специалист',
}

export interface User {
  id: number
  email: string
  phone?: string
  iin?: string
  first_name: string
  last_name: string
  middle_name?: string
  role: UserRole
  avatar_url?: string | null
  banner_url?: string | null
  is_active: boolean
  is_verified: boolean
  created_at: string
  updated_at: string
  student_profile?: StudentProfile
  teacher_profile?: TeacherProfile
}

export interface StudentProfile {
  id: number
  user_id: number
  group_id: number
  student_id: string
  enrollment_date: string
  graduation_date?: string
  scholarship: boolean
  gpa: number
  group?: Group
}

export interface TeacherProfile {
  id: number
  user_id: number
  department_id: number
  position: string
  academic_degree?: string
  hire_date: string
  department?: Department
}

// Education types
export interface Faculty {
  id: number
  name: string
  code: string
  description?: string
  dean_id?: number
  departments?: Department[]
}

export interface Department {
  id: number
  name: string
  code: string
  faculty_id: number
  head_id?: number
  faculty?: Faculty
  specializations?: Specialization[]
}

export interface Specialization {
  id: number
  name: string
  code: string
  department_id: number
  duration_years: number
  description?: string
  department?: Department
  ai_tools?: SpecializationAITool[]
}

export interface Group {
  id: number
  name: string
  code: string
  specialization_id: number
  year: number
  curator_id?: number
  specialization?: Specialization
  students_count?: number
}

export interface Subject {
  id: number
  name: string
  code: string
  credits: number
  semester: number
  specialization_id: number
  teacher_id?: number
  description?: string
}

export interface Grade {
  id: number
  student_id: number
  subject_id: number
  grade: number
  grade_type: 'exam' | 'midterm' | 'assignment' | 'attendance' | 'project'
  date: string
  comment?: string
  subject?: Subject
}

export interface Schedule {
  id: number
  subject_id: number
  group_id: number
  teacher_id: number
  day_of_week: number
  start_time: string
  end_time: string
  room: string
  type: 'lecture' | 'seminar' | 'lab' | 'practice'
  subject?: Subject
  teacher?: User
}

export interface Attendance {
  id: number
  student_id: number
  schedule_id: number
  date: string
  status: 'present' | 'absent' | 'late' | 'excused'
  schedule?: Schedule
}

// AI types
export interface IndividualPlan {
  id: number
  student_id: number
  created_at: string
  updated_at: string
  status: 'active' | 'completed' | 'paused'
  ai_analysis?: string
  steps?: PlanStep[]
}

export interface PlanStep {
  id: number
  plan_id: number
  title: string
  description: string
  deadline: string
  status: 'pending' | 'in_progress' | 'completed' | 'skipped'
  priority: 'low' | 'medium' | 'high'
  resources?: string[]
  order: number
}

export interface AIAnalysis {
  id: number
  student_id: number
  analysis_type: 'performance' | 'behavior' | 'recommendation'
  content: string
  created_at: string
  metadata?: Record<string, unknown>
}

export interface AIChat {
  id: number
  user_id: number
  title: string
  created_at: string
  updated_at: string
  messages?: AIMessage[]
}

export interface AIMessage {
  id: number
  chat_id: number
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface SpecializationAITool {
  id: number
  specialization_id: number
  name: string
  description: string
  tool_type: string
  icon: string
  is_active: boolean
}

// External courses
export interface ExternalCourse {
  id: number
  title: string
  platform: string
  url: string
  description?: string
  duration_hours: number
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  topics?: string[]
}

export interface CourseProgress {
  id: number
  student_id: number
  course_id: number
  progress_percent: number
  started_at: string
  completed_at?: string
  course?: ExternalCourse
}

// Bonuses & Achievements
export interface Bonus {
  id: number
  name: string
  description: string
  points_cost: number
  category: string
  icon: string
  is_active: boolean
}

export interface Achievement {
  id: number
  name: string
  description: string
  icon: string
  points_reward: number
  requirement_type: string
  requirement_value: number
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
}

export interface StudentPoints {
  id: number
  student_id: number
  total_points: number
  current_points: number
  level: number
}

export interface PointsTransaction {
  id: number
  student_id: number
  amount: number
  type: 'earned' | 'spent'
  reason: string
  created_at: string
}

// Communication types
export interface Chat {
  id: number
  name?: string
  type: 'private' | 'group' | 'channel'
  created_at: string
  participants?: User[]
  last_message?: Message
}

export interface Message {
  id: number
  chat_id: number
  sender_id: number
  content: string
  type: 'text' | 'image' | 'file' | 'voice'
  created_at: string
  is_read: boolean
  sender?: User
}

export interface Post {
  id: number
  author_id: number
  content: string
  type: 'post' | 'news' | 'announcement'
  visibility: 'public' | 'faculty' | 'group' | 'private'
  created_at: string
  updated_at: string
  likes_count: number
  comments_count: number
  author?: User
  comments?: Comment[]
}

export interface Comment {
  id: number
  post_id: number
  author_id: number
  content: string
  created_at: string
  author?: User
}

// Notifications
export interface Notification {
  id: number
  user_id: number
  title: string
  content: string
  type: 'info' | 'warning' | 'success' | 'error'
  is_read: boolean
  created_at: string
  link?: string
}

// API Response types
export interface ApiResponse<T> {
  data: T
  message?: string
  success: boolean
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  per_page: number
  pages: number
}

// Auth types
export interface LoginRequest {
  iin?: string
  email?: string
  phone?: string
  password: string
}

export interface LoginResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

export interface RegisterRequest {
  email: string
  phone: string
  iin: string
  password: string
  first_name: string
  last_name: string
  middle_name?: string
  role: UserRole
}

// Dashboard stats
export interface DashboardStats {
  total_students: number
  total_teachers: number
  total_groups: number
  active_courses: number
  average_gpa: number
  attendance_rate: number
  ai_analyses_today: number
  pending_tasks: number
}

export interface StudentDashboardStats {
  gpa: number
  attendance_rate: number
  completed_courses: number
  total_points: number
  level: number
  rank_in_group: number
  upcoming_deadlines: number
  unread_messages: number
}
