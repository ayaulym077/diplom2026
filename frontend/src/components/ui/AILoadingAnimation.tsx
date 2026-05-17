import { motion } from 'framer-motion'
import { SparklesIcon } from '@heroicons/react/24/outline'

export default function AILoadingAnimation() {
  return (
    <div className="flex flex-col items-center justify-center p-8">
      <div className="relative w-24 h-24 mb-6">
        {/* Outer glowing ring */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 rounded-full border border-indigo-500/30 opacity-70"
          style={{ borderTopColor: 'transparent', borderBottomColor: 'transparent' }}
        />
        
        {/* Inner rotating ring (opposite direction) */}
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-2 rounded-full border-2 border-primary-500/50 opacity-80"
          style={{ borderLeftColor: 'transparent', borderRightColor: 'transparent' }}
        />
        
        {/* Core pulsating sphere */}
        <motion.div
          animate={{ scale: [0.8, 1.1, 0.8], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-6 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-500 shadow-[0_0_30px_rgba(168,85,247,0.6)] flex items-center justify-center"
        >
          <SparklesIcon className="w-5 h-5 text-white animate-pulse" />
        </motion.div>

        {/* Floating particles */}
        {[...Array(4)].map((_, i) => (
          <motion.div
            key={i}
            animate={{
              y: [0, -15, 0],
              x: [0, (i % 2 === 0 ? 10 : -10), 0],
              opacity: [0, 1, 0],
              scale: [0.5, 1, 0.5],
            }}
            transition={{
              duration: 2 + i * 0.5,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: i * 0.2,
            }}
            className="absolute top-1/2 left-1/2 w-1.5 h-1.5 bg-blue-400 rounded-full shadow-[0_0_8px_rgba(96,165,250,0.8)]"
            style={{
              marginLeft: -3,
              marginTop: -3,
              transformOrigin: `${(i % 2 === 0 ? 1 : -1) * 30}px ${(i < 2 ? 1 : -1) * 30}px`,
            }}
          />
        ))}
      </div>
    </div>
  )
}
