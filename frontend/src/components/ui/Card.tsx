import { HTMLAttributes, forwardRef } from 'react'
import { motion, HTMLMotionProps } from 'framer-motion'

interface CardProps extends HTMLMotionProps<'div'> {
  variant?: 'default' | 'glass' | 'gradient' | 'bordered'
  hover?: boolean
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      children,
      variant = 'default',
      hover = false,
      padding = 'md',
      className = '',
      ...props
    },
    ref
  ) => {
    const baseStyles = 'rounded-2xl'

    const variants = {
      default: 'bg-white dark:bg-white/5 backdrop-blur-xl border-2 border-gray-200 dark:border-white/10 shadow-md hover:shadow-xl hover:border-gray-300 dark:hover:border-white/20 transition-all duration-300',
      glass: 'bg-white/80 dark:bg-white/5 backdrop-blur-2xl border border-white/40 dark:border-white/10 shadow-lg',
      gradient: 'bg-gradient-to-br from-slate-900 to-slate-800 border border-slate-700/50 shadow-2xl text-white',
      bordered: 'bg-transparent border-2 border-primary-500/20',
    }

    const paddings = {
      none: '',
      sm: 'p-4',
      md: 'p-6',
      lg: 'p-8',
    }

    const hoverStyles = hover
      ? 'transition-all duration-300 hover:shadow-md dark:hover:shadow-[0_0_15px_rgba(139,92,246,0.15)] hover:border-black dark:hover:border-primary-800 cursor-pointer'
      : ''

    return (
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className={`${baseStyles} ${variants[variant]} ${paddings[padding]} ${hoverStyles} ${className}`}
        {...props}
      >
        {children}
      </motion.div>
    )
  }
)

Card.displayName = 'Card'

// Card Header
interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  title?: string
  subtitle?: string
  action?: React.ReactNode
}

export function CardHeader({ title, subtitle, action, children, className = '', ...props }: CardHeaderProps) {
  return (
    <div className={`flex items-start justify-between mb-4 ${className}`} {...props}>
      <div>
        {title && (
          <h3 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">{title}</h3>
        )}
        {subtitle && (
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-0.5">{subtitle}</p>
        )}
        {children}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}

// Card Content
export function CardContent({ children, className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={className} {...props}>
      {children}
    </div>
  )
}

// Card Footer
export function CardFooter({ children, className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`mt-4 pt-4 border-t border-gray-100 dark:border-white/10 ${className}`} {...props}>
      {children}
    </div>
  )
}

export default Card
