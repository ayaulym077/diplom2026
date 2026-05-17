import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, LoginRequest, LoginResponse } from '@/types'
import { authService } from '@/services/authService'

interface AuthState {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null

  // Actions
  login: (credentials: LoginRequest) => Promise<void>
  loginWithIIN: (iin: string, password: string) => Promise<void>
  loginWithEmail: (email: string, password: string) => Promise<void>
  loginWithPhone: (phone: string, password: string) => Promise<void>
  loginWithFace: (faceData: string) => Promise<void>
  logout: () => Promise<void>
  refreshTokens: () => Promise<void>
  updateUser: (user: Partial<User>) => void
  setError: (error: string | null) => void
  clearError: () => void
  setTokens: (accessToken: string, refreshToken: string) => void
  setUser: (user: User) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (credentials: LoginRequest) => {
        set({ isLoading: true, error: null })
        try {
          const response: LoginResponse = await authService.login(credentials)
          // Сохраняем токены
          set({
            accessToken: response.access_token,
            refreshToken: response.refresh_token,
            isAuthenticated: true,
          })
          // Загружаем данные пользователя по токену
          try {
            const user = await authService.getCurrentUser()
            set({ user, isLoading: false })
          } catch {
            // Если не удалось - создаём минимальный объект
            set({ isLoading: false })
          }
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Ошибка авторизации',
            isLoading: false,
            isAuthenticated: false,
            accessToken: null,
            refreshToken: null,
          })
          throw error
        }
      },

      loginWithIIN: async (iin: string, password: string) => {
        await get().login({ iin, password })
      },

      loginWithEmail: async (email: string, password: string) => {
        await get().login({ email, password })
      },

      loginWithPhone: async (phone: string, password: string) => {
        await get().login({ phone, password })
      },

      loginWithFace: async (faceData: string) => {
        set({ isLoading: true, error: null })
        try {
          const response = await authService.loginWithFace(faceData)
          set({
            accessToken: response.access_token,
            refreshToken: response.refresh_token,
            isAuthenticated: true,
          })
          try {
            const user = await authService.getCurrentUser()
            set({ user, isLoading: false })
          } catch {
            set({ isLoading: false })
          }
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Ошибка распознавания лица',
            isLoading: false,
            isAuthenticated: false,
            accessToken: null,
            refreshToken: null,
          })
          throw error
        }
      },

      logout: async () => {
        const { refreshToken } = get()
        try {
          if (refreshToken) {
            await authService.logout(refreshToken)
          }
        } catch (error) {
          console.error('Logout error:', error)
        } finally {
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
            error: null,
          })
        }
      },

      refreshTokens: async () => {
        const { refreshToken } = get()
        if (!refreshToken) {
          set({ isAuthenticated: false })
          return
        }

        try {
          const response = await authService.refreshToken(refreshToken)
          set({
            accessToken: response.access_token,
            refreshToken: response.refresh_token,
          })
        } catch (error) {
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
          })
          throw error
        }
      },

      updateUser: (userData: Partial<User>) => {
        const { user } = get()
        if (user) {
          set({ user: { ...user, ...userData } })
        }
      },

      setError: (error: string | null) => {
        set({ error })
      },

      clearError: () => {
        set({ error: null })
      },

      setTokens: (accessToken: string, refreshToken: string) => {
        set({
          accessToken,
          refreshToken,
          isAuthenticated: true,
        })
      },

      setUser: (user: User) => {
        set({ user })
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

// Helper to get token outside of React components
export const getAccessToken = () => useAuthStore.getState().accessToken
