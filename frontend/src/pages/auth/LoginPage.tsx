import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/store/authStore'
import { Button, Input } from '@/components/ui'
import { toast } from 'react-hot-toast'
import {
  EnvelopeIcon,
  IdentificationIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline'

type LoginMethod = 'iin' | 'email'

export default function LoginPage() {
  const navigate = useNavigate()
  const { loginWithIIN, loginWithEmail, isLoading, error, clearError } = useAuthStore()
  const [method, setMethod] = useState<LoginMethod>('iin')
  const [formData, setFormData] = useState({
    iin: '',
    email: '',
    password: '',
  })

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    clearError()
    setFormData({ ...formData, [event.target.name]: event.target.value })
  }

  const handleNavigation = () => {
    const role = useAuthStore.getState().user?.role
    navigate(['admin', 'super_admin', 'it_specialist'].includes(role || '') ? '/admin' : '/dashboard')
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    try {
      if (method === 'iin') {
        await loginWithIIN(formData.iin, formData.password)
      } else {
        await loginWithEmail(formData.email, formData.password)
      }
      toast.success('Добро пожаловать!')
      handleNavigation()
    } catch {
      toast.error(error || 'Ошибка авторизации')
    }
  }

  const methods: { id: LoginMethod; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'iin', label: 'ИИН', icon: IdentificationIcon },
    { id: 'email', label: 'Email', icon: EnvelopeIcon },
  ]

  return (
    <div>
      <div className="mb-7 text-center">
        <p className="mb-3 text-xs font-black uppercase tracking-[0.28em] text-cyan-200/75">EduAI access</p>
        <h1 className="text-3xl font-black tracking-tight text-white drop-shadow-md">
          Вход в систему
        </h1>
        <p className="mt-2 text-sm font-medium leading-relaxed text-white/62">
          Войдите по ИИН или корпоративной почте, выданной администратором платформы.
        </p>
      </div>

      <div className="mb-7 grid grid-cols-2 gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] p-1.5 backdrop-blur-xl">
        {methods.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              clearError()
              setMethod(item.id)
            }}
            className={`flex h-12 items-center justify-center gap-2 rounded-lg px-3 text-sm font-black transition ${
              method === item.id
                ? 'bg-white/12 text-white shadow-[0_0_18px_rgba(14,165,233,0.18)] ring-1 ring-white/25'
                : 'text-white/48 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {item.label}
          </button>
        ))}
      </div>

      <motion.form
        key={method}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        onSubmit={handleSubmit}
        className="space-y-4 [&_input]:!border-white/15 [&_input]:!bg-white/[0.06] [&_input]:!text-white [&_input]:!shadow-inner [&_input]:!backdrop-blur-xl [&_input]:placeholder-white/35 [&_input:focus]:!border-cyan-300/60 [&_input:focus]:!ring-cyan-300/20 [&_label]:!font-bold [&_label]:!text-white/78"
      >
        {method === 'iin' ? (
          <Input
            label="Номер ИИН"
            name="iin"
            value={formData.iin}
            onChange={handleChange}
            placeholder="050312600001"
            icon={<IdentificationIcon className="h-5 w-5 text-cyan-300/70" />}
            maxLength={12}
            required
          />
        ) : (
          <Input
            label="Email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="student@stud.mktu.edu.kz"
            icon={<EnvelopeIcon className="h-5 w-5 text-cyan-300/70" />}
            required
          />
        )}

        <Input
          label="Пароль"
          name="password"
          type="password"
          value={formData.password}
          onChange={handleChange}
          placeholder="Введите пароль"
          icon={<LockClosedIcon className="h-5 w-5 text-cyan-300/70" />}
          required
        />

        {error && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200"
          >
            {error}
          </motion.p>
        )}

        <div className="flex items-center justify-between gap-3 px-1 pt-1 text-sm font-semibold text-white/58">
          <label className="flex cursor-pointer items-center gap-2 transition hover:text-white">
            <input type="checkbox" className="h-4 w-4 rounded border-white/30 bg-white/10 text-cyan-400 focus:ring-cyan-300/30" />
            Запомнить меня
          </label>
          <Link to="/auth/forgot-password" className="transition hover:text-white">
            Забыли пароль?
          </Link>
        </div>

        <Button
          type="submit"
          variant="outline"
          className="mt-5 h-14 w-full rounded-2xl !border-white/35 !bg-transparent !text-white hover:!bg-white/10"
          size="lg"
          loading={isLoading}
        >
          Войти в систему
        </Button>
      </motion.form>

      <p className="mt-7 text-center text-xs font-semibold leading-relaxed text-white/42">
        Аккаунты создаёт администратор платформы. Для доступа обратитесь к учебному отделу.
        <br />
        <Link to="/" className="mt-2 inline-block text-white/70 underline decoration-white/20 underline-offset-4 transition hover:text-white">
          Вернуться на главную
        </Link>
      </p>
    </div>
  )
}
