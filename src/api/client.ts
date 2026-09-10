import axios from 'axios'
import { getToken, removeToken } from '@/utils/jwt'

const getBaseUrl = () => {
  let url = import.meta.env.VITE_API_URL
  if (url) {
    return url.trim().replace(/\/+$/, '').replace(/\/api$/, '')
  }
  if (typeof window !== 'undefined' && (window as unknown as { __EMS_API_URL__?: string }).__EMS_API_URL__) {
    const raw = (window as unknown as { __EMS_API_URL__?: string }).__EMS_API_URL__!
    return raw.trim().replace(/\/+$/, '').replace(/\/api$/, '')
  }
  // Fall back to live Render backend if VITE_API_URL is missing/undefined in Vercel
  return 'https://capstone-ko.onrender.com'
}

const BASE_URL = getBaseUrl()

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
})

// Attach JWT & Active Role on every request
apiClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`

  // Check localStorage for any overridden active role
  const activeRole = localStorage.getItem('active_role')
  if (activeRole) {
    config.headers['x-user-role'] = activeRole
  }
  return config
})

// Handle 401 → clear token but do not redirect (login-free mode)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      removeToken()
      console.warn('Received 401 Unauthorized from API. In login-free mode, bypassing redirect.')
    }
    return Promise.reject(error)
  },
)
