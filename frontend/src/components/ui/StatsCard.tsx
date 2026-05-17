import { motion } from 'framer-motion'
import { ArrowUpIcon, ArrowDownIcon } from '@heroicons/react/24/solid'

interface StatsCardProps {
  title: string
  value: string | number
  subtitle?: string
  change?: number
  changeLabel?: string
  icon?: React.ReactNode
  iconColor?: 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'danger'
  trend?: 'up' | 'down' | 'neutral'
}

const iconColors = {
  primary: 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400',
  secondary: 'bg-secondary-100 dark:bg-secondary-900/30 text-secondary-600 dark:text-secondary-400',
  accent: 'bg-accent-100 dark:bg-accent-900/30 text-accent-600 dark:text-accent-400',
  success: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400',
  warning: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400',
  danger: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
}

export default function StatsCard({
  title,
  value,
  subtitle,
  change,
  changeLabel,
  icon,
  iconColor = 'primary',
  trend,
}: StatsCardProps) {
  const isPositive = trend === 'up' || (change !== undefined && change > 0)
  const isNegative = trend === 'down' || (change !== undefined && change < 0)

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden bg-white dark:bg-white/5 backdrop-blur-2xl p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-gray-100 dark:border-white/10 shadow-sm hover:shadow-2xl hover:border-primary-100 dark:hover:border-primary-500/30 hover:-translate-y-1 transition-all duration-300 group"
    >
      <div className="flex items-start justify-between relative z-10">
        <div className="flex-1">
          <p className="text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            {title}
          </p>
          <p className="mt-1 sm:mt-2 text-2xl sm:text-4xl font-display font-bold text-gray-900 dark:text-white tracking-tight">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-black dark:text-gray-400">{subtitle}</p>
          )}

          {(change !== undefined || changeLabel) && (
            <div className="mt-2 flex items-center gap-1.5">
              {change !== undefined && (
                <span
                  className={`inline-flex items-center text-sm font-medium ${isPositive
                    ? 'text-green-600 dark:text-green-400'
                    : isNegative
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-black dark:text-gray-400'
                    }`}
                >
                  {isPositive && <ArrowUpIcon className="w-4 h-4 mr-0.5" />}
                  {isNegative && <ArrowDownIcon className="w-4 h-4 mr-0.5" />}
                  {Math.abs(change)}%
                </span>
              )}
              {changeLabel && (
                <span className="text-sm text-black dark:text-gray-400">
                  {changeLabel}
                </span>
              )}
            </div>
          )}
        </div>

        {icon && (
          <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center ${iconColors[iconColor]}`}>
            {icon}
          </div>
        )}
      </div>
    </motion.div>
  )
}

// Mini Stats Card
interface MiniStatsCardProps {
  label: string
  value: string | number
  icon?: React.ReactNode
  color?: 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'danger'
}

export function MiniStatsCard({ label, value, icon, color = 'primary' }: MiniStatsCardProps) {
  const colors = {
    primary: 'from-primary-500 to-primary-600',
    secondary: 'from-secondary-500 to-secondary-600',
    accent: 'from-accent-500 to-accent-600',
    success: 'from-green-500 to-green-600',
    warning: 'from-yellow-500 to-yellow-600',
    danger: 'from-red-500 to-red-600',
  }

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${colors[color]} rounded-3xl p-5 text-white shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 cursor-pointer border border-white/20 dark:border-white/10 group`}>
      <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors duration-300" />
      <div className="flex items-center justify-between relative z-10">
        <div>
          <p className="text-sm text-white/80">{label}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
        </div>
        {icon && (
          <div className="w-10 h-10 bg-white/20 dark:bg-black/20 rounded-lg flex items-center justify-center backdrop-blur-sm">
            {icon}
          </div>
        )}
      </div>
    </div>
  )
}
