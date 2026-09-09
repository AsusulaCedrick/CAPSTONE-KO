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
  Divider,
  IconButton,
  Grid,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import CalculateOutlinedIcon from '@mui/icons-material/CalculateOutlined'
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined'
import ErrorOutlinedIcon from '@mui/icons-material/ErrorOutlined'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined'
import BusinessIcon from '@mui/icons-material/Business'

import type { Transaction } from '@/types'
import { computeSlaRatings, formatSlaDuration } from '@/utils/slaRatingCalculator'

interface TransactionCalculationDetailModalProps {
  open: boolean
  onClose: () => void
  transaction: Transaction | null
}

export function TransactionCalculationDetailModal({
  open,
  onClose,
  transaction,
}: TransactionCalculationDetailModalProps) {
  if (!transaction) return null

  const slaResult = computeSlaRatings(
    transaction.time_in,
    transaction.time_out,
    transaction.sla_target_seconds,
    transaction.documentary_status,
    transaction.created_at,
    transaction.is_sla_breached,
    transaction.sla_status
  )

  const formattedTimeIn = transaction.time_in
    ? new Date(transaction.time_in).toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : 'N/A'

  const formattedTimeOut = transaction.time_out
    ? new Date(transaction.time_out).toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : 'N/A'

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: '14px',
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
          py: 2,
          px: 3,
          display: 'flex',
          justify: 'space-between',
          alignItems: 'center',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <CalculateOutlinedIcon sx={{ color: '#FFD700', fontSize: 26 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'DM Serif Display, Georgia, serif' }}>
            Transaction SLA Calculation & Audit Detail
          </Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: 'white' }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: 3, bgcolor: '#F8FAFC' }}>
        {/* Transaction Identity Card */}
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            mb: 3,
            borderRadius: '10px',
            border: '1px solid #E2E8F0',
            bgcolor: 'white',
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2 }}>
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Transaction Identifier
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 800, fontFamily: 'monospace', color: '#580000', mt: 0.3 }}>
                {transaction.id}
              </Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1E293B', mt: 0.5 }}>
                {transaction.service_name}
              </Typography>
            </Box>

            <Chip
              icon={slaResult.isCompliant ? <CheckCircleOutlinedIcon style={{ color: '#15803D' }} /> : <ErrorOutlinedIcon style={{ color: '#B91C1C' }} />}
              label={slaResult.isCompliant ? 'SLA Compliant Transaction' : 'SLA Breached Transaction'}
              sx={{
                bgcolor: slaResult.isCompliant ? '#DCFCE7' : '#FEE2E2',
                color: slaResult.isCompliant ? '#15803D' : '#B91C1C',
                border: `1px solid ${slaResult.isCompliant ? '#86EFAC' : '#FCA5A5'}`,
                fontWeight: 800,
                fontSize: '12px',
                py: 2,
              }}
            />
          </Box>

          <Divider sx={{ my: 2 }} />

          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 3 }}>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, color: '#64748B', mb: 0.3 }}>
                <BusinessIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption" sx={{ fontWeight: 600 }}>Office / Department</Typography>
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 700, color: '#1E293B' }}>
                {transaction.office_name || 'Administrative Office'}
              </Typography>
            </Box>

            {transaction.client_name && (
              <Box sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, color: '#64748B', mb: 0.3 }}>
                  <PersonOutlinedIcon sx={{ fontSize: 16 }} />
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>Client Name</Typography>
                </Box>
                <Typography variant="body2" sx={{ fontWeight: 700, color: '#1E293B' }}>
                  {transaction.client_name}
                </Typography>
              </Box>
            )}

            <Box sx={{ flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, color: '#64748B', mb: 0.3 }}>
                <AccessTimeIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption" sx={{ fontWeight: 600 }}>Documentary Status</Typography>
              </Box>
              <Chip
                label={transaction.documentary_status.replace('_', ' ').toUpperCase()}
                size="small"
                sx={{
                  bgcolor: '#F1F5F9',
                  color: '#334155',
                  fontWeight: 700,
                  fontSize: '11px',
                }}
              />
            </Box>
          </Box>
        </Paper>

        {/* Step 1: Time Measurement Breakdown */}
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            mb: 3,
            borderRadius: '10px',
            border: '1px solid #E2E8F0',
            bgcolor: 'white',
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#580000', mb: 2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            1. Service Turnaround Time Measurement
          </Typography>

          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2, alignItems: 'center', justifyContent: 'space-between', bgcolor: '#F8FAFC', p: 2, borderRadius: '8px', border: '1px solid #E2E8F0' }}>
            <Box sx={{ textAlign: 'center', flex: 1 }}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block' }}>TIME-IN (RECEIVED)</Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1E293B', mt: 0.5, fontFamily: 'monospace' }}>
                {formattedTimeIn}
              </Typography>
            </Box>

            <Typography variant="h6" sx={{ color: '#94A3B8', fontWeight: 800 }}>➔</Typography>

            <Box sx={{ textAlign: 'center', flex: 1 }}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block' }}>TIME-OUT (COMPLETED)</Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1E293B', mt: 0.5, fontFamily: 'monospace' }}>
                {formattedTimeOut}
              </Typography>
            </Box>

            <Typography variant="h6" sx={{ color: '#94A3B8', fontWeight: 800 }}>=</Typography>

            <Box sx={{ textAlign: 'center', flex: 1, bgcolor: 'white', p: 1.5, borderRadius: '6px', border: '1px solid #CBD5E1' }}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block' }}>ACTUAL DURATION</Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#580000', fontFamily: 'monospace' }}>
                {formatSlaDuration(slaResult.actualProcessingSeconds)}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ mt: 2, p: 2, bgcolor: slaResult.isCompliant ? '#F0FDF4' : '#FEF2F2', borderRadius: '8px', border: `1px solid ${slaResult.isCompliant ? '#BBF7D0' : '#FECACA'}` }}>
            <Typography variant="body2" sx={{ fontWeight: 700, color: slaResult.isCompliant ? '#15803D' : '#991B1B' }}>
              {slaResult.timeDifferenceDisplay}
            </Typography>
            <Typography variant="caption" sx={{ color: '#475569', display: 'block', mt: 0.5 }}>
              PSS Citizen's Charter Target: <strong>{formatSlaDuration(slaResult.pssTargetSeconds)}</strong> ({slaResult.pssTargetSeconds} seconds)
            </Typography>
          </Box>
        </Paper>

        {/* Step 2: Mathematical Rating Calculation Formula */}
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            borderRadius: '10px',
            border: '1px solid #E2E8F0',
            bgcolor: 'white',
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#580000', mb: 2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            2. Mathematical SLA Performance Rating Formula
          </Typography>

          <Box sx={{ mb: 2.5, p: 2, bgcolor: '#F1F5F9', borderRadius: '8px', fontFamily: 'monospace', fontSize: '13px', color: '#1E293B' }}>
            <Typography variant="caption" sx={{ fontWeight: 800, color: '#64748B', display: 'block', mb: 0.5 }}>
              FORMULA DERIVATION RATIO (R):
            </Typography>
            <strong>R = Actual Duration / Target SLA</strong> = {slaResult.actualProcessingSeconds}s / {slaResult.pssTargetSeconds}s = <strong>{slaResult.slaRatio.toFixed(2)}</strong>
          </Box>

          <Grid container spacing={2}>
            {/* Timeliness Rating Box */}
            <Grid size={{ xs: 12, sm: 4 }}>
              <Box sx={{ p: 2, borderRadius: '8px', border: '1px solid #E2E8F0', bgcolor: '#FAFAFA', textAlign: 'center' }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748B', textTransform: 'uppercase', display: 'block' }}>
                  1. Timeliness Rating
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: '#580000', my: 0.5 }}>
                  {slaResult.timelinessRating.toFixed(2)}
                </Typography>
                <Typography variant="caption" sx={{ color: '#64748B', fontSize: '10.5px' }}>
                  {slaResult.isCompliant ? '100% Target SLA Compliance (5.00)' : `Penalty applied for ${Math.round((slaResult.slaRatio - 1) * 100)}% overrun`}
                </Typography>
              </Box>
            </Grid>

            {/* Quality Rating Box */}
            <Grid size={{ xs: 12, sm: 4 }}>
              <Box sx={{ p: 2, borderRadius: '8px', border: '1px solid #E2E8F0', bgcolor: '#FAFAFA', textAlign: 'center' }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748B', textTransform: 'uppercase', display: 'block' }}>
                  2. Quality Rating
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: '#580000', my: 0.5 }}>
                  {slaResult.qualityRating.toFixed(2)}
                </Typography>
                <Typography variant="caption" sx={{ color: '#64748B', fontSize: '10.5px' }}>
                  Documentary Completeness & SLA Factor
                </Typography>
              </Box>
            </Grid>

            {/* Effectiveness Rating Box */}
            <Grid size={{ xs: 12, sm: 4 }}>
              <Box sx={{ p: 2, borderRadius: '8px', border: '1px solid #E2E8F0', bgcolor: '#FAFAFA', textAlign: 'center' }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748B', textTransform: 'uppercase', display: 'block' }}>
                  3. Effectiveness Rating
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: '#580000', my: 0.5 }}>
                  {slaResult.effectivenessRating.toFixed(2)}
                </Typography>
                <Typography variant="caption" sx={{ color: '#64748B', fontSize: '10.5px' }}>
                  Weighted Outcome of Timeliness & Quality
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </Paper>
      </DialogContent>

      <DialogActions sx={{ p: 2.5, bgcolor: '#FAFAFA', borderTop: '1px solid #E2E8F0', justifyContent: 'space-between' }}>
        <Chip
          label={`Overall Calculated Rating: ⭐ ${slaResult.averageRating.toFixed(2)} / 5.00 (${slaResult.performanceSummary})`}
          sx={{ bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 800, fontSize: '12.5px', border: '1px solid #FCD34D' }}
        />
        <Button variant="contained" onClick={onClose} sx={{ bgcolor: '#580000', color: 'white', fontWeight: 700, '&:hover': { bgcolor: '#400000' } }}>
          Close Breakdown
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default TransactionCalculationDetailModal
