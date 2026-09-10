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

// Attach JWT & User Identity headers on every request
apiClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`

  // Attach stored active role or default role
  const activeRole = localStorage.getItem('active_role')
  if (activeRole) {
    config.headers['x-user-role'] = activeRole
  }

  // Attach logged-in user identity headers
  const userStr = localStorage.getItem('auth_user')
  if (userStr) {
    try {
      const u = JSON.parse(userStr)
      if (u.id) config.headers['x-user-id'] = u.id
      if (u.name) config.headers['x-user-name'] = u.name
      if (u.office_id) config.headers['x-office-id'] = u.office_id
      if (u.role && !activeRole) config.headers['x-user-role'] = u.role
    } catch {}
  } else {
    // Fallback default admin identity if no user logged in
    config.headers['x-user-id'] = config.headers['x-user-id'] || '22000000-0000-0000-0000-000000000001'
    config.headers['x-user-name'] = config.headers['x-user-name'] || 'System Administrator'
    config.headers['x-user-role'] = config.headers['x-user-role'] || 'subsystem_admin'
    config.headers['x-office-id'] = config.headers['x-office-id'] || '00000000-0000-0000-0000-000000000001'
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
