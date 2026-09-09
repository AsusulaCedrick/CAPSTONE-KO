import type { Transaction, Service, OfficeCode } from '@/types'
import { getPeriodDateRange, type EvaluationPeriodType, cleanServiceName } from './planningStandardApi'

// ─── Constants ────────────────────────────────────────────────────────────────
export const ARMS_OPCR_API_KEY = 'arms-opcr-sec-key-2026'

// ─── Data Models ──────────────────────────────────────────────────────────────
export interface OPCRPerformanceRecord {
  serviceId: string
  serviceName: string
  category: string
  officeCode: OfficeCode | string
  officeName: string
  evaluationPeriod: string
  totalTransactions: number
  compliantCount: number
  nonCompliantCount: number
  pendingCount: number           // EMS-018 AC-1: Explicitly count & flag pending computation
  evaluatedTotal: number
  complianceRate: number         // Compliant / Evaluated * 100
  isPendingFlagged: boolean      // True if pendingCount > 0
}

export interface OPCRPerformancePayload {
  officeId: string
  officeName: string
  period: EvaluationPeriodType
  periodLabel: string
  generatedAt: string
  totalServicesEvaluated: number
  globalCompliantCount: number
  globalNonCompliantCount: number
  globalPendingCount: number
  globalComplianceRate: number
  records: OPCRPerformanceRecord[]
}

export function validateOpcrApiKey(apiKey: string): boolean {
  if (!apiKey) return false
  return apiKey.trim() === ARMS_OPCR_API_KEY
}

/**
 * EMS-018 Task 1: Aggregates PSS-returned Compliant and Non-Compliant results stored in EMS,
 * excludes/flags transactions in Pending Computation status, and computes compliance rates per service.
 */
export function aggregateOpcrPerformanceData(
  transactions: Transaction[],
  services: Service[],
  officeId?: string,
  period: EvaluationPeriodType = 'ALL_TIME'
): OPCRPerformancePayload {
  const range = getPeriodDateRange(period)

  // 1. Filter transactions by date range & office
  const scopedTxns = (transactions || []).filter((t) => {
    if (officeId && t.office_id !== officeId) return false
    const d = new Date(t.time_in)
    return d >= range.startDate && d <= range.endDate
  })

  // Map services catalog for fast lookup
  const serviceCatalogMap = new Map<string, Service>()
  for (const s of services || []) {
    serviceCatalogMap.set(s.id, s)
  }

  // 2. Group transactions by service_id or service_name
  const groupMap = new Map<
    string,
    {
      serviceId: string
      serviceName: string
      category: string
      officeCode: string
      officeName: string
      compliant: number
      nonCompliant: number
      pending: number
      total: number
    }
  >()

  for (const t of scopedTxns) {
    const key = t.service_id || t.service_name
    const existing = groupMap.get(key) || {
      serviceId: t.service_id || key,
      serviceName: cleanServiceName(t.service_name || 'General Service'),
      category: t.service_category || 'General',
      officeCode: t.office_id || 'GENERAL',
      officeName: t.office_name || 'General Office',
      compliant: 0,
      nonCompliant: 0,
      pending: 0,
      total: 0,
    }

    existing.total += 1

    if (t.sla_status === 'non_compliant' || t.is_sla_breached) {
      existing.nonCompliant += 1
    } else if (t.sla_status === 'compliant' || t.status === 'completed') {
      existing.compliant += 1
    } else {
      existing.pending += 1
    }

    groupMap.set(key, existing)
  }

  // 3. Build records array
  const records: OPCRPerformanceRecord[] = []
  let globalCompliant = 0
  let globalNonCompliant = 0
  let globalPending = 0

  groupMap.forEach((g) => {
    const evaluated = g.compliant + g.nonCompliant
    const rate = evaluated > 0 ? Math.round((g.compliant / evaluated) * 1000) / 10 : 100

    globalCompliant += g.compliant
    globalNonCompliant += g.nonCompliant
    globalPending += g.pending

    records.push({
      serviceId: g.serviceId,
      serviceName: g.serviceName,
      category: g.category,
      officeCode: g.officeCode,
      officeName: g.officeName,
      evaluationPeriod: period,
      totalTransactions: g.total,
      compliantCount: g.compliant,
      nonCompliantCount: g.nonCompliant,
      pendingCount: g.pending,
      evaluatedTotal: evaluated,
      complianceRate: rate,
      isPendingFlagged: g.pending > 0,
    })
  })

  // Sort records by total volume descending
  records.sort((a, b) => b.totalTransactions - a.totalTransactions)

  const globalEvaluated = globalCompliant + globalNonCompliant
  const globalComplianceRate =
    globalEvaluated > 0 ? Math.round((globalCompliant / globalEvaluated) * 1000) / 10 : 100

  const resolvedOfficeName =
    officeId === '00000000-0000-0000-0000-000000000001'
      ? 'Administrative Office'
      : officeId === '00000000-0000-0000-0000-000000000002'
      ? 'OSAS'
      : officeId === '00000000-0000-0000-0000-000000000003'
      ? 'Academic Office'
      : 'All Offices'

  return {
    officeId: officeId || 'ALL',
    officeName: resolvedOfficeName,
    period,
    periodLabel: range.label,
    generatedAt: new Date().toISOString(),
    totalServicesEvaluated: records.length,
    globalCompliantCount: globalCompliant,
    globalNonCompliantCount: globalNonCompliant,
    globalPendingCount: globalPending,
    globalComplianceRate: globalComplianceRate,
    records,
  }
}
