import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/store/authStore'
import { Button, Input } from '@/components/ui'
import { toast } from 'react-hot-toast'
import FaceCaptureModal from '@/components/FaceCaptureModal/FaceCaptureModal'

import {
  EnvelopeIcon,
  PhoneIcon,
  IdentificationIcon,
  CameraIcon,
} from '@heroicons/react/24/outline'

type LoginMethod = 'iin' | 'email' | 'phone' | 'face'

export default function LoginPage() {
  const navigate = useNavigate()
  const { loginWithIIN, loginWithEmail, loginWithPhone, loginWithFace, isLoading, error, clearError } = useAuthStore()

  const [method, setMethod] = useState<LoginMethod>('iin')
  const [showFaceModal, setShowFaceModal] = useState(false)
  const [formData, setFormData] = useState({
    iin: '',
    email: '',
    phone: '',
    password: '',
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    clearError()
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      switch (method) {
        case 'iin':
          await loginWithIIN(formData.iin, formData.password)
          break
        case 'email':
          await loginWithEmail(formData.email, formData.password)
          break
        case 'phone':
          await loginWithPhone(formData.phone, formData.password)
          break
      }

      toast.success('Добро пожаловать!')
      handleNavigation()
    } catch (err) {
      toast.error(error || 'Ошибка авторизации')
    }
  }

  const handleFaceLogin = async () => {
    setShowFaceModal(true)
  }

  // Auto-open camera when Face ID tab is selected
  const handleMethodChange = (m: LoginMethod) => {
    setMethod(m)
    if (m === 'face') {
      setShowFaceModal(true)
    }
  }

  const handleFaceCapture = async (imageBase64: string) => {
    try {
      await loginWithFace(imageBase64)
      setShowFaceModal(false)
      toast.success('Добро пожаловать!')
      handleNavigation()
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string } } }
      const msg = apiErr?.response?.data?.detail || 'Лицо не распознано'
      if (msg.includes('недоступен') || msg.includes('503')) {
        toast.error('Face Recognition сервис недоступен на сервере')
      } else {
        toast.error(msg + '. Используй другой метод входа.')
      }
    }
  }

  const methods: { id: LoginMethod; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'iin', label: 'ИИН', icon: IdentificationIcon },
    { id: 'email', label: 'Email', icon: EnvelopeIcon },
    { id: 'phone', label: 'Телефон', icon: PhoneIcon },
    { id: 'face', label: 'Face ID', icon: CameraIcon },
  ]

  const handleNavigation = () => {
    const role = useAuthStore.getState().user?.role
    if (['admin', 'super_admin', 'it_specialist'].includes(role || '')) {
      navigate('/admin')
    } else {
      navigate('/dashboard')
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight mb-2 drop-shadow-md">
          Вход в систему
        </h1>
        <p className="text-white/70 text-sm font-medium">
          Установите соединение для продолжения
        </p>
      </div>

      {/* Login method tabs */}
      <div className="flex p-1.5 bg-white/5 backdrop-blur-xl border border-white/20 rounded-2xl mb-8 shadow-[0_4px_30px_rgba(0,0,0,0.1)] overflow-hidden">
        {methods.map((m) => (
          <button
            key={m.id}
            onClick={() => handleMethodChange(m.id)}
            className={`flex-1 flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all duration-300 ${
              method === m.id
                ? 'bg-white/10 text-white shadow-[0_4px_12px_rgba(0,0,0,0.2)] border border-white/30'
                : 'text-white/50 hover:text-white/90 hover:bg-white/5 border border-transparent'
            }`}
          >
            <m.icon className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            <span className="hidden sm:inline">{m.label}</span>
          </button>
        ))}
      </div>

      {/* Login form */}
      {method !== 'face' ? (
        <motion.form
          key={method}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          onSubmit={handleSubmit}
          className="auth-login-form space-y-4 [&_label]:text-white/80 [&_label]:font-medium [&_input]:!bg-white/5 hover:[&_input]:!bg-white/10 [&_input]:!backdrop-blur-xl [&_input]:!border-white/20 [&_input]:!text-white focus-within:[&_input]:!border-white/50 focus-within:[&_input]:!ring-white/20 focus-within:[&_input]:!shadow-[0_0_20px_rgba(255,255,255,0.05)] [&_input]:!shadow-inner [&_input:-webkit-autofill]:![transition:background-color_9999s_ease-out_0s,-webkit-text-fill-color_9999s_ease-out_0s] [&_input:-webkit-autofill]:![text-fill-color:white]"
        >
          {method === 'iin' && (
            <Input
              label="Номер ИИН"
              name="iin"
              value={formData.iin}
              onChange={handleChange}
              placeholder="123456789012"
              icon={<IdentificationIcon className="w-5 h-5 text-cyan-400/60" />}
              maxLength={12}
              required
            />
          )}

          {method === 'email' && (
            <Input
              label="Адрес электронной почты"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="astronaut@space.com"
              icon={<EnvelopeIcon className="w-5 h-5 text-cyan-400/60" />}
              required
            />
          )}

          {method === 'phone' && (
            <Input
              label="Коммуникатор (Телефон)"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+7 777 000 00 00"
              icon={<PhoneIcon className="w-5 h-5 text-white/50" />}
              required
            />
          )}

          <div>
            <Input
              label="Пароль"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
            />
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="text-[13px] font-medium text-red-300 bg-red-900/40 rounded-xl px-4 py-3 border border-red-500/30 shadow-[0_0_15px_rgba(255,0,0,0.2)] backdrop-blur-md"
            >
              {error}
            </motion.p>
          )}

          <div className="flex items-center justify-between text-[13px] font-medium pt-2 px-1">
            <label className="flex items-center gap-2 cursor-pointer text-white/60 hover:text-white transition-colors">
              <input type="checkbox" className="w-4 h-4 rounded !bg-white/10 border-white/30 text-white focus:ring-white/30 focus:ring-offset-0 transition-colors" />
              Запомнить меня
            </label>
            <Link
              to="/auth/forgot-password"
              className="text-white/70 hover:text-white transition-all font-semibold hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]"
            >
              Забыли пароль?
            </Link>
          </div>

          <Button
            type="submit"
            variant="outline"
            className="w-full mt-6 rounded-xl text-[15px] font-bold h-14 !border-white/40 hover:!bg-white/10 !text-white shadow-[0_0_15px_rgba(255,255,255,0.05)] hover:shadow-[0_0_25px_rgba(255,255,255,0.15)] transition-all duration-300 transform hover:-translate-y-0.5"
            size="lg"
            loading={isLoading}
          >
            Войти в систему
          </Button>
        </motion.form>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="text-center py-4"
        >
          {/* Animated face scan ring */}
          <div
            className="w-36 h-36 mx-auto rounded-full bg-white/5 backdrop-blur-xl flex items-center justify-center mb-5 relative overflow-hidden group cursor-pointer border border-white/20 hover:border-indigo-400/50 transition-all duration-300"
            onClick={handleFaceLogin}
          >
            <CameraIcon className="w-14 h-14 text-white/50 group-hover:text-indigo-300 group-hover:scale-110 transition-all duration-300" />
            {/* rotating dashes */}
            <div className="absolute inset-0 border-[2px] border-dashed border-indigo-400/30 rounded-full animate-[spin_8s_linear_infinite]" />
            <div className="absolute inset-2 border-[2px] border-dashed border-white/10 rounded-full animate-[spin_12s_linear_infinite_reverse]" />
            {/* corner brackets */}
            <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-indigo-400/60 rounded-tl" />
            <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-indigo-400/60 rounded-tr" />
            <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-indigo-400/60 rounded-bl" />
            <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-indigo-400/60 rounded-br" />
          </div>

          <p className="text-white font-semibold text-base mb-1">Биометрический вход</p>
          <p className="text-white/50 text-sm mb-6">
            Камера открылась автоматически.<br />
            Если нет — нажми кнопку ниже.
          </p>

          <Button
            onClick={handleFaceLogin}
            variant="outline"
            className="w-full rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 !text-white !border-indigo-400/30 hover:!border-indigo-400/60 shadow-lg backdrop-blur-xl transition-all h-12 font-semibold"
            size="lg"
            loading={isLoading}
            icon={<CameraIcon className="w-5 h-5" />}
          >
            Открыть камеру
          </Button>

          <p className="mt-4 text-white/30 text-xs">
            Для входа по Face ID необходимо предварительно зарегистрировать лицо в настройках профиля
          </p>
        </motion.div>
      )}

      {/* Social login divider */}
      <div className="relative my-8">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-white/20" />
        </div>
        <div className="relative flex justify-center text-[10px] sm:text-[11px] uppercase font-bold tracking-widest text-white/60">
          <span className="bg-transparent backdrop-blur-xl px-4 py-1.5 rounded-full border border-white/20 shadow-[0_0_10px_rgba(255,255,255,0.05)]">
            ИЛИ
          </span>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full rounded-xl bg-white/5 hover:bg-white/10 !border-white/20 hover:!border-white/40 !text-white font-semibold transition-all h-14 backdrop-blur-xl shadow-none"
      >
        <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
          <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        Авторизация Google
      </Button>

      <p className="mt-8 text-center text-[13px] font-medium text-white/50">
        Нет аккаунта?{' '}
        <Link
          to="/auth/register"
          className="text-white/90 hover:text-white font-bold transition-all underline decoration-white/20 hover:decoration-white/60 underline-offset-4"
        >
          Зарегистрироваться
        </Link>
      </p>

      {/* Face Capture Modal */}
      <FaceCaptureModal
        isOpen={showFaceModal}
        onClose={() => setShowFaceModal(false)}
        onCapture={handleFaceCapture}
        isLoading={isLoading}
      />
    </div>
  )
}
