import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from 'react'
import type { JwtPayload, User, LoginDto, UserRole } from '@/types'
import { getMeApi } from '@/api'

interface AuthContextValue {
  user: User | null
  jwtPayload: JwtPayload | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (dto: LoginDto) => Promise<void>
  logout: () => void
  switchRole: (role: UserRole) => void
}

/**
 * Simulated user profiles per role.
 * Switching role swaps the ENTIRE identity — not just the role string.
 * This ensures that `staff` gets a staff-specific name so that
 * assigned_to_name / created_by_name filters work correctly.
 */
const ROLE_PROFILES: Record<UserRole, User> = {
  subsystem_admin: {
    id: '11000000-0000-0000-0000-000000000001',
    name: 'System Administrator',
    email: 'admin@ems.ph',
    role: 'subsystem_admin',
    office_id: '00000000-0000-0000-0000-000000000001',
    office_code: 'ADMIN_OFFICE',
    office_name: 'Administrative Office',
    is_active: true,
    created_at: new Date().toISOString(),
  },
  opcr_evaluator: {
    id: '11000000-0000-0000-0000-000000000002',
    name: 'OPCR Evaluator',
    email: 'evaluator@ems.ph',
    role: 'opcr_evaluator',
    // Evaluator has no fixed office — office_id undefined means cross-office view
    office_id: '',
    office_code: 'ADMIN_OFFICE',
    office_name: 'OPCR Evaluation Unit',
    is_active: true,
    created_at: new Date().toISOString(),
  },
  staff: {
    id: '11000000-0000-0000-0000-000000000003',
    // NOTE: This name is used for assignee matching in RBAC filter.
    // It must match a real `assigned_to_name` or `created_by_name` in your seed data.
    name: 'Maria Santos',
    email: 'msantos@ems.ph',
    role: 'staff',
    office_id: '00000000-0000-0000-0000-000000000001',
    office_code: 'ADMIN_OFFICE',
    office_name: 'Administrative Office',
    is_active: true,
    created_at: new Date().toISOString(),
  },
}

const DEFAULT_USER: User = ROLE_PROFILES['subsystem_admin']

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [jwtPayload, setJwtPayload] = useState<JwtPayload | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  const loadProfile = useCallback(async () => {
    setIsLoading(true)
    try {
      const u = await getMeApi()
      // If there's a saved role from a previous switchRole, apply the full profile.
      const savedRole = localStorage.getItem('active_role') as UserRole | null
      const resolvedUser = savedRole ? { ...ROLE_PROFILES[savedRole] } : u
      setUser(resolvedUser)
      setIsAuthenticated(!!resolvedUser)
      if (resolvedUser) {
        setJwtPayload({
          sub: resolvedUser.id,
          name: resolvedUser.name,
          email: resolvedUser.email,
          role: resolvedUser.role,
          office_id: resolvedUser.office_id,
          office_code: resolvedUser.office_code,
          office_name: resolvedUser.office_name,
          iat: Math.floor(Date.now() / 1000),
          exp: Math.floor(Date.now() / 1000) + 28800,
        })
      }
    } catch (err) {
      console.warn('Failed to load real user profile, falling back to local simulation:', err)
      const savedRole = localStorage.getItem('active_role') as UserRole | null
      const fallback = savedRole ? { ...ROLE_PROFILES[savedRole] } : { ...DEFAULT_USER }
      setUser(fallback)
      setJwtPayload({
        sub: fallback.id,
        name: fallback.name,
        email: fallback.email,
        role: fallback.role,
        office_id: fallback.office_id,
        office_code: fallback.office_code,
        office_name: fallback.office_name,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 28800,
      })
      setIsAuthenticated(true)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  const login = useCallback(async (dto: LoginDto) => {
    console.log('Bypassed login with', dto)
  }, [])

  const logout = useCallback(() => {
    console.log('Logging out, clearing localStorage...')
    localStorage.removeItem('active_role')
    setUser(null)
    setJwtPayload(null)
    setIsAuthenticated(false)
  }, [])

  const switchRole = useCallback((role: UserRole) => {
    console.log('Switching role to:', role)
    localStorage.setItem('active_role', role)

    // Swap the ENTIRE user profile, not just the role field.
    // This guarantees correct name/office_id for RBAC data isolation.
    const profile = ROLE_PROFILES[role]
    setUser(profile)
    setJwtPayload({
      sub: profile.id,
      name: profile.name,
      email: profile.email,
      role: profile.role,
      office_id: profile.office_id,
      office_code: profile.office_code,
      office_name: profile.office_name,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 28800,
    })
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        jwtPayload,
        isLoading,
        isAuthenticated,
        login,
        logout,
        switchRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
