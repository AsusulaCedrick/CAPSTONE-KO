import { useState, useMemo } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  InputAdornment,
  IconButton,
  Grid,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import SearchIcon from '@mui/icons-material/Search'
import BusinessCenterOutlinedIcon from '@mui/icons-material/BusinessCenterOutlined'
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined'
import ErrorOutlinedIcon from '@mui/icons-material/ErrorOutlined'
import StarIcon from '@mui/icons-material/Star'
import StarHalfIcon from '@mui/icons-material/StarHalf'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'

import type { Transaction } from '@/types'
import type { ServicePerformanceSummary } from '@/services/planningStandardApi'
import { computeSlaRatings, formatSlaDuration } from '@/utils/slaRatingCalculator'
import { TransactionCalculationDetailModal } from './TransactionCalculationDetailModal'

interface ServiceTransactionsModalProps {
  open: boolean
  onClose: () => void
  serviceSummary: ServicePerformanceSummary | null
  allTransactions: Transaction[]
}

function StarRatingDisplay({ score }: { score: number }) {
  const rounded = Math.round(score * 10) / 10
  const stars = []

  for (let i = 1; i <= 5; i++) {
    if (rounded >= i) {
      stars.push(
        <StarIcon key={i} sx={{ fontSize: 16, color: '#FFD700' }} />
      )
    } else if (rounded >= i - 0.5) {
      stars.push(
        <StarHalfIcon key={i} sx={{ fontSize: 16, color: '#FFD700' }} />
      )
    } else {
      stars.push(
        <StarIcon key={i} sx={{ fontSize: 16, color: '#CBD5E1' }} />
      )
    }
  }

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>{stars}</Box>
      <Typography variant="caption" sx={{ fontWeight: 800, color: '#1E293B', fontFamily: 'monospace', ml: 0.5 }}>
        {score.toFixed(1)} / 5.0
      </Typography>
    </Box>
  )
}

