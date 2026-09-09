/**
 * rbac.ts — Role-Based Access Control Permissions Hook
 *
 * Single source of truth for all role-based permission checks.
 * Import `usePermissions()` in any page/component instead of writing
 * inline `user?.role === '...'` checks scattered across files.
 *
 * Role Hierarchy (Least Privilege):
 *   subsystem_admin  → Full access (all data, all actions)
 *   opcr_evaluator   → Cross-office READ-ONLY (no create/edit)
 *   staff            → Own-office + own-assignment only (no admin pages)
 */

import { useAuth } from '@/auth/AuthContext'
import type { UserRole } from '@/types'

export interface Permissions {
  /** True only for subsystem_admin. Can access User Management, Audit Logs, SLA Review pages. */
  canAccessAdminPages: boolean

  /** True for subsystem_admin and staff. Evaluators cannot create transactions. */
  canCreateTransactions: boolean

  /** True for subsystem_admin and staff. Evaluators cannot change status or documents. */
  canEditTransactions: boolean

  /** True for subsystem_admin and opcr_evaluator. Staff see only their own records. */
  canViewAllOfficeData: boolean

  /**
   * True ONLY for staff role.
   * When true, pages must post-filter transactions to show only records where:
   *   - `assigned_to_name === user.name`, OR
   *   - `created_by_name === user.name`
   */
  mustFilterByAssignee: boolean

  /** True only for opcr_evaluator. Used to hide action buttons & show read-only banner. */
  isReadOnly: boolean

  /** The current active role string for convenience. */
  role: UserRole | null
}

/**
 * Returns a typed permissions object based on the currently active user role.
 * All flags default to the most restrictive (least privilege) when user is null.
 */
export function usePermissions(): Permissions {
  const { user } = useAuth()
  const role = user?.role ?? null

  return {
    role,

    canAccessAdminPages: role === 'subsystem_admin',

    canCreateTransactions: role === 'subsystem_admin' || role === 'staff',

    canEditTransactions: role === 'subsystem_admin' || role === 'staff',

    canViewAllOfficeData: role === 'subsystem_admin' || role === 'opcr_evaluator',

    mustFilterByAssignee: role === 'staff',

    isReadOnly: role === 'opcr_evaluator',
  }
}

/**
 * Utility: given a list of transactions and the current user,
 * returns the subset the current role is allowed to see.
 *
 * Usage:
 *   const visible = applyRbacFilter(transactions, user, permissions)
 */
export function applyRbacFilter<T extends { assigned_to_name: string | null; created_by_name: string }>(
  transactions: T[],
  userName: string | undefined,
  permissions: Permissions,
): T[] {
  if (!permissions.mustFilterByAssignee || !userName) {
    return transactions
  }
  // Staff: only their own assigned or self-created records
  return transactions.filter(
    (t) =>
      t.assigned_to_name === userName ||
      t.created_by_name === userName,
  )
}
