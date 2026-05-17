import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios'
import { getAccessToken, useAuthStore } from '@/store/authStore'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

// Мьютекс для предотвращения параллельных запросов на обновление токена
let refreshPromise: Promise<void> | null = null

// Create axios instance
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor - add auth token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor - handle errors and token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    // Handle 401 Unauthorized - try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true

      try {
        // Если обновление токена уже идёт — ждём его завершения,
        // иначе запускаем новый запрос (мьютекс против гонки)
        if (!refreshPromise) {
          refreshPromise = useAuthStore.getState().refreshTokens().finally(() => {
            refreshPromise = null
          })
        }
        await refreshPromise

        const token = getAccessToken()
        if (token && originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${token}`
        }

        return apiClient(originalRequest)
      } catch (refreshError) {
        // Refresh failed - logout user
        useAuthStore.getState().logout()
        window.location.href = '/auth/login'
        return Promise.reject(refreshError)
      }
    }

    // Handle other errors
    const errorMessage = getErrorMessage(error)
    return Promise.reject(new Error(errorMessage))
  }
)

// Helper to extract error message
function getErrorMessage(error: AxiosError): string {
  if (error.response?.data) {
    const data = error.response.data as { detail?: string; message?: string }
    return data.detail || data.message || 'Произошла ошибка'
  }
  
  if (error.code === 'ECONNABORTED') {
    return 'Превышено время ожидания запроса'
  }
  
  if (!error.response) {
    return 'Ошибка сети. Проверьте подключение к интернету'
  }
  
  return 'Произошла неизвестная ошибка'
}

const normalizeParams = (params?: Record<string, unknown>) => {
  if (
    params &&
    typeof params === 'object' &&
    'params' in params &&
    Object.keys(params).length === 1
  ) {
    const nested = (params as { params?: unknown }).params
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      return nested as Record<string, unknown>
    }
  }
  return params
}

// API methods
export const api = {
  get: <T>(url: string, params?: Record<string, unknown>) => 
    apiClient.get<T>(url, { params: normalizeParams(params) }).then(res => res.data),
    
  post: <T>(url: string, data?: unknown) => 
    apiClient.post<T>(url, data).then(res => res.data),
    
  put: <T>(url: string, data?: unknown) => 
    apiClient.put<T>(url, data).then(res => res.data),
    
  patch: <T>(url: string, data?: unknown) => 
    apiClient.patch<T>(url, data).then(res => res.data),
    
  delete: <T>(url: string) => 
    apiClient.delete<T>(url).then(res => res.data),
    
  // Upload file
  upload: <T>(url: string, formData: FormData, onProgress?: (percent: number) => void) =>
    apiClient.post<T>(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
          onProgress(percent)
        }
      },
    }).then(res => res.data),
}

export default api
