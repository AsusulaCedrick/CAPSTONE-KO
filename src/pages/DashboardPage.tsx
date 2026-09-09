import { useEffect, useState, useCallback, useMemo, type ElementType } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList, Clock, AlertTriangle, TrendingUp,
  CheckCircle2, XCircle, Activity, ArrowRight, Eye, UserCheck,
  RefreshCw, Calendar, Building2,
} from 'lucide-react'
import { useAuth } from '@/auth/AuthContext'
import { usePermissions, applyRbacFilter } from '@/utils/rbac'
import { getTransactionsApi } from '@/api'
import type { DashboardStats, Transaction } from '@/types'
import { getPeriodDateRange } from '@/services/planningStandardApi'
import { TopBar } from '@/components/layout/TopBar'
import { StatusBadge, SLABadge, DocumentaryBadge } from '@/components/shared/StatusBadge'
import { formatDateTime, formatDuration } from '@/utils/timeUtils'
import {
  Box, Typography, Card, CardContent, Grid, Chip,
  Select, MenuItem, FormControl, Tooltip,
} from '@mui/material'
import { SLAComplianceCategoryChart } from '@/components/dashboard/SLAComplianceCategoryChart'

const T = {
  blue: '#3B82F6',
  slate400: '#94A3B8',
  green: '#1D9E75',
  red: '#E24B4A',
  maroon: '#580000',
}

// ─── EMS-020: Dashboard period types (superset of EvaluationPeriodType) ──────────────────
// These are dashboard-specific. DAILY/WEEKLY/MONTHLY/QUARTERLY are NOT in
// planningStandardApi's EvaluationPeriodType, so we handle them locally.
type DashPeriodType = 'ALL_TIME' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY'

const PERIOD_OPTIONS: { label: string; value: DashPeriodType }[] = [
  { label: 'All Time',     value: 'ALL_TIME'  },
  { label: 'Today',        value: 'DAILY'     },
  { label: 'This Week',    value: 'WEEKLY'    },
  { label: 'This Month',   value: 'MONTHLY'   },
  { label: 'This Quarter', value: 'QUARTERLY' },
]

// ─── EMS-020: OPCR Evaluator office options ───────────────────────────────────
const OFFICE_OPTIONS = [
  { label: 'All Offices',          value: undefined },
  { label: 'Administrative Office',value: 'off-1' },
  { label: 'Academic Office',      value: 'off-2' },
  { label: 'OSAS',                 value: 'off-3' },
]

interface InteractiveCardProps {
  accentColor: string
  children: React.ReactNode
  borderColor?: string
}

function InteractiveCard({ accentColor, children, borderColor }: InteractiveCardProps) {
  const [hovered, setHovered] = useState(false)
  return (
    <Card
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      sx={{
        borderTop: `4px solid ${accentColor}`,
        borderColor: borderColor || 'divider',
        transition: 'all 0.3s ease-in-out',
        boxShadow: hovered
          ? '0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -2px rgba(0, 0, 0, 0.04)'
          : '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
        transform: hovered ? 'translateY(-2px)' : 'translateY(0)',
        borderRadius: '12px',
        flexShrink: 0,
      }}
    >
      {children}
    </Card>
  )
}

interface StatCardProps {
  title: string
  value: string | number
  sub?: string
  icon: ElementType
  variant?: 'default' | 'danger' | 'success' | 'warning'
  accentColor: string
}