export function ServiceTransactionsModal({
  open,
  onClose,
  serviceSummary,
  allTransactions,
}: ServiceTransactionsModalProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTxnForDetail, setSelectedTxnForDetail] = useState<Transaction | null>(null)

  // Filter transactions belonging ONLY to this service using robust ID and cleaned name matching
  const serviceTransactions = useMemo(() => {
    if (!serviceSummary) return []
    const sName = serviceSummary.serviceName.replace(/\s+/g, ' ').toLowerCase().trim()

    return allTransactions.filter((t) => {
      if (t.status !== 'completed') return false
      if (t.service_id && t.service_id === serviceSummary.serviceId) return true
      if (!t.service_name) return false
      const tName = t.service_name.replace(/\s+/g, ' ').toLowerCase().trim()
      return (
        tName === sName ||
        tName.startsWith(sName) ||
        sName.startsWith(tName) ||
        tName.includes(sName) ||
        sName.includes(tName)
      )
    })
  }, [serviceSummary, allTransactions])

  // Filtered transactions search
  const filteredTxns = useMemo(() => {
    if (!searchQuery.trim()) return serviceTransactions
    const q = searchQuery.toLowerCase().trim()
    return serviceTransactions.filter(
      (t) =>
        t.id.toLowerCase().includes(q) ||
        (t.client_name && t.client_name.toLowerCase().includes(q)) ||
        (t.office_name && t.office_name.toLowerCase().includes(q))
    )
  }, [serviceTransactions, searchQuery])

  if (!serviceSummary) return null

  const targetSeconds = serviceSummary.slaTargetMinutes * 60

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="lg"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: '16px',
              overflow: 'hidden',
            },
          },
        }}
      >
        {/* Header */}
        <DialogTitle
          sx={{
            bgcolor: '#580000',
            color: 'white',
            py: 2.5,
            px: 3.5,
            display: 'flex',
            justify: 'space-between',
            alignItems: 'center',
            background: 'linear-gradient(135deg, #580000 0%, #3D0000 100%)',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <BusinessCenterOutlinedIcon sx={{ color: '#FFD700', fontSize: 28 }} />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 800, fontFamily: 'DM Serif Display, Georgia, serif', lineHeight: 1.2 }}>
                {serviceSummary.serviceName}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                Category: <strong>{serviceSummary.category}</strong> | Target SLA: <strong>{serviceSummary.slaTargetMinutes}m</strong> ({targetSeconds}s)
              </Typography>
            </Box>
          </Box>
          <IconButton onClick={onClose} sx={{ color: 'white' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 3.5, bgcolor: '#F8FAFC' }}>
          {/* Section 1: Aggregated Overall Calculation Banner */}
          <Paper
            elevation={0}
            sx={{
              p: 3,
              mb: 3,
              borderRadius: '12px',
              border: '1.5px solid #CBD5E1',
              bgcolor: 'white',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#580000', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Overall Service SLA Performance Calculations
              </Typography>
              <Chip
                label={`${serviceSummary.overallPercentage.toFixed(1)}% SLA Compliance`}
                sx={{
                  fontWeight: 800,
                  fontSize: '13px',
                  bgcolor: serviceSummary.overallPercentage >= 85 ? '#ECFDF5' : '#FEF2F2',
                  color: serviceSummary.overallPercentage >= 85 ? '#047857' : '#B91C1C',
                  border: `1px solid ${serviceSummary.overallPercentage >= 85 ? '#A7F3D0' : '#FECACA'}`,
                }}
              />
            </Box>

            <Grid container spacing={2}>
              {/* Total Completed Volume */}
              <Grid size={{ xs: 12, sm: 3 }}>
                <Box sx={{ p: 2, borderRadius: '8px', bgcolor: '#F1F5F9', border: '1px solid #E2E8F0' }}>
                  <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block', textTransform: 'uppercase' }}>
                    Completed Volume
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 800, color: '#1E293B', mt: 0.5 }}>
                    {serviceSummary.totalVolume}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#64748B' }}>
                    {serviceSummary.breachedCount} breached SLA target
                  </Typography>
                </Box>
              </Grid>

              {/* Aggregated Timeliness */}
              <Grid size={{ xs: 12, sm: 3 }}>
                <Box sx={{ p: 2, borderRadius: '8px', bgcolor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block', textTransform: 'uppercase' }}>
                    Aggregated Timeliness
                  </Typography>
                  <Box sx={{ mt: 0.8 }}>
                    <StarRatingDisplay score={serviceSummary.timelinessScore} />
                  </Box>
                  <Typography variant="caption" sx={{ color: '#64748B', display: 'block', mt: 0.5 }}>
                    SLA Time Processing Score
                  </Typography>
                </Box>
              </Grid>

              {/* Aggregated Quality */}
              <Grid size={{ xs: 12, sm: 3 }}>
                <Box sx={{ p: 2, borderRadius: '8px', bgcolor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block', textTransform: 'uppercase' }}>
                    Aggregated Quality
                  </Typography>
                  <Box sx={{ mt: 0.8 }}>
                    <StarRatingDisplay score={serviceSummary.qualityScore} />
                  </Box>
                  <Typography variant="caption" sx={{ color: '#64748B', display: 'block', mt: 0.5 }}>
                    Adherence & Compliance Score
                  </Typography>
                </Box>
              </Grid>

              {/* Aggregated Effectiveness */}
              <Grid size={{ xs: 12, sm: 3 }}>
                <Box sx={{ p: 2, borderRadius: '8px', bgcolor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block', textTransform: 'uppercase' }}>
                    Aggregated Effectiveness
                  </Typography>
                  <Box sx={{ mt: 0.8 }}>
                    <StarRatingDisplay score={serviceSummary.effectivenessScore} />
                  </Box>
                  <Typography variant="caption" sx={{ color: '#64748B', display: 'block', mt: 0.5 }}>
                    Outcome & Resolution Score
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </Paper>

          {/* Section 2: Completed Transactions List for this Service */}
          <Paper elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '12px', bgcolor: 'white', overflow: 'hidden' }}>
            <Box sx={{ p: 2.5, borderBottom: '1px solid #E2E8F0', bgcolor: '#FAFAFA', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1E293B' }}>
                Service Transactions Audit List ({serviceTransactions.length})
              </Typography>

              <TextField
                size="small"
                placeholder="Search Txn #, Client..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ width: 280, bgcolor: 'white' }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon sx={{ color: '#94A3B8', fontSize: 18 }} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Box>

            <TableContainer sx={{ maxHeight: 380 }}>
              <Table stickyHeader sx={{ minWidth: 750 }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ bgcolor: '#580000', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', py: 1.5 }}>
                      Transaction #
                    </TableCell>
                    <TableCell sx={{ bgcolor: '#580000', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', py: 1.5 }}>
                      Client Name
                    </TableCell>
                    <TableCell sx={{ bgcolor: '#580000', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', py: 1.5 }}>
                      Processing Duration vs Target
                    </TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#580000', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', py: 1.5 }}>
                      SLA Status
                    </TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#580000', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', py: 1.5 }}>
                      Timeliness
                    </TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#580000', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', py: 1.5 }}>
                      Action
                    </TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {filteredTxns.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 6, color: '#64748B' }}>
                        No completed transactions recorded for this service.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTxns.map((txn) => {
                      const sla = computeSlaRatings(
                        txn.time_in,
                        txn.time_out,
                        txn.sla_target_seconds,
                        txn.documentary_status,
                        txn.created_at,
                        txn.is_sla_breached,
                        txn.sla_status
                      )

                      return (
                        <TableRow
                          key={txn.id}
                          hover
                          onClick={() => setSelectedTxnForDetail(txn)}
                          sx={{
                            cursor: 'pointer',
                            '&:hover': { bgcolor: 'rgba(88, 0, 0, 0.04)' },
                            transition: 'background-color 0.15s ease',
                          }}
                        >
                          <TableCell sx={{ fontFamily: 'monospace', fontWeight: 800, color: '#580000' }}>
                            {txn.id}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600, color: '#1E293B' }}>
                            {txn.client_name || 'N/A'}
                          </TableCell>
                          <TableCell sx={{ color: '#334155', fontSize: '13px' }}>
                            <Typography variant="body2" sx={{ fontSize: '13px', fontWeight: 600 }}>
                              {formatSlaDuration(sla.actualProcessingSeconds)}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontSize: '11px' }}>
                              Target: {formatSlaDuration(sla.pssTargetSeconds)}
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            <Chip
                              icon={sla.isCompliant ? <CheckCircleOutlinedIcon style={{ fontSize: 14, color: '#15803D' }} /> : <ErrorOutlinedIcon style={{ fontSize: 14, color: '#B91C1C' }} />}
                              label={sla.isCompliant ? 'Compliant' : 'Breached'}
                              size="small"
                              sx={{
                                bgcolor: sla.isCompliant ? '#DCFCE7' : '#FEE2E2',
                                color: sla.isCompliant ? '#15803D' : '#B91C1C',
                                fontWeight: 800,
                                fontSize: '11px',
                              }}
                            />
                          </TableCell>
                          <TableCell align="center">
                            <Chip
                              label={`⭐ ${sla.timelinessRating.toFixed(2)}`}
                              size="small"
                              sx={{
                                bgcolor: '#FFFBEB',
                                color: '#B45309',
                                fontWeight: 800,
                                fontSize: '11.5px',
                                border: '1px solid #FDE68A',
                              }}
                            />
                          </TableCell>
                          <TableCell align="center">
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 14 }} />}
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedTxnForDetail(txn)
                              }}
                              sx={{
                                color: '#580000',
                                borderColor: '#C8960C',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                textTransform: 'none',
                                py: 0.3,
                                px: 1.2,
                                '&:hover': { bgcolor: '#FFFBEB', borderColor: '#580000' },
                              }}
                            >
                              Calculation Audit
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </DialogContent>

        <DialogActions sx={{ p: 2.5, bgcolor: '#FAFAFA', borderTop: '1px solid #E2E8F0' }}>
          <Button variant="contained" onClick={onClose} sx={{ bgcolor: '#580000', color: 'white', fontWeight: 700, px: 3, '&:hover': { bgcolor: '#400000' } }}>
            Close Service Audit
          </Button>
        </DialogActions>
      </Dialog>

      {/* Nested Dedicated Transaction Calculation Detail Modal */}
      <TransactionCalculationDetailModal
        open={Boolean(selectedTxnForDetail)}
        onClose={() => setSelectedTxnForDetail(null)}
        transaction={selectedTxnForDetail}
      />
    </>
  )
}

export default ServiceTransactionsModal
