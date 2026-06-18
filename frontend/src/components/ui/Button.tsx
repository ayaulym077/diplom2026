import { forwardRef, ButtonHTMLAttributes } from 'react'
import { EduAIMark } from './BrandLogo'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: React.ReactNode
  iconPosition?: 'left' | 'right'
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      loading = false,
      icon,
      iconPosition = 'left',
      className = '',
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles = 'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed'

    const variants = {
      primary: 'bg-primary-500/90 dark:backdrop-blur-md text-white hover:bg-primary-500 focus:ring-primary-500 shadow-[0_0_15px_rgba(139,92,246,0.5)] hover:shadow-[0_0_25px_rgba(139,92,246,0.7)]',
      secondary: 'bg-secondary-500/90 dark:backdrop-blur-md text-white hover:bg-secondary-500 focus:ring-secondary-500 shadow-[0_0_15px_rgba(236,72,153,0.5)] hover:shadow-[0_0_25px_rgba(236,72,153,0.7)]',
      accent: 'bg-accent-500/90 dark:backdrop-blur-md text-white hover:bg-accent-500 focus:ring-accent-500 shadow-[0_0_15px_rgba(14,165,233,0.5)] hover:shadow-[0_0_25px_rgba(14,165,233,0.7)]',
      outline: 'border-2 border-white/30 text-black dark:text-white hover:bg-white dark:hover:bg-white focus:ring-white/50 dark:backdrop-blur-md',
      ghost: 'text-black dark:text-gray-300 hover:bg-white dark:hover:bg-white focus:ring-gray-300',
      danger: 'bg-red-500/90 dark:backdrop-blur-md text-white hover:bg-red-500 focus:ring-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)] hover:shadow-[0_0_25px_rgba(239,68,68,0.7)]',
    }

    const sizes = {
      sm: 'text-sm px-3 py-1.5 gap-1.5',
      md: 'text-sm px-4 py-2.5 gap-2',
      lg: 'text-base px-6 py-3 gap-2.5',
    }

    return (
      <button
        ref={ref}
        className={`${baseStyles} ${variants[variant]} ${sizes[size]} active:scale-95 ${className}`}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <EduAIMark className="h-6 w-6" animated />
        ) : (
          <>
            {icon && iconPosition === 'left' && icon}
            {children}
            {icon && iconPosition === 'right' && icon}
          </>
        )}
      </button>
    )
  }
)

Button.displayName = 'Button'

export default Button
