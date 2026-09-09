import React, { useState, useEffect, useMemo } from 'react'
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
  TextField,
  IconButton,
  Divider,
} from '@mui/material'

import CloseIcon from '@mui/icons-material/Close'
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import EventOutlinedIcon from '@mui/icons-material/EventOutlined'
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import SpeedIcon from '@mui/icons-material/Speed'

import type { Transaction, TransactionEvaluation } from '@/types'
import { useAuth } from '@/auth/AuthContext'
import { computeSlaRatings, formatSlaDuration, type SlaRatingComputation } from '@/utils/slaRatingCalculator'

interface EvaluationFormModalProps {
  open: boolean
  onClose: () => void
  transaction: Transaction | null
  onSubmitSuccess: (evaluation: TransactionEvaluation) => void
}

const LIKERT_OPTIONS = [
  { value: 1, label: '1 - Poor', color: '#E24B4A' },
  { value: 2, label: '2 - Unsatisfactory', color: '#E67E22' },
  { value: 3, label: '3 - Satisfactory', color: '#F39C12' },
  { value: 4, label: '4 - Very Satisfactory', color: '#27AE60' },
  { value: 5, label: '5 - Outstanding', color: '#1D9E75' },
]

export function EvaluationFormModal({
  open,
  onClose,
  transaction,
  onSubmitSuccess,
}: EvaluationFormModalProps) {
  const { user } = useAuth()

  // Likert scale state for Quality, Timeliness, Effectiveness (EMS-034 AC 1 & EMS-035)
  const [qualityRating, setQualityRating] = useState<number | null>(null)
  const [timelinessRating, setTimelinessRating] = useState<number | null>(null)
  const [effectivenessRating, setEffectivenessRating] = useState<number | null>(null)
  const [remarks, setRemarks] = useState<string>('')
  const [isAutoCalculated, setIsAutoCalculated] = useState<boolean>(false)

  // Compute SLA ratings & PSS target metrics (EMS-035 & EMS-036)
  const slaComputation: SlaRatingComputation | null = useMemo(() => {
    if (!transaction) return null
    return computeSlaRatings(
      transaction.time_in,
      transaction.time_out,
      transaction.sla_target_seconds,
      transaction.documentary_status,
      transaction.created_at,
      transaction.is_sla_breached,
      transaction.sla_status
    )
  }, [transaction])

  // Reset or pre-fill auto-computed SLA ratings whenever modal opens
  useEffect(() => {
    if (open && slaComputation) {
      // Auto-apply computed SLA ratings by default on modal open (EMS-036)
      setQualityRating(slaComputation.qualityRating)
      setTimelinessRating(slaComputation.timelinessRating)
      setEffectivenessRating(slaComputation.effectivenessRating)
      setIsAutoCalculated(true)
      setRemarks('')
    }
  }, [open, slaComputation])

  if (!transaction || !slaComputation) return null

  // EMS-034 AC 2: Require all 3 criterion ratings before Submit button is enabled
  const isFormValid =
    qualityRating !== null &&
    timelinessRating !== null &&
    effectivenessRating !== null

  // Compute overall average Likert score
  const averageScore = isFormValid
    ? ((qualityRating + timelinessRating + effectivenessRating) / 3).toFixed(2)
    : null

  // Format Date Rendered
  const formattedDate = transaction.time_out
    ? new Date(transaction.time_out).toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : new Date(transaction.created_at).toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })

  const handleApplyAutoRatings = () => {
    if (!slaComputation) return
    setQualityRating(slaComputation.qualityRating)
    setTimelinessRating(slaComputation.timelinessRating)
    setEffectivenessRating(slaComputation.effectivenessRating)
    setIsAutoCalculated(true)
  }

  const handleSubmit = () => {
    if (!isFormValid || !user) return

    const newEvaluation: TransactionEvaluation = {
      id: `eval-${Date.now()}`,
      transaction_id: transaction.id,
      evaluator_id: user.id,
      evaluator_name: user.name,
      quality_rating: qualityRating,
      timeliness_rating: timelinessRating,
      effectiveness_rating: effectivenessRating,
      average_rating: parseFloat(averageScore || '0'),
      calculated_timeliness: slaComputation.timelinessRating,
      calculated_quality: slaComputation.qualityRating,
      calculated_effectiveness: slaComputation.effectivenessRating,
      pss_target_seconds: slaComputation.pssTargetSeconds,
      actual_processing_seconds: slaComputation.actualProcessingSeconds,
      is_auto_calculated: isAutoCalculated,
      remarks: remarks.trim() || undefined,
      submitted_at: new Date().toISOString(),
    }

    onSubmitSuccess(newEvaluation)
    onClose()
  }

  // Render 5-Point Likert Rating Row (EMS-034 & EMS-035)
  const renderLikertRow = (
    title: string,
    description: string,
    selectedValue: number | null,
    onSelect: (val: number) => void
  ) => {
    const roundedValue = selectedValue !== null ? Math.round(selectedValue) : null
    const matchedOption = LIKERT_OPTIONS.find((o) => o.value === (roundedValue || selectedValue))
    const displayLabel = selectedValue !== null 
      ? `${selectedValue.toFixed(selectedValue % 1 !== 0 ? 2 : 1)} / 5.0 — ${matchedOption ? matchedOption.label.split(' - ')[1] : 'Rating'}`
      : ''

    return (
      <Box sx={{ mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1E293B' }}>
            {title} <Typography component="span" sx={{ color: '#E24B4A' }}>*</Typography>
          </Typography>
          {selectedValue !== null && (
            <Chip
              size="small"
              label={displayLabel}
              sx={{
                bgcolor: '#580000',
                color: '#C8960C',
                fontWeight: 700,
                fontSize: '11.5px',
              }}
            />
          )}
        </Box>
        <Typography variant="caption" sx={{ color: '#64748B', display: 'block', mb: 1.5 }}>
          {description}
        </Typography>

        {/* 5-Point Likert Pill Buttons (EMS-034 AC 1 & EMS-035) */}
        <GridContainer>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, width: '100%' }}>
            {LIKERT_OPTIONS.map((option) => {
              const isSelected = selectedValue !== null && Math.round(selectedValue) === option.value
              return (
                <Button
                  key={option.value}
                  variant={isSelected ? 'contained' : 'outlined'}
                  onClick={() => {
                    onSelect(option.value)
                    setIsAutoCalculated(false)
                  }}
                  sx={{
                    flex: 1,
                    py: 1.2,
                    px: 1,
                    flexDirection: 'column',
                    gap: 0.5,
                    borderRadius: '8px',
                    textTransform: 'none',
                    bgcolor: isSelected ? '#580000' : 'white',
                    color: isSelected ? 'white' : '#334155',
                    borderColor: isSelected ? '#C8960C' : '#CBD5E1',
                    borderWidth: isSelected ? '2px' : '1px',
                    boxShadow: isSelected ? '0 4px 12px rgba(88, 0, 0, 0.2)' : 'none',
                    '&:hover': {
                      bgcolor: isSelected ? '#450000' : '#F8FAFC',
                      borderColor: isSelected ? '#C8960C' : '#94A3B8',
                    },
                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1 }}>
                      {option.value}
                    </Typography>
                    {isSelected && <CheckCircleIcon sx={{ fontSize: 16, color: '#C8960C' }} />}
                  </Box>
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: '10.5px',
                      fontWeight: isSelected ? 700 : 500,
                      lineHeight: 1.1,
                      textAlign: 'center',
                      color: isSelected ? 'rgba(255,255,255,0.9)' : '#64748B',
                    }}
                  >
                    {option.label.split(' - ')[1]}
                  </Typography>
                </Button>
              )
            })}
          </Box>
        </GridContainer>
      </Box>
    )
  }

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
      {/* Dialog Title Bar */}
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
          <RateReviewOutlinedIcon sx={{ color: '#C8960C', fontSize: 26 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'DM Serif Display, Georgia, serif' }}>
            OPCR 5-Point Likert Evaluation Form
          </Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: 'white' }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: 3 }}>
        {/* Pre-filled Service Information Banner (EMS-033 AC 2) */}
        <Paper
          elevation={0}
          sx={{
            bgcolor: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: '10px',
            p: 2.5,
            mb: 2.5,
          }}
        >
          <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', mb: 1.5 }}>
            Pre-Filled Service Information
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, flexWrap: 'wrap' }}>
            {/* Office Name */}
            <Box sx={{ minWidth: 180, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, color: '#64748B', mb: 0.3 }}>
                <BusinessOutlinedIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption" sx={{ fontWeight: 600 }}>Office Name</Typography>
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 700, color: '#1E293B' }}>
                {transaction.office_name || 'N/A'}
              </Typography>
            </Box>

            {/* Service Name */}
            <Box sx={{ minWidth: 200, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, color: '#64748B', mb: 0.3 }}>
                <RateReviewOutlinedIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption" sx={{ fontWeight: 600 }}>Service Rendered</Typography>
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 700, color: '#1E293B' }}>
                {transaction.service_name}
              </Typography>
            </Box>

            {/* Transaction Number */}
            <Box sx={{ minWidth: 150, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, color: '#64748B', mb: 0.3 }}>
                <ReceiptLongOutlinedIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption" sx={{ fontWeight: 600 }}>Transaction #</Typography>
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 800, fontFamily: 'monospace', color: '#580000' }}>
                {transaction.id}
              </Typography>
            </Box>

            {/* Date Rendered */}
            <Box sx={{ minWidth: 170, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, color: '#64748B', mb: 0.3 }}>
                <EventOutlinedIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption" sx={{ fontWeight: 600 }}>Date Rendered</Typography>
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 600, color: '#334155' }}>
                {formattedDate}
              </Typography>
            </Box>

            {/* Client Name */}
            {transaction.client_name && (
              <Box sx={{ minWidth: 160, flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, color: '#64748B', mb: 0.3 }}>
                  <PersonOutlinedIcon sx={{ fontSize: 16 }} />
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>Client Name</Typography>
                </Box>
                <Typography variant="body2" sx={{ fontWeight: 600, color: '#334155' }}>
                  {transaction.client_name}
                </Typography>
              </Box>
            )}
          </Box>
        </Paper>

        {/* PSS Target SLA Commitment & Time Performance Banner (EMS-035 & EMS-036) */}
        <Paper
          elevation={0}
          sx={{
            bgcolor: slaComputation.isCompliant ? '#F0FDF4' : '#FEF2F2',
            border: `1px solid ${slaComputation.isCompliant ? '#BBF7D0' : '#FECACA'}`,
            borderRadius: '10px',
            p: 2.5,
            mb: 3,
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { md: 'center' }, gap: 2 }}>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.8 }}>
                <SpeedIcon sx={{ color: slaComputation.isCompliant ? '#16A34A' : '#DC2626', fontSize: 20 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: slaComputation.isCompliant ? '#15803D' : '#991B1B' }}>
                  PSS SLA Target Commitment & Time Compliance
                </Typography>
                <Chip
                  size="small"
                  label={slaComputation.isCompliant ? 'SLA Compliant' : 'SLA Breached'}
                  sx={{
                    bgcolor: slaComputation.isCompliant ? '#DCFCE7' : '#FEE2E2',
                    color: slaComputation.isCompliant ? '#15803D' : '#991B1B',
                    fontWeight: 800,
                    fontSize: '11px',
                    height: 22,
                  }}
                />
              </Box>
              <Typography variant="body2" sx={{ color: '#334155', fontWeight: 600 }}>
                {slaComputation.timeDifferenceDisplay}
              </Typography>
              <Typography variant="caption" sx={{ color: '#64748B', display: 'block', mt: 0.3 }}>
                PSS Target: <strong>{formatSlaDuration(slaComputation.pssTargetSeconds)}</strong> | Actual Processing Duration: <strong>{formatSlaDuration(slaComputation.actualProcessingSeconds)}</strong>
              </Typography>
            </Box>

            {/* Auto-Calculated Rating Recommendation Preview & Action */}
            <Box sx={{ bgcolor: 'white', p: 1.5, borderRadius: '8px', border: '1px solid #E2E8F0', minWidth: 280 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                  <AutoAwesomeIcon sx={{ color: '#C8960C', fontSize: 16 }} />
                  <Typography variant="caption" sx={{ fontWeight: 800, color: '#580000' }}>
                    Auto-Computed SLA Ratings
                  </Typography>
                </Box>
                <Button
                  size="small"
                  onClick={handleApplyAutoRatings}
                  sx={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#580000',
                    bgcolor: '#FFFBEB',
                    border: '1px solid #FCD34D',
                    borderRadius: '4px',
                    textTransform: 'none',
                    py: 0.2,
                    px: 1,
                    '&:hover': { bgcolor: '#FEF3C7' },
                  }}
                >
                  Apply Scores
                </Button>
              </Box>
              <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'space-between' }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontSize: '10px' }}>Timeliness</Typography>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1E293B' }}>{slaComputation.timelinessRating.toFixed(2)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontSize: '10px' }}>Quality</Typography>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1E293B' }}>{slaComputation.qualityRating.toFixed(2)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontSize: '10px' }}>Effectiveness</Typography>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#1E293B' }}>{slaComputation.effectivenessRating.toFixed(2)}</Typography>
                </Box>
              </Box>
            </Box>
          </Box>
        </Paper>

        <Divider sx={{ mb: 3 }} />

        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#580000', mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <span>Objective 5-Point Likert Performance Assessment</span>
        </Typography>

        {/* Criterion 1: Quality (EMS-034 AC 1) */}
        {renderLikertRow(
          '1. Quality Rating',
          'Accuracy, completeness, excellence of output, and adherence to Citizen Charter standards.',
          qualityRating,
          setQualityRating
        )}

        {/* Criterion 2: Timeliness (EMS-034 AC 1) */}
        {renderLikertRow(
          '2. Timeliness Rating',
          'Promptness of transaction processing and delivery within prescribed SLA target duration.',
          timelinessRating,
          setTimelinessRating
        )}

        {/* Criterion 3: Effectiveness (EMS-034 AC 1) */}
        {renderLikertRow(
          '3. Effectiveness Rating',
          'Overall usefulness, client satisfaction, problem resolution, and service outcome.',
          effectivenessRating,
          setEffectivenessRating
        )}

        {/* Optional Evaluator Remarks */}
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1E293B', mb: 0.8 }}>
            Evaluator Feedback & Remarks (Optional)
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={2.5}
            placeholder="Add any specific comments or observations regarding this service performance..."
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            sx={{ bgcolor: 'white' }}
          />
        </Box>
      </DialogContent>

      {/* Dialog Footer Actions */}
      <DialogActions sx={{ p: 2.5, bgcolor: '#FAFAFA', borderTop: '1px solid #E2E8F0', justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {isFormValid ? (
            <Chip
              label={`Computed Average Rating: ${averageScore} / 5.0`}
              sx={{ bgcolor: '#E6F4EA', color: '#137333', fontWeight: 800, fontSize: '12.5px' }}
            />
          ) : (
            <Typography variant="caption" sx={{ color: '#E24B4A', fontWeight: 600 }}>
              * Please rate all 3 criteria (Quality, Timeliness, Effectiveness) to enable submission.
            </Typography>
          )}
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Button onClick={onClose} sx={{ color: '#64748B', fontWeight: 600 }}>
            Cancel
          </Button>

          {/* EMS-034 AC 2: Disabled until Quality, Timeliness, Effectiveness all have a selected rating */}
          <Button
            variant="contained"
            disabled={!isFormValid}
            onClick={handleSubmit}
            sx={{
              bgcolor: '#580000',
              color: 'white',
              px: 3,
              fontWeight: 700,
              '&:hover': { bgcolor: '#400000' },
              '&.Mui-disabled': {
                bgcolor: '#CBD5E1',
                color: '#94A3B8',
              },
            }}
          >
            Submit Evaluation
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  )
}

function GridContainer({ children }: { children: React.ReactNode }) {
  return <Box sx={{ width: '100%' }}>{children}</Box>
}

export default EvaluationFormModal
