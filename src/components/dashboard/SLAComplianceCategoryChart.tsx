import { useMemo } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Chip,
  Tooltip,
} from '@mui/material'
import { CheckCircle2, XCircle, Clock, BarChart2 } from 'lucide-react'
import type { Transaction } from '@/types'

interface SLAComplianceCategoryChartProps {
  transactions: Transaction[]
}

interface CategorySlaStats {
  category: string
  total: number
  compliant: number
  nonCompliant: number
  pending: number
  complianceRate: number
}

const COLOR_COMPLIANT = '#1D9E75'   // Green
const COLOR_NON_COMPLIANT = '#E24B4A' // Red
const COLOR_PENDING = '#BA7517'     // Amber/Orange

export function SLAComplianceCategoryChart({ transactions }: SLAComplianceCategoryChartProps) {
  const categoryStats = useMemo<CategorySlaStats[]>(() => {
    if (!transactions || transactions.length === 0) return []

    const map = new Map<string, { total: number; compliant: number; nonCompliant: number; pending: number }>()

    for (const t of transactions) {
      const category = t.service_category || 'General Service'
      const existing = map.get(category) || { total: 0, compliant: 0, nonCompliant: 0, pending: 0 }

      existing.total += 1

      if (t.sla_status === 'non_compliant' || t.is_sla_breached) {
        existing.nonCompliant += 1
      } else if (t.sla_status === 'compliant' || t.status === 'completed') {
        existing.compliant += 1
      } else {
        existing.pending += 1
      }

      map.set(category, existing)
    }

    const result: CategorySlaStats[] = []
    map.forEach((data, category) => {
      const evaluated = data.compliant + data.nonCompliant
      const rate = evaluated > 0 ? Math.round((data.compliant / evaluated) * 1000) / 10 : 100
      result.push({
        category,
        total: data.total,
        compliant: data.compliant,
        nonCompliant: data.nonCompliant,
        pending: data.pending,
        complianceRate: rate,
      })
    })

    // Sort by total volume descending
    return result.sort((a, b) => b.total - a.total)
  }, [transactions])

  if (categoryStats.length === 0) {
    return (
      <Card
        sx={{
          bgcolor: '#FFFFFF',
          borderRadius: '12px',
          borderTop: '4px solid #580000',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
        }}
      >
        <CardContent sx={{ p: 3, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '13px', color: 'text.secondary' }}>
            No transaction data available for SLA category breakdown.
          </Typography>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card
      sx={{
        bgcolor: '#FFFFFF',
        borderRadius: '12px',
        borderTop: '4px solid #580000',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
      }}
    >
      <Box
        sx={{
          p: 3,
          pb: 2,
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          gap: 1.5,
          borderBottom: '1px solid #F3F4F6',
        }}
      >
        <Box>
          <Typography
            variant="subtitle1"
            sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1, color: '#1F2937' }}
          >
            <BarChart2 style={{ width: 20, height: 20, color: '#580000' }} />
            SLA Compliance Breakdown by Service Category
          </Typography>
          <Typography sx={{ fontSize: '12px', color: 'text.secondary', mt: '2px' }}>
            Real-time compliance breakdown per service category (EMS-021)
          </Typography>
        </Box>

        {/* Legend */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: COLOR_COMPLIANT }} />
            <Typography sx={{ fontSize: '11.5px', color: '#4B5563', fontWeight: 600 }}>Compliant</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: COLOR_NON_COMPLIANT }} />
            <Typography sx={{ fontSize: '11.5px', color: '#4B5563', fontWeight: 600 }}>Non-Compliant</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: COLOR_PENDING }} />
            <Typography sx={{ fontSize: '11.5px', color: '#4B5563', fontWeight: 600 }}>Pending SLA</Typography>
          </Box>
        </Box>
      </Box>

      <CardContent sx={{ p: 3, pt: 2.5 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {categoryStats.map((item) => {
            const compPct = (item.compliant / item.total) * 100
            const nonCompPct = (item.nonCompliant / item.total) * 100
            const pendPct = (item.pending / item.total) * 100

            // Badge color based on rate
            const badgeBg =
              item.complianceRate >= 90
                ? 'rgba(29,158,117,0.1)'
                : item.complianceRate >= 75
                ? 'rgba(186,117,23,0.1)'
                : 'rgba(226,75,74,0.1)'
            const badgeColor =
              item.complianceRate >= 90 ? COLOR_COMPLIANT : item.complianceRate >= 75 ? COLOR_PENDING : COLOR_NON_COMPLIANT

            return (
              <Box key={item.category} sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                {/* Header row: category title + stats badges */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography sx={{ fontSize: '13.5px', fontWeight: 700, color: '#1F2937' }}>
                      {item.category}
                    </Typography>
                    <Chip
                      label={`${item.total} total`}
                      size="small"
                      sx={{
                        fontSize: '11px',
                        fontWeight: 600,
                        height: 20,
                        bgcolor: '#F3F4F6',
                        color: '#4B5563',
                      }}
                    />
                  </Box>

                  {/* Percentage Chip + breakdown counters */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '12px' }}>
                      <Tooltip title={`${item.compliant} Compliant`}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, color: COLOR_COMPLIANT, fontWeight: 600 }}>
                          <CheckCircle2 style={{ width: 14, height: 14 }} />
                          <span>{item.compliant}</span>
                        </Box>
                      </Tooltip>
                      {item.nonCompliant > 0 && (
                        <Tooltip title={`${item.nonCompliant} Non-Compliant / Breached`}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, color: COLOR_NON_COMPLIANT, fontWeight: 600 }}>
                            <XCircle style={{ width: 14, height: 14 }} />
                            <span>{item.nonCompliant}</span>
                          </Box>
                        </Tooltip>
                      )}
                      {item.pending > 0 && (
                        <Tooltip title={`${item.pending} Pending SLA Computation`}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, color: COLOR_PENDING, fontWeight: 600 }}>
                            <Clock style={{ width: 14, height: 14 }} />
                            <span>{item.pending}</span>
                          </Box>
                        </Tooltip>
                      )}
                    </Box>

                    <Chip
                      label={`${item.complianceRate}% SLA Compliance`}
                      size="small"
                      sx={{
                        fontSize: '11.5px',
                        fontWeight: 700,
                        bgcolor: badgeBg,
                        color: badgeColor,
                        border: `1px solid ${badgeColor}33`,
                      }}
                    />
                  </Box>
                </Box>

                {/* Multi-segment progress bar */}
                <Tooltip
                  title={`Compliant: ${item.compliant} (${Math.round(compPct)}%) | Non-Compliant: ${item.nonCompliant} (${Math.round(nonCompPct)}%) | Pending: ${item.pending} (${Math.round(pendPct)}%)`}
                >
                  <Box
                    sx={{
                      width: '100%',
                      height: 12,
                      bgcolor: '#E5E7EB',
                      borderRadius: 6,
                      display: 'flex',
                      overflow: 'hidden',
                      boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.06)',
                    }}
                  >
                    {compPct > 0 && (
                      <Box
                        sx={{
                          width: `${compPct}%`,
                          bgcolor: COLOR_COMPLIANT,
                          transition: 'width 0.5s ease-in-out',
                        }}
                      />
                    )}
                    {nonCompPct > 0 && (
                      <Box
                        sx={{
                          width: `${nonCompPct}%`,
                          bgcolor: COLOR_NON_COMPLIANT,
                          transition: 'width 0.5s ease-in-out',
                        }}
                      />
                    )}
                    {pendPct > 0 && (
                      <Box
                        sx={{
                          width: `${pendPct}%`,
                          bgcolor: COLOR_PENDING,
                          transition: 'width 0.5s ease-in-out',
                        }}
                      />
                    )}
                  </Box>
                </Tooltip>
              </Box>
            )
          })}
        </Box>
      </CardContent>
    </Card>
  )
}
