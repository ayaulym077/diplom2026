import { Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import GalaxyBackground from '@/components/ui/GalaxyBackground'
import { EduAIMark, EduAIWordmark } from '@/components/ui'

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
          <div className="flex flex-col items-center justify-center mb-8 relative group">
            <div className="absolute inset-0 bg-cyan-400/8 blur-[42px] rounded-full scale-125 z-[-1] transition-all duration-700 group-hover:bg-cyan-400/12" />
            <motion.div
              className="mb-4 flex h-20 w-20 items-center justify-center"
              animate={{ opacity: [0.92, 1, 0.92] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <EduAIMark className="h-20 w-20" animated />
            </motion.div>
            <EduAIWordmark className="items-center text-[14px] drop-shadow-md" />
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
