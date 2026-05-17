import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import { Button, Input } from '@/components/ui'
import authService from '@/services/authService'

import {
  EnvelopeIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email.trim()) {
      toast.error('Введите email')
      return
    }

    setIsLoading(true)
    try {
      await authService.requestPasswordReset(email)
      setIsSubmitted(true)
      toast.success('Инструкции отправлены на email')
    } catch (error) {
      toast.error('Ошибка. Попробуйте позже.')
    } finally {
      setIsLoading(false)
    }
  }

  if (isSubmitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center"
      >
        <div className="w-20 h-20 mx-auto rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-6">
          <CheckCircleIcon className="w-10 h-10 text-green-500" />
        </div>

        <h1 className="text-2xl font-display font-bold text-black dark:text-white mb-2">
          Проверьте почту
        </h1>

        <p className="text-black dark:text-gray-400 mb-6">
          Мы отправили инструкции по восстановлению пароля на{' '}
          <span className="font-medium text-black dark:text-white">{email}</span>
        </p>

        <Link to="/auth/login">
          <Button variant="outline" className="w-full" size="lg">
            <ArrowLeftIcon className="w-5 h-5 mr-2" />
            Вернуться к входу
          </Button>
        </Link>

        <p className="mt-6 text-sm text-black dark:text-gray-400">
          Не получили письмо?{' '}
          <button
            onClick={() => setIsSubmitted(false)}
            className="text-primary-500 hover:text-primary-600 font-medium"
          >
            Отправить повторно
          </button>
        </p>
      </motion.div>
    )
  }

  return (
    <div>
      {/* Back link */}
      <Link
        to="/auth/login"
        className="inline-flex items-center gap-2 text-sm text-black dark:text-gray-400 hover:text-black dark:hover:text-gray-300 mb-8"
      >
        <ArrowLeftIcon className="w-4 h-4" />
        Назад к входу
      </Link>

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-black dark:text-white">
          Забыли пароль?
        </h1>
        <p className="text-black dark:text-gray-400 mt-2">
          Введите email и мы отправим инструкции по восстановлению
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="student@university.edu"
          icon={<EnvelopeIcon className="w-5 h-5" />}
          required
        />

        <Button
          type="submit"
          className="w-full"
          size="lg"
          loading={isLoading}
        >
          Отправить инструкции
        </Button>
      </form>

      {/* Divider */}
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-black dark:border-gray-600/50" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-4 py-1 bg-white dark:bg-dark-200/50 dark:backdrop-blur-md rounded-full text-black shadow-sm border border-white/40 dark:border-white/10">
            или
          </span>
        </div>
      </div>

      {/* Face ID recovery */}
      <Link to="/auth/login">
        <Button variant="outline" className="w-full" size="lg">
          Восстановить через Face ID
        </Button>
      </Link>
    </div>
  )
}
