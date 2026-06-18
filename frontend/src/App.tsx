import { Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

// Layouts
import AuthLayout from '@/layouts/AuthLayout'
import DashboardLayout from '@/layouts/DashboardLayout'
import LandingPage from '@/pages/LandingPage'

// Auth Pages
import LoginPage from '@/pages/auth/LoginPage'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'

// Dashboard Pages
import DashboardPage from '@/pages/dashboard/DashboardPage'
import ProfilePage from '@/pages/profile/ProfilePage'
import UserProfilePage from '@/pages/profile/UserProfilePage'

// AI Pages
import AIAnalysisPage from '@/pages/ai/AIAnalysisPage'
import AIChatPage from '@/pages/ai/AIChatPage'
import IndividualPlanPage from '@/pages/ai/IndividualPlanPage'
import NextLevelMonitorPage from '@/pages/ai/NextLevelMonitorPage'

// Education Pages
import SchedulePage from '@/pages/education/SchedulePage'
import GradesPage from '@/pages/education/GradesPage'
import CoursesPage from '@/pages/education/CoursesPage'
import AttendancePage from '@/pages/education/AttendancePage'

// Social Pages
import ChatPage from '@/pages/social/ChatPage'
import PostsPage from '@/pages/social/PostsPage'
import NewsPage from '@/pages/social/NewsPage'

// Groups & Faculty
import GroupsPage from '@/pages/groups/GroupsPage'
import GroupDetailPage from '@/pages/groups/GroupDetailPage'
import FacultiesPage from '@/pages/faculties/FacultiesPage'

// Bonuses & Achievements
import BonusesPage from '@/pages/bonuses/BonusesPage'
import AchievementsPage from '@/pages/achievements/AchievementsPage'
import QuizPage from '@/pages/quizzes/QuizPage'

// Smart Learning Pages
import {
  SmartDashboardPage,
  CognitivePage,
  KnowledgeGraphPage,
  SpacedRepetitionPage,
  EarlyWarningPage,
  WhatIfSimulatorPage,
  ExplainableRecsPage,
  PeerMatchingPage,
  TelegramSettingsPage,
  AntiProcrastinationPage,
  DynamicDifficultyPage,
} from '@/pages/smart'

// Teacher Pages
import TeacherGroupsPage from '@/pages/teacher/TeacherGroupsPage'
import TeacherAttendancePage from '@/pages/teacher/TeacherAttendancePage'
import TeacherGradesPage from '@/pages/teacher/TeacherGradesPage'
import TeacherStudentsPage from '@/pages/teacher/TeacherStudentsPage'
import TeacherSubjectsPage from '@/pages/teacher/TeacherSubjectsPage'
import StudentProfilePage from '@/pages/teacher/StudentProfilePage'

// Admin Pages
import AdminDashboardPage from '@/pages/admin/AdminDashboardPage'
import UsersManagementPage from '@/pages/admin/UsersManagementPage'
import APIKeysPage from '@/pages/admin/APIKeysPage'
import SystemSettingsPage from '@/pages/admin/SystemSettingsPage'
import ReportsPage from '@/pages/admin/ReportsPage'
import AdminFacultiesPage from '@/pages/admin/AdminFacultiesPage'
import GradingOversightPage from '@/pages/admin/GradingOversightPage'
import AdminUserProfilePage from '@/pages/admin/AdminUserProfilePage'
import AdminDatabasePage from '@/pages/admin/AdminDatabasePage'
import AdminSubjectsPage from '@/pages/admin/AdminSubjectsPage'

import RotatingStarsBackground from '@/components/ui/RotatingStarsBackground'
import ClientActivityTracker from '@/components/analytics/ClientActivityTracker'

// Protected Route Component
function ProtectedRoute({ children, roles }: { children: React.ReactNode, roles?: string[] }) {
  const { isAuthenticated, user } = useAuthStore()

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace />
  }

  if (roles && user && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

// Public Route (redirect if authenticated)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

function CatchAllRoute() {
  const { isAuthenticated } = useAuthStore()

  return <Navigate to={isAuthenticated ? '/dashboard' : '/'} replace />
}

export default function App() {
  return (
    <>
      <RotatingStarsBackground />
      <ClientActivityTracker />
      <Routes>
        <Route path="/" element={<LandingPage />} />

        {/* Auth Routes */}
        <Route path="/auth" element={
          <PublicRoute>
            <AuthLayout />
          </PublicRoute>
        }>
          <Route index element={<Navigate to="/auth/login" replace />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<Navigate to="/auth/login" replace />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Dashboard Routes */}
        <Route element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }>
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="users/:id" element={<UserProfilePage />} />

          {/* AI Routes */}
          <Route path="ai">
            <Route path="analysis" element={<AIAnalysisPage />} />
            <Route path="chat" element={<AIChatPage />} />
            <Route path="plan" element={<IndividualPlanPage />} />
          </Route>

          {/* Education Routes */}
          <Route path="education">
            <Route path="schedule" element={<SchedulePage />} />
            <Route path="grades" element={<GradesPage />} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="attendance" element={<AttendancePage />} />
          </Route>

          {/* Social Routes */}
          <Route path="social">
            <Route path="chat" element={<ChatPage />} />
            <Route path="posts" element={<PostsPage />} />
            <Route path="news" element={<NewsPage />} />
          </Route>

          {/* Groups & Faculties */}
          <Route path="groups" element={<GroupsPage />} />
          <Route path="groups/:id" element={<GroupDetailPage />} />
          <Route path="faculties" element={<FacultiesPage />} />

          {/* Bonuses & Achievements */}
          <Route path="bonuses" element={<BonusesPage />} />
          <Route path="achievements" element={<AchievementsPage />} />
          <Route path="quizzes" element={<QuizPage />} />

          {/* Smart Learning Routes */}
          <Route path="smart">
            <Route index element={<SmartDashboardPage />} />
            <Route path="cognitive" element={<CognitivePage />} />
            <Route path="graph" element={<KnowledgeGraphPage />} />
            <Route path="repetition" element={<SpacedRepetitionPage />} />
            <Route path="warnings" element={<EarlyWarningPage />} />
            <Route path="simulator" element={<WhatIfSimulatorPage />} />
            <Route path="recommendations" element={<ExplainableRecsPage />} />
            <Route path="peers" element={<PeerMatchingPage />} />
            <Route path="telegram" element={<TelegramSettingsPage />} />
            <Route path="streaks" element={<AntiProcrastinationPage />} />
            <Route path="difficulty" element={<DynamicDifficultyPage />} />
          </Route>

          {/* Teacher Routes */}
          <Route path="teacher" element={
            <ProtectedRoute roles={['teacher', 'curator', 'dean', 'department_head']}>
              <Outlet />
            </ProtectedRoute>
          }>
            <Route path="groups" element={<TeacherGroupsPage />} />
            <Route path="attendance" element={<TeacherAttendancePage />} />
            <Route path="grades" element={<TeacherGradesPage />} />
            <Route path="students" element={<TeacherStudentsPage />} />
            <Route path="students/:studentId" element={<StudentProfilePage />} />
            <Route path="subjects" element={<TeacherSubjectsPage />} />
            <Route path="next-level" element={<NextLevelMonitorPage scope="teacher" />} />
          </Route>

          {/* Admin Routes */}
          <Route path="admin" element={
            <ProtectedRoute roles={['admin', 'super_admin', 'it_specialist']}>
              <Outlet />
            </ProtectedRoute>
          }>
            <Route index element={<AdminDashboardPage />} />
            <Route path="users" element={<UsersManagementPage />} />
            <Route path="api-keys" element={<APIKeysPage />} />
            <Route path="settings" element={<SystemSettingsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="faculties" element={<AdminFacultiesPage />} />
            <Route path="grades" element={<GradingOversightPage />} />
            <Route path="users/:id/profile" element={<AdminUserProfilePage />} />
            <Route path="database" element={<AdminDatabasePage />} />
            <Route path="subjects" element={<AdminSubjectsPage />} />
            <Route path="next-level" element={<NextLevelMonitorPage scope="admin" />} />
          </Route>
        </Route>

        {/* 404 */}
        <Route path="*" element={<CatchAllRoute />} />
      </Routes>
    </>
  )
}

