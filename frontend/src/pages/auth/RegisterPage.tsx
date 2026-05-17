import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { toast } from 'react-hot-toast'
import { Button, Input } from '@/components/ui'
import authService from '@/services/authService'
import { useAuthStore } from '@/store/authStore'
import type { UserRole } from '@/types'

import {
  UserIcon,
  EnvelopeIcon,
  PhoneIcon,
  IdentificationIcon,
  AcademicCapIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'

const roles: { value: UserRole; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'student', label: 'Студент', icon: AcademicCapIcon },
  { value: 'teacher', label: 'Преподаватель', icon: UserGroupIcon },
]

export default function RegisterPage() {
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false)
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState({
    email: '',
    phone: '',
    iin: '',
    password: '',
    confirmPassword: '',
    first_name: '',
    last_name: '',
    middle_name: '',
    role: 'student' as UserRole,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
    if (errors[name]) {
      setErrors({ ...errors, [name]: '' })
    }
  }

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.first_name.trim()) {
      newErrors.first_name = 'Введите имя'
    }
    if (!formData.last_name.trim()) {
      newErrors.last_name = 'Введите фамилию'
    }
    if (!formData.iin.trim()) {
      newErrors.iin = 'Введите ИИН'
    } else if (formData.iin.length !== 12 || !/^\d+$/.test(formData.iin)) {
      newErrors.iin = 'ИИН должен содержать 12 цифр'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const validateStep2 = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.email.trim()) {
      newErrors.email = 'Введите email'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Введите корректный email'
    }

    if (!formData.phone.trim()) {
      newErrors.phone = 'Введите номер телефона'
    }

    if (!formData.password) {
      newErrors.password = 'Введите пароль'
    } else if (formData.password.length < 8) {
      newErrors.password = 'Пароль должен быть не менее 8 символов'
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Пароли не совпадают'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateStep2()) return

    setIsLoading(true)
    try {
      const response = await authService.register({
        email: formData.email,
        phone: formData.phone,
        iin: formData.iin,
        password: formData.password,
        first_name: formData.first_name,
        last_name: formData.last_name,
        middle_name: formData.middle_name || undefined,
        role: formData.role,
      })

      const store = useAuthStore.getState()
      store.setTokens(response.access_token, response.refresh_token)
      
      try {
        const user = await authService.getCurrentUser()
        store.setUser(user)
      } catch {
        // ...
      }

      toast.success('Регистрация успешна! Добро пожаловать!')
      navigate('/dashboard')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Ошибка регистрации. Попробуйте позже.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="text-center mb-8 relative group">
        <h1 className="text-2xl sm:text-3xl font-display font-light text-white tracking-widest drop-shadow-md">
          РЕГИСТР<span className="font-bold text-white/90">АЦИЯ</span>
        </h1>
        <p className="text-white/70 text-sm mt-2 font-medium tracking-wide">
          {step === 1 ? 'Основная информация' : 'Контактные данные'}
        </p>
      </div>

      {/* Progress indicator */}
      <div className="flex items-center gap-2 mb-6">
        <div className={`flex-1 h-1 rounded-full transition-colors ${step >= 1 ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]' : 'bg-white/10'}`} />
        <div className={`flex-1 h-1 rounded-full transition-colors ${step >= 2 ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]' : 'bg-white/10'}`} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 [&_label]:text-white/80 [&_label]:font-medium [&_input]:!bg-white/5 hover:[&_input]:!bg-white/10 [&_input]:!backdrop-blur-xl [&_input]:!border-white/20 [&_input]:!text-white focus-within:[&_input]:!border-white/50 focus-within:[&_input]:!ring-white/20 focus-within:[&_input]:!shadow-[0_0_20px_rgba(255,255,255,0.05)] [&_input]:!shadow-inner [&_input:-webkit-autofill]:![transition:background-color_9999s_ease-out_0s,-webkit-text-fill-color_9999s_ease-out_0s] [&_input:-webkit-autofill]:![text-fill-color:white]">
        {step === 1 ? (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            {/* Role selection hover transparent */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              {roles.map((role) => (
                <button
                  key={role.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, role: role.value })}
                  className={`p-4 rounded-xl border backdrop-blur-xl transition-all duration-300 ${
                    formData.role === role.value
                      ? 'border-white/30 bg-white/10 shadow-[0_4px_12px_rgba(0,0,0,0.2)]'
                      : 'border-transparent bg-white/5 hover:border-white/20 hover:bg-white/10'
                  }`}
                >
                  <role.icon className={`w-6 h-6 mx-auto mb-2 ${formData.role === role.value ? 'text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]' : 'text-white/50'}`} />
                  <p className={`text-xs font-semibold ${formData.role === role.value ? 'text-white' : 'text-white/60'}`}>
                    {role.label}
                  </p>
                </button>
              ))}
            </div>

            <Input
              label="Фамилия"
              name="last_name"
              value={formData.last_name}
              onChange={handleChange}
              placeholder="Иванов"
              icon={<UserIcon className="w-5 h-5 text-white/50" />}
              error={errors.last_name}
              required
            />

            <Input
              label="Имя"
              name="first_name"
              value={formData.first_name}
              onChange={handleChange}
              placeholder="Иван"
              icon={<UserIcon className="w-5 h-5 text-white/50" />}
              error={errors.first_name}
              required
            />

            <Input
              label="Отчество (необязательно)"
              name="middle_name"
              value={formData.middle_name}
              onChange={handleChange}
              placeholder="Иванович"
              icon={<UserIcon className="w-5 h-5 text-white/50" />}
            />

            <Input
              label="ИИН"
              name="iin"
              value={formData.iin}
              onChange={handleChange}
              placeholder="123456789012"
              icon={<IdentificationIcon className="w-5 h-5 text-white/50" />}
              error={errors.iin}
              maxLength={12}
              required
            />

            <Button
              type="button"
              onClick={handleNext}
              variant="outline"
              className="w-full mt-6 rounded-xl h-14 text-[15px] font-bold !border-white/40 hover:!bg-white/10 !text-white shadow-[0_0_15px_rgba(255,255,255,0.05)] hover:shadow-[0_0_25px_rgba(255,255,255,0.15)] transition-all duration-300 transform hover:-translate-y-0.5"
              size="lg"
            >
              Продолжить регистрацию
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-4"
          >
            <Input
              label="Электронная почта"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="student@university.edu"
              icon={<EnvelopeIcon className="w-5 h-5 text-white/50" />}
              error={errors.email}
              required
            />

            <Input
              label="Телефон"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+7 (777) 123-45-67"
              icon={<PhoneIcon className="w-5 h-5 text-white/50" />}
              error={errors.phone}
              required
            />

            <Input
              label="Пароль"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••"
              error={errors.password}
              required
            />

            <Input
              label="Подтверждение пароля"
              name="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="••••••••"
              error={errors.confirmPassword}
              required
            />

            <div className="flex gap-3 pt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
                className="flex-[0.4] !border-white/20 !text-white bg-white/5 hover:!bg-white/10 backdrop-blur-xl rounded-xl h-14"
                size="lg"
              >
                Назад
              </Button>
              <Button
                type="submit"
                variant="outline"
                className="flex-1 !border-white/40 hover:!border-white/60 hover:!bg-white/10 !text-white shadow-[0_0_15px_rgba(255,255,255,0.05)] hover:shadow-[0_0_25px_rgba(255,255,255,0.15)] transition-all duration-300 transform hover:-translate-y-0.5 rounded-xl h-14 font-bold text-[15px]"
                size="lg"
                loading={isLoading}
              >
                Создать профиль
              </Button>
            </div>
          </motion.div>
        )}
      </form>

      {/* Login link */}
      <p className="mt-8 text-center text-sm font-medium text-white/70">
        Уже есть профиль?{' '}
        <Link
          to="/auth/login"
          className="text-white hover:text-white font-bold transition-all underline decoration-white/30 hover:decoration-white/80 underline-offset-4"
        >
          Вернуться на главную
        </Link>
      </p>
    </div>
  )
}
