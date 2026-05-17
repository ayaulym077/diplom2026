import api from './api'
import type { User, LoginRequest, LoginResponse, RegisterRequest } from '@/types'

export const authService = {
  // Login with credentials (IIN, email, or phone)
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    if (credentials.iin) {
      return api.post<LoginResponse>('/auth/login/iin', {
        iin: credentials.iin,
        password: credentials.password,
      })
    }

    if (credentials.email) {
      return api.post<LoginResponse>('/auth/login/email', {
        email: credentials.email,
        password: credentials.password,
      })
    }

    if (credentials.phone) {
      return api.post<LoginResponse>('/auth/login/phone', {
        phone: credentials.phone,
        password: credentials.password,
      })
    }

    throw new Error('Необходимо указать ИИН, email или телефон')
  },

  // Login with IIN
  async loginWithIIN(iin: string, password: string): Promise<LoginResponse> {
    return api.post<LoginResponse>('/auth/login/iin', { iin, password })
  },

  // Login with email
  async loginWithEmail(email: string, password: string): Promise<LoginResponse> {
    return api.post<LoginResponse>('/auth/login/email', { email, password })
  },

  // Login with phone
  async loginWithPhone(phone: string, password: string): Promise<LoginResponse> {
    return api.post<LoginResponse>('/auth/login/phone', { phone, password })
  },

  // Login with Face Recognition
  async loginWithFace(faceData: string): Promise<LoginResponse> {
    return api.post<LoginResponse>('/auth/login/face', { image: faceData })
  },

  // Register new user
  async register(userData: RegisterRequest): Promise<LoginResponse> {
    return api.post<LoginResponse>('/auth/register', userData)
  },

  // Refresh token
  async refreshToken(refreshToken: string): Promise<LoginResponse> {
    return api.post<LoginResponse>('/auth/refresh', { refresh_token: refreshToken })
  },

  // Logout
  async logout(refreshToken: string): Promise<void> {
    return api.post('/auth/logout', { refresh_token: refreshToken })
  },

  // Get current user
  async getCurrentUser(): Promise<User> {
    return api.get<User>('/auth/me')
  },

  // Update profile
  async updateProfile(data: Partial<User>): Promise<User> {
    return api.patch<User>('/users/me', data)
  },

  // Upload avatar
  async uploadAvatar(file: File): Promise<{ avatar_url: string }> {
    const formData = new FormData()
    formData.append('file', file)
    return api.upload<{ avatar_url: string }>('/users/me/avatar', formData)
  },

  // Register face for Face ID
  async registerFace(faceData: string): Promise<{ success: boolean; message: string }> {
    return api.post('/auth/face/register', { image: faceData })
  },

  // Reset password with face
  async resetPasswordWithFace(faceData: string, newPassword: string): Promise<{ success: boolean }> {
    return api.post('/auth/password/reset/face', {
      image: faceData,
      new_password: newPassword,
      new_password_confirm: newPassword,
    })
  },

  // Request password reset via email
  async requestPasswordReset(email: string): Promise<{ success: boolean; message: string }> {
    return api.post('/auth/password/reset/request', { email })
  },

  // Verify password reset token
  async verifyResetToken(token: string): Promise<{ valid: boolean }> {
    return api.post('/auth/password/reset/verify', { token })
  },

  // Reset password with token
  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean }> {
    return api.post('/auth/password/reset', { token, new_password: newPassword })
  },

  // Change password
  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean }> {
    return api.post('/auth/password/change', {
      current_password: currentPassword,
      new_password: newPassword,
    })
  },

  // Verify document
  async verifyDocument(documentType: string, file: File): Promise<{ verified: boolean; data: unknown }> {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('document_type', documentType)
    return api.upload('/auth/verify-document', formData)
  },

  // Google OAuth
  async googleLogin(token: string): Promise<LoginResponse> {
    return api.post<LoginResponse>('/auth/google', { token })
  },
}

export default authService
