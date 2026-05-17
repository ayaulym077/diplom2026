import { Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import GalaxyBackground from '@/components/ui/GalaxyBackground'

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-black overflow-hidden flex items-center justify-center relative">
      <GalaxyBackground />

      {/* --- FOREGROUND: FULLY TRANSPARENT CARD --- */}
      <div className="w-full max-w-md relative z-20 px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="relative"
        >
          {/* Logo above the card */}
          <div className="flex flex-col items-center justify-center mb-8 relative group">
            <div className="absolute inset-0 bg-white/5 blur-[50px] rounded-full scale-150 z-[-1] transition-all duration-700 group-hover:bg-white/10" />
            <motion.div
              className="w-16 h-16 rounded-2xl bg-white/5 backdrop-blur-xl flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.05)] mb-4 border border-white/10"
              animate={{ boxShadow: ['0 0 20px rgba(255,255,255,0.05)', '0 0 35px rgba(255,255,255,0.15)', '0 0 20px rgba(255,255,255,0.05)'] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            >
              <svg className="w-8 h-8 text-white/90 drop-shadow-lg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </motion.div>
            <span className="text-3xl font-display font-light text-white tracking-widest drop-shadow-md">
              EDU<span className="font-bold text-white/90">AI</span>
            </span>
          </div>

          {/* Fully Transparent Container */}
          <div className="bg-transparent p-4 sm:p-8 relative overflow-hidden">
            <div className="relative z-10 text-white">
              <Outlet />
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
