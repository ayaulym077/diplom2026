import { Outlet } from 'react-router-dom'
import Header from '@/components/layout/Header'
import FloatingNav from '@/components/layout/FloatingNav'
import MobileBottomNav from '@/components/layout/MobileBottomNav'
import VoiceAssistant from '@/components/VoiceAssistant/VoiceAssistant'
import PersistentChatDock from '@/components/layout/PersistentChatDock'
import StudentRiskAlert from '@/components/layout/StudentRiskAlert'

export default function DashboardLayout() {
  return (
    <div className="min-h-screen transition-colors duration-300">
      {/* Desktop Floating Navigation */}
      <FloatingNav />

      {/* Main content */}
      <div className="w-full relative">
        {/* Header - Transparent floating top bar */}
        <Header />
        <StudentRiskAlert />

        {/* Page content */}
        <main className="pt-24 px-4 pb-20 lg:pb-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />

      {/* Persistent quick chat access */}
      <PersistentChatDock />

      {/* ARIA — Voice Assistant powered by Gemini 2.0 Live */}
      <VoiceAssistant />
    </div>
  )
}