function StatCard({ title, value, sub, icon: Icon, variant = 'default', accentColor }: StatCardProps) {
  const colors = {
    default: { color: '#580000', bg: 'rgba(88, 0, 0, 0.08)' },
    danger: { color: '#E24B4A', bg: 'rgba(226, 75, 74, 0.08)' },
    success: { color: '#1D9E75', bg: 'rgba(29, 158, 117, 0.08)' },
    warning: { color: '#BA7517', bg: 'rgba(186, 117, 23, 0.08)' },
  }[variant]

  return (
    <Card
      sx={{
        bgcolor: '#FFFFFF',
        borderRadius: '8px',
        borderTop: `4px solid ${accentColor}`,
        borderLeft: 'none',
        borderRight: 'none',
        borderBottom: 'none',
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        transition: 'all 0.2s ease',
        cursor: 'pointer',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
          borderColor: '#D1D5DB',
          borderTopColor: accentColor,
        },
      }}
    >
      <CardContent sx={{ p: '16px', flexGrow: 1, display: 'flex', flexDirection: 'column', '&:last-child': { pb: '16px !important' } }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexGrow: 1 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexGrow: 1, alignSelf: 'stretch' }}>
            <Box>
              <Typography sx={{ fontSize: '12px', color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {title}
              </Typography>
              <Typography sx={{ fontSize: '28px', fontWeight: 700, color: 'text.primary', mt: '4px', lineHeight: 1.1 }}>
                {value}
              </Typography>
            </Box>
            {sub ? (
              <Typography sx={{ fontSize: '11.5px', color: 'text.secondary', mt: '8px', display: 'block' }}>
                {sub}
              </Typography>
            ) : (
              <Typography sx={{ fontSize: '11.5px', color: 'transparent', mt: '8px', display: 'block', userSelect: 'none' }}>
                &nbsp;
              </Typography>
            )}
          </Box>
          <Box sx={{ p: 1.2, borderRadius: '8px', color: colors.color, bgcolor: colors.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Icon style={{ width: 20, height: 20 }} />
          </Box>
        </Box>
      </CardContent>
    </Card>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const permissions = usePermissions()

  // ── EMS-020: Period filter state ────────────────────────────────────────────
  const [periodFilter, setPeriodFilter] = useState<DashPeriodType>('ALL_TIME')

  // ── EMS-020: Evaluator office selector (only active when isReadOnly) ────────
  const [selectedOfficeId, setSelectedOfficeId] = useState<string | undefined>(undefined)

  // ── EMS-020: Auto-refresh timestamp ─────────────────────────────────────────
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>('')

  const [allTxns, setAllTxns] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)

  // ── EMS-020: Core data fetch (extracted so it can be called by setInterval) ─
  const fetchData = useCallback(async () => {
    try {
      const txns = await getTransactionsApi()
      setAllTxns(Array.isArray(txns) ? txns : [])
      setLastRefreshedAt(
        new Date().toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      )
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
      setAllTxns([])
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial load + auto-refresh every 60 seconds (EMS-020 AC-1)
  useEffect(() => {
    setLoading(true)
    fetchData()
    const intervalId = setInterval(fetchData, 60_000)
    return () => clearInterval(intervalId)
  }, [fetchData])

  // ── EMS-020: Client-side office & period filter on transactions ──────────────
  const visibleTxns = useMemo(() => {
    let list = allTxns

    // Apply Evaluator office filter if selected
    if (permissions.isReadOnly && selectedOfficeId) {
      list = list.filter((t) => {
        if (selectedOfficeId === 'off-1' || selectedOfficeId === '00000000-0000-0000-0000-000000000001' || selectedOfficeId === 'ADMIN_OFFICE') {
          return (
            t.office_id === 'off-1' ||
            t.office_id === '00000000-0000-0000-0000-000000000001' ||
            t.office_name === 'Administrative Office' ||
            !t.office_name
          )
        }
        if (selectedOfficeId === 'off-2' || selectedOfficeId === '00000000-0000-0000-0000-000000000002' || selectedOfficeId === 'ACADEMIC_OFFICE') {
          return (
            t.office_id === 'off-2' ||
            t.office_id === '00000000-0000-0000-0000-000000000002' ||
            t.office_name === 'Academic Office'
          )
        }
        if (selectedOfficeId === 'off-3' || selectedOfficeId === '00000000-0000-0000-0000-000000000003' || selectedOfficeId === 'OSAS') {
          return (
            t.office_id === 'off-3' ||
            t.office_id === '00000000-0000-0000-0000-000000000003' ||
            t.office_name === 'OSAS' ||
            t.office_name === 'Office of Student Affairs and Services'
          )
        }
        return t.office_id === selectedOfficeId || t.office_name === selectedOfficeId
      })
    }

    // Apply period window filter (client-side)
    if (periodFilter !== 'ALL_TIME') {
      const now = new Date()
      let startDate: Date
      let endDate: Date = now

      if (periodFilter === 'DAILY') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)
      } else if (periodFilter === 'WEEKLY') {
        startDate = new Date(now)
        startDate.setDate(now.getDate() - now.getDay())
        startDate.setHours(0, 0, 0, 0)
      } else if (periodFilter === 'MONTHLY') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
      } else if (periodFilter === 'QUARTERLY') {
        const quarter = Math.floor(now.getMonth() / 3)
        startDate = new Date(now.getFullYear(), quarter * 3, 1)
      } else {
        // Q1-Q4, SEM_1, SEM_2, ANNUAL — delegate to existing getPeriodDateRange
        try {
          const range = getPeriodDateRange(periodFilter as Parameters<typeof getPeriodDateRange>[0])
          startDate = range.startDate
          endDate = range.endDate
        } catch {
          startDate = new Date(0) // fallback: show all
        }
      }
      list = list.filter((t) => new Date(t.time_in) >= startDate && new Date(t.time_in) <= endDate)
    }

    // Apply RBAC post-filter: staff sees only own-assigned records
    return applyRbacFilter(list, user?.name, permissions)
  }, [allTxns, selectedOfficeId, periodFilter, user, permissions])

  // Compute stats dynamically from visibleTxns for reactive KPI updates
  const stats = useMemo<DashboardStats>(() => {
    const total = visibleTxns.length
    const pending = visibleTxns.filter((t) => t.status === 'pending').length
    const in_progress = visibleTxns.filter((t) => t.status === 'in_progress').length
    const completed = visibleTxns.filter((t) => t.status === 'completed').length
    const compliant = visibleTxns.filter((t) => t.sla_status === 'compliant').length
    const non_compliant = visibleTxns.filter((t) => t.sla_status === 'non_compliant' || t.is_sla_breached).length
    const pending_computation = visibleTxns.filter((t) => t.sla_status === 'pending_computation').length
    const sla_breach_count = visibleTxns.filter((t) => t.is_sla_breached).length
    const compliance_rate = completed > 0 ? Math.round((compliant / completed) * 100) : (total > 0 ? Math.round((compliant / total) * 100) : 0)

    return {
      total_transactions: total,
      pending,
      in_progress,
      completed,
      compliant,
      non_compliant,
      pending_computation,
      sla_breach_count,
      compliance_rate,
    }
  }, [visibleTxns])

  const breaches = useMemo(() => visibleTxns.filter((t) => t.is_sla_breached), [visibleTxns])
  const recent = useMemo(
    () => [...visibleTxns].sort((a, b) => new Date(b.time_in).getTime() - new Date(a.time_in).getTime()),
    [visibleTxns]
  )

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '256px' }}>
        <Box
          sx={{
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            border: '4px solid #580000',
            borderTopColor: 'transparent',
            animation: 'spin 1s linear infinite',
            '@keyframes spin': {
              '0%': { transform: 'rotate(0deg)' },
              '100%': { transform: 'rotate(360deg)' },
            }
          }}
        />
      </Box>
    )
  }

  const hasRecords = stats && stats.total_transactions > 0

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: '#F5F7FA' }}>
      <TopBar />

      <Box sx={{ flex: 1, pt: '24px', pb: '24px', pl: '24px', pr: '8px', overflowY: 'auto', scrollbarGutter: 'stable', display: 'flex', flexDirection: 'column', gap: 3 }}>

        {/* ── Page Title Row ── */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>

          {/* Left: Title + role badge chips */}
          <Box>
            <Typography variant="h5" sx={{ fontFamily: "'DM Serif Display', Georgia, serif", color: '#0F172A', fontWeight: 500 }}>
              Monitoring Overview
            </Typography>
            {/* Role-scoped data context badge */}
            {permissions.isReadOnly && (
              <Chip
                icon={<Eye style={{ width: 11, height: 11 }} />}
                label="All Offices · Read-only (OPCR Evaluator)"
                size="small"
                sx={{ mt: 0.8, bgcolor: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A', fontWeight: 600, fontSize: '10px', '& .MuiChip-icon': { color: 'inherit' } }}
              />
            )}
            {permissions.mustFilterByAssignee && (
              <Chip
                icon={<UserCheck style={{ width: 11, height: 11 }} />}
                label={`Showing only your assigned transactions · ${user?.office_name}`}
                size="small"
                sx={{ mt: 0.8, bgcolor: 'rgba(88,0,0,0.06)', color: '#580000', border: '1px solid rgba(88,0,0,0.2)', fontWeight: 600, fontSize: '10px', '& .MuiChip-icon': { color: 'inherit' } }}
              />
            )}
          </Box>

          {/* Right: Period filter dropdown + last-refreshed label (EMS-020 AC-1) */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            {/* Last updated timestamp */}
            {lastRefreshedAt && (
              <Tooltip title="Auto-refreshes every 60 seconds" placement="top">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'default' }}>
                  <RefreshCw style={{ width: 11, height: 11, color: '#9CA3AF' }} />
                  <Typography sx={{ fontSize: '10px', color: '#9CA3AF', fontWeight: 500 }}>
                    Updated {lastRefreshedAt}
                  </Typography>
                </Box>
              </Tooltip>
            )}

            {/* Period selector */}
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <Select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value as DashPeriodType)}
                displayEmpty
                startAdornment={<Calendar style={{ width: 13, height: 13, color: '#6B7280', marginRight: 6 }} />}
                sx={{
                  fontSize: '12px', fontWeight: 600, bgcolor: 'white',
                  borderRadius: '8px', height: '34px',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E5E7EB' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#580000' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#580000' },
                }}
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: '12px' }}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </Box>

        {/* ── EMS-020 AC-2: OPCR Evaluator Office Selector ── */}
        {permissions.isReadOnly && (
          <Box sx={{
            display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap',
            p: 1.5, bgcolor: '#FFFBEB', borderRadius: '10px',
            border: '1px solid #FDE68A',
          }}>
            <Building2 style={{ width: 14, height: 14, color: '#B45309' }} />
            <Typography sx={{ fontSize: '12px', fontWeight: 600, color: '#B45309' }}>
              View data for:
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {OFFICE_OPTIONS.map((opt) => (
                <Chip
                  key={opt.label}
                  label={opt.label}
                  size="small"
                  onClick={() => setSelectedOfficeId(opt.value)}
                  sx={{
                    cursor: 'pointer',
                    fontSize: '11px', fontWeight: 600,
                    bgcolor: selectedOfficeId === opt.value
                      ? '#B45309' : 'white',
                    color: selectedOfficeId === opt.value
                      ? 'white' : '#6B7280',
                    border: '1px solid',
                    borderColor: selectedOfficeId === opt.value
                      ? '#B45309' : '#E5E7EB',
                    transition: 'all 0.2s',
                    '&:hover': {
                      bgcolor: selectedOfficeId === opt.value
                        ? '#92400E' : '#F3F4F6',
                    },
                  }}
                />
              ))}
            </Box>
          </Box>
        )}

        {/* ── SECTION 1: Transactions Overview ── */}
        <Box sx={{ flexShrink: 0 }}>
          <Typography sx={{
            fontSize: '12px', fontWeight: 600, color: '#6B7280',
            textTransform: 'uppercase', letterSpacing: '0.08em', mb: '12px',
          }}>
            Transactions Overview
          </Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="Total Transactions"
                value={stats ? stats.total_transactions : 0}
                icon={ClipboardList}
                accentColor="#580000"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="In Progress"
                value={stats ? stats.in_progress : 0}
                sub={`${stats?.pending ?? 0} pending`}
                icon={Activity}
                accentColor="#1B3A6B"
                variant="warning"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="Compliance Rate"
                value={stats ? `${stats.compliance_rate}%` : '0%'}
                sub={`${stats?.compliant ?? 0} compliant`}
                icon={TrendingUp}
                accentColor="#1D9E75"
                variant="success"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard
                title="SLA Breaches"
                value={stats ? stats.sla_breach_count : 0}
                sub="needs attention"
                icon={AlertTriangle}
                accentColor="#E24B4A"
                variant="danger"
              />
            </Grid>
          </Grid>
        </Box>

        {/* ── SECTION 2: Evaluation Period Overview ── */}
        <Box sx={{ flexShrink: 0 }}>
          <Typography sx={{
            fontSize: '12px', fontWeight: 600, color: '#6B7280',
            textTransform: 'uppercase', letterSpacing: '0.08em',
            mt: 0, mb: '12px',
          }}>
            Evaluation Period Overview
          </Typography>
          <Grid container spacing={3}>
            {/* Compliant */}
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card sx={{
                bgcolor: '#FFFFFF', borderRadius: '8px',
                borderTop: '4px solid #1D9E75', borderLeft: 'none', borderRight: 'none', borderBottom: 'none',
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)', height: '100%',
                display: 'flex', flexDirection: 'column',
                transition: 'all 0.2s ease', cursor: 'pointer',
                '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 4px 12px rgba(0,0,0,0.12)', borderColor: '#D1D5DB', borderTopColor: '#1D9E75' },
              }}>
                <CardContent sx={{ p: '16px', flexGrow: 1, display: 'flex', flexDirection: 'column', '&:last-child': { pb: '16px !important' } }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexGrow: 1 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexGrow: 1, alignSelf: 'stretch' }}>
                      <Box>
                        <Typography sx={{ fontSize: '12px', color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Compliant</Typography>
                        <Typography sx={{ fontSize: '28px', fontWeight: 700, color: '#1D9E75', mt: '4px', lineHeight: 1.1 }}>
                          {stats ? stats.compliant : 0}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontSize: '11.5px', color: 'transparent', mt: '8px', userSelect: 'none' }}>&nbsp;</Typography>
                    </Box>
                    <Box sx={{ p: 1.2, borderRadius: '8px', color: '#1D9E75', bgcolor: 'rgba(29,158,117,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <CheckCircle2 style={{ width: 20, height: 20 }} />
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Non-Compliant */}
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card sx={{
                bgcolor: '#FFFFFF', borderRadius: '8px',
                borderTop: '4px solid #E24B4A', borderLeft: 'none', borderRight: 'none', borderBottom: 'none',
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)', height: '100%',
                display: 'flex', flexDirection: 'column',
                transition: 'all 0.2s ease', cursor: 'pointer',
                '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 4px 12px rgba(0,0,0,0.12)', borderColor: '#D1D5DB', borderTopColor: '#E24B4A' },
              }}>
                <CardContent sx={{ p: '16px', flexGrow: 1, display: 'flex', flexDirection: 'column', '&:last-child': { pb: '16px !important' } }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexGrow: 1 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexGrow: 1, alignSelf: 'stretch' }}>
                      <Box>
                        <Typography sx={{ fontSize: '12px', color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Non-Compliant</Typography>
                        <Typography sx={{ fontSize: '28px', fontWeight: 700, color: '#E24B4A', mt: '4px', lineHeight: 1.1 }}>
                          {stats ? stats.non_compliant : 0}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontSize: '11.5px', color: 'transparent', mt: '8px', userSelect: 'none' }}>&nbsp;</Typography>
                    </Box>
                    <Box sx={{ p: 1.2, borderRadius: '8px', color: '#E24B4A', bgcolor: 'rgba(226,75,74,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <XCircle style={{ width: 20, height: 20 }} />
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Pending SLA */}
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card sx={{
                bgcolor: '#FFFFFF', borderRadius: '8px',
                borderTop: '4px solid #BA7517', borderLeft: 'none', borderRight: 'none', borderBottom: 'none',
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)', height: '100%',
                display: 'flex', flexDirection: 'column',
                transition: 'all 0.2s ease', cursor: 'pointer',
                '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 4px 12px rgba(0,0,0,0.12)', borderColor: '#D1D5DB', borderTopColor: '#BA7517' },
              }}>
                <CardContent sx={{ p: '16px', flexGrow: 1, display: 'flex', flexDirection: 'column', '&:last-child': { pb: '16px !important' } }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexGrow: 1 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexGrow: 1, alignSelf: 'stretch' }}>
                      <Box>
                        <Typography sx={{ fontSize: '12px', color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pending SLA</Typography>
                        <Typography sx={{ fontSize: '28px', fontWeight: 700, color: '#BA7517', mt: '4px', lineHeight: 1.1 }}>
                          {stats ? stats.pending_computation : 0}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontSize: '11.5px', color: 'transparent', mt: '8px', userSelect: 'none' }}>&nbsp;</Typography>
                    </Box>
                    <Box sx={{ p: 1.2, borderRadius: '8px', color: '#BA7517', bgcolor: 'rgba(186,117,23,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Clock style={{ width: 20, height: 20 }} />
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>

        {/* ── SECTION 2.5: SLA Compliance Breakdown by Service Category (EMS-021) ── */}
        <Box sx={{ flexShrink: 0 }}>
          <SLAComplianceCategoryChart transactions={visibleTxns} />
        </Box>

        {/* ── SECTION 3: Recent Transactions ── */}
        {/* SLA Breaches — EMS-012 */}
        {breaches.length > 0 && (
          <InteractiveCard accentColor={T.red} borderColor="rgba(226, 75, 74, 0.3)">
            <Box sx={{ p: 3, pb: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#E24B4A', display: 'flex', alignItems: 'center', gap: 1 }}>
                <AlertTriangle style={{ width: 18, height: 18 }} />
                SLA Breached Transactions ({breaches.length})
              </Typography>
            </Box>
            <CardContent sx={{ pt: 1, pb: '20px !important' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.2 }}>
                {breaches.map((t) => (
                  <Box
                    component={Link}
                    key={t.id}
                    to={`/transactions/${t.id}`}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      p: 2,
                      borderRadius: '8px',
                      textDecoration: 'none',
                      bgcolor: 'rgba(226, 75, 74, 0.04)',
                      borderLeft: '4px solid #E24B4A',
                      borderRight: '1px solid rgba(226, 75, 74, 0.1)',
                      borderTop: '1px solid rgba(226, 75, 74, 0.1)',
                      borderBottom: '1px solid rgba(226, 75, 74, 0.1)',
                      transition: 'all 0.2s',
                      '&:hover': {
                        bgcolor: 'rgba(226, 75, 74, 0.08)',
                      }
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '13.5px', fontWeight: 600, color: 'text.primary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.service_name}
                      </Typography>
                      <Typography sx={{ fontSize: '11.5px', color: 'text.secondary', mt: '2px' }}>
                        {t.client_name} · {t.office_name}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, shrink: 0, ml: 2 }}>
                      {t.processing_time_seconds !== null && (
                        <Typography sx={{ fontSize: '12px', color: '#E24B4A', fontWeight: 600 }}>
                          {formatDuration(t.processing_time_seconds)} / {formatDuration(t.sla_target_seconds)}
                        </Typography>
                      )}
                      <ArrowRight style={{ width: 16, height: 16, color: '#64748B' }} />
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </InteractiveCard>
        )}

        {/* Recent Transactions */}
        <Card
          sx={{
            borderTop: `4px solid ${T.maroon}`,
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
            borderRadius: '12px',
            flexShrink: 0,
          }}
        >
          <Box sx={{ p: 3, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Recent Transactions
            </Typography>
            <Box
              component={Link}
              to="/transactions"
              sx={{
                fontSize: '13px',
                color: '#580000',
                fontWeight: 700,
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                '&:hover': { textDecoration: 'underline' }
              }}
            >
              View all <ArrowRight style={{ width: 12, height: 12 }} />
            </Box>
          </Box>
          <CardContent sx={{ pt: 1, pb: '16px !important' }}>
            <Box sx={{
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '350px',
              overflowY: 'auto',
              pr: 1.5,
              '&::-webkit-scrollbar': {
                width: '6px',
              },
              '&::-webkit-scrollbar-track': {
                background: 'rgba(0, 0, 0, 0.03)',
                borderRadius: '8px',
              },
              '&::-webkit-scrollbar-thumb': {
                background: 'rgba(88, 0, 0, 0.2)',
                borderRadius: '8px',
                '&:hover': {
                  background: 'rgba(88, 0, 0, 0.4)',
                },
              },
            }}>
              {recent.length === 0 ? (
                <Typography sx={{ fontSize: '13px', color: 'text.secondary', textAlign: 'center', py: 4 }}>
                  No recent transactions yet.
                </Typography>
              ) : (
                recent.map((t, i) => (
                  <Box
                    component={Link}
                    key={t.id}
                    to={`/transactions/${t.id}`}
                    sx={{
                      display: 'flex',
                      flexDirection: { xs: 'column', sm: 'row' },
                      alignItems: { xs: 'flex-start', sm: 'center' },
                      justifyContent: 'space-between',
                      gap: { xs: 1.5, sm: 0 },
                      py: 2,
                      px: 1.5,
                      borderRadius: '8px',
                      textDecoration: 'none',
                      borderBottom: i < recent.length - 1 ? '1px solid #E5E7EB' : 0,
                      transition: 'background-color 0.2s',
                      '&:hover': {
                        bgcolor: 'rgba(0,0,0,0.02)',
                      }
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '13.5px', fontWeight: 600, color: 'text.primary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.service_name}
                      </Typography>
                      <Typography sx={{ fontSize: '11px', color: 'text.secondary', mt: '2px' }}>
                        {t.client_name} · {formatDateTime(t.time_in)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', justifyContent: { xs: 'flex-start', sm: 'flex-end' }, width: { xs: '100%', sm: 'auto' } }}>
                      <StatusBadge status={t.status} />
                      <DocumentaryBadge status={t.documentary_status} />
                      <SLABadge status={t.sla_status} isBreached={t.is_sla_breached} />
                    </Box>
                  </Box>
                ))
              )}
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  )
}
