import { useState, useMemo } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Alert,
  Tooltip,
  IconButton,
} from '@mui/material'
import {
  Key,
  Download,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Building2,
  Calendar,
  X,
  FileJson,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '@/auth/AuthContext'
import type { Transaction, Service } from '@/types'
import {
  ARMS_OPCR_API_KEY,
  validateOpcrApiKey,
  aggregateOpcrPerformanceData,
  type OPCRPerformancePayload,
} from '@/services/opcrDataService'
import type { EvaluationPeriodType } from '@/services/planningStandardApi'

interface OPCRDataExportModalProps {
  open: boolean
  onClose: () => void
  transactions: Transaction[]
  services: Service[]
}

const OFFICE_OPTIONS = [
  { label: 'All Offices', value: 'ALL' },
  { label: 'Administrative Office', value: '00000000-0000-0000-0000-000000000001' },
  { label: 'OSAS (Student Affairs)', value: '00000000-0000-0000-0000-000000000002' },
  { label: 'Academic Office', value: '00000000-0000-0000-0000-000000000003' },
]

const PERIOD_OPTIONS: { label: string; value: EvaluationPeriodType }[] = [
  { label: 'All Time', value: 'ALL_TIME' },
  { label: 'Q1 (Jan–Mar)', value: 'Q1' },
  { label: 'Q2 (Apr–Jun)', value: 'Q2' },
  { label: 'Q3 (Jul–Sep)', value: 'Q3' },
  { label: 'Q4 (Oct–Dec)', value: 'Q4' },
  { label: 'Sem 1 (Aug–Jan)', value: 'SEM_1' },
  { label: 'Sem 2 (Feb–Jul)', value: 'SEM_2' },
  { label: 'Full Year (Annual)', value: 'ANNUAL' },
]

export function OPCRDataExportModal({
  open,
  onClose,
  transactions,
  services,
}: OPCRDataExportModalProps) {
  const { user } = useAuth()

  const [apiKeyInput, setApiKeyInput] = useState(ARMS_OPCR_API_KEY)
  const [selectedOffice, setSelectedOffice] = useState<string>('ALL')
  const [selectedPeriod, setSelectedPeriod] = useState<EvaluationPeriodType>('ALL_TIME')
  const [copied, setCopied] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const isKeyValid = useMemo(() => validateOpcrApiKey(apiKeyInput), [apiKeyInput])

  // Compute aggregated OPCR data payload when key is valid
  const payload = useMemo<OPCRPerformancePayload | null>(() => {
    if (!isKeyValid) return null
    const officeArg = selectedOffice === 'ALL' ? undefined : selectedOffice
    return aggregateOpcrPerformanceData(transactions, services, officeArg, selectedPeriod)
  }, [isKeyValid, transactions, services, selectedOffice, selectedPeriod])

  const handleCopyJson = () => {
    if (!payload) return
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 3000)
  }

  const handleDownloadCsv = () => {
    if (!payload) return
    const headers = [
      'Service ID',
      'Service Name',
      'Category',
      'Office',
      'Evaluation Quarter/Period',
      'Total Transactions',
      'Compliant Count',
      'Non-Compliant Count',
      'Pending Computation Count',
      'Evaluated Total',
      'Compliance Rate (%)',
      'Pending Flagged',
    ]

    const rows = payload.records.map((r) => [
      `"${r.serviceId}"`,
      `"${r.serviceName}"`,
      `"${r.category}"`,
      `"${r.officeName}"`,
      `"${r.evaluationPeriod}"`,
      r.totalTransactions,
      r.compliantCount,
      r.nonCompliantCount,
      r.pendingCount,
      r.evaluatedTotal,
      `${r.complianceRate}%`,
      r.isPendingFlagged ? 'YES (FLAGGED)' : 'NO',
    ])

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')

    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute(
      'download',
      `OPCR_Structured_Performance_${payload.officeName.replace(/\s+/g, '_')}_${selectedPeriod}.csv`
    )
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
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
            borderRadius: '16px',
            p: 0,
            overflow: 'hidden',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          },
        },
      }}
    >
      {/* Header Banner */}
      <Box
        sx={{
          bgcolor: '#580000',
          color: 'white',
          px: 3,
          py: 2.5,
          display: 'flex',
          justify: 'space-between',
          alignItems: 'center',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <ShieldCheck style={{ width: 24, height: 24, color: '#FFD700' }} />
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '18px', color: 'white', lineHeight: 1.2 }}>
              EMS-018: Structured OPCR Performance Data Export
            </Typography>
            <Typography sx={{ fontSize: '12px', color: 'rgba(255,255,255,0.8)', mt: '2px' }}>
              Read-only API Payload Access & Audit Logged Data Export
            </Typography>
          </Box>
        </Box>
        <IconButton onClick={onClose} sx={{ color: 'white' }}>
          <X style={{ width: 20, height: 20 }} />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Section 1: API Key Security */}
        <Box sx={{ p: 2.5, bgcolor: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
            <Typography sx={{ fontSize: '13px', fontWeight: 700, color: '#1E293B', display: 'flex', alignItems: 'center', gap: 1 }}>
              <Key style={{ width: 16, height: 16, color: '#580000' }} />
              ARMS OPCR Read-Only API Key (Security Gate)
            </Typography>

            {isKeyValid ? (
              <Chip
                icon={<CheckCircle2 style={{ width: 14, height: 14 }} />}
                label="API Key Verified & Authorized"
                size="small"
                sx={{ bgcolor: 'rgba(29,158,117,0.1)', color: '#1D9E75', border: '1px solid rgba(29,158,117,0.3)', fontWeight: 700, fontSize: '11px' }}
              />
            ) : (
              <Chip
                icon={<AlertTriangle style={{ width: 14, height: 14 }} />}
                label="401 Unauthorized (Invalid Key)"
                size="small"
                sx={{ bgcolor: 'rgba(226,75,74,0.1)', color: '#E24B4A', border: '1px solid rgba(226,75,74,0.3)', fontWeight: 700, fontSize: '11px' }}
              />
            )}
          </Box>

          <TextField
            fullWidth
            size="small"
            label="ARMS API Key Header (x-api-key)"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="Enter ARMS API Key e.g. arms-opcr-sec-key-2026"
            helperText="Default ARMS Key: arms-opcr-sec-key-2026 (EMS-018 Security Requirement)"
            sx={{ bgcolor: 'white' }}
          />
        </Box>

        {/* Section 2: Scope Controls (Office & Period) */}
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <FormControl size="small" sx={{ flex: 1, minWidth: 200 }}>
            <InputLabel>Office Scope</InputLabel>
            <Select
              value={selectedOffice}
              label="Office Scope"
              onChange={(e) => setSelectedOffice(e.target.value)}
            >
              {OFFICE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ flex: 1, minWidth: 200 }}>
            <InputLabel>Evaluation Period / Quarter</InputLabel>
            <Select
              value={selectedPeriod}
              label="Evaluation Period / Quarter"
              onChange={(e) => setSelectedPeriod(e.target.value as EvaluationPeriodType)}
            >
              {PERIOD_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        {/* Section 3: Aggregated Payload Data Table */}
        {!isKeyValid ? (
          <Alert severity="error" sx={{ borderRadius: '8px' }}>
            <strong>Access Denied (401 Unauthorized):</strong> You must provide a valid ARMS API Key to access structured OPCR performance data.
          </Alert>
        ) : payload && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {/* KPI Overview Pills */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr 1fr' }, gap: 1.5 }}>
              <Box sx={{ p: 1.5, bgcolor: 'white', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <Typography sx={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>SERVICES EVALUATED</Typography>
                <Typography sx={{ fontSize: '20px', fontWeight: 800, color: '#580000' }}>
                  {payload.totalServicesEvaluated}
                </Typography>
              </Box>
              <Box sx={{ p: 1.5, bgcolor: 'white', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <Typography sx={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>COMPLIANT COUNT</Typography>
                <Typography sx={{ fontSize: '20px', fontWeight: 800, color: '#1D9E75' }}>
                  {payload.globalCompliantCount}
                </Typography>
              </Box>
              <Box sx={{ p: 1.5, bgcolor: 'white', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <Typography sx={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>NON-COMPLIANT COUNT</Typography>
                <Typography sx={{ fontSize: '20px', fontWeight: 800, color: '#E24B4A' }}>
                  {payload.globalNonCompliantCount}
                </Typography>
              </Box>
              <Box sx={{ p: 1.5, bgcolor: 'white', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                <Typography sx={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>FLAGGED PENDING</Typography>
                <Typography sx={{ fontSize: '20px', fontWeight: 800, color: '#BA7517' }}>
                  {payload.globalPendingCount}
                </Typography>
              </Box>
            </Box>

            {/* Table */}
            <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '8px', maxHeight: 300 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ bgcolor: '#F8FAFC', fontWeight: 700, fontSize: '12px' }}>SERVICE NAME</TableCell>
                    <TableCell sx={{ bgcolor: '#F8FAFC', fontWeight: 700, fontSize: '12px' }}>CATEGORY</TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#F8FAFC', fontWeight: 700, fontSize: '12px' }}>COMPLIANT</TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#F8FAFC', fontWeight: 700, fontSize: '12px' }}>NON-COMPLIANT</TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#F8FAFC', fontWeight: 700, fontSize: '12px' }}>PENDING (FLAGGED)</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#F8FAFC', fontWeight: 700, fontSize: '12px' }}>COMPLIANCE RATE</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {payload.records.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 3, color: '#64748B' }}>
                        No service transactions found for selected scope.
                      </TableCell>
                    </TableRow>
                  ) : (
                    payload.records.map((r) => (
                      <TableRow key={r.serviceId} hover>
                        <TableCell sx={{ fontSize: '12.5px', fontWeight: 600 }}>{r.serviceName}</TableCell>
                        <TableCell sx={{ fontSize: '11.5px', color: '#64748B' }}>{r.category}</TableCell>
                        <TableCell align="center" sx={{ fontSize: '12.5px', fontWeight: 700, color: '#1D9E75' }}>
                          {r.compliantCount}
                        </TableCell>
                        <TableCell align="center" sx={{ fontSize: '12.5px', fontWeight: 700, color: r.nonCompliantCount > 0 ? '#E24B4A' : '#64748B' }}>
                          {r.nonCompliantCount}
                        </TableCell>
                        <TableCell align="center">
                          {r.pendingCount > 0 ? (
                            <Chip
                              icon={<Clock style={{ width: 12, height: 12 }} />}
                              label={`${r.pendingCount} Pending`}
                              size="small"
                              sx={{ height: 20, fontSize: '10.5px', bgcolor: 'rgba(186,117,23,0.1)', color: '#BA7517', fontWeight: 700 }}
                            />
                          ) : (
                            <Typography sx={{ fontSize: '11.5px', color: '#94A3B8' }}>0</Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <Chip
                            label={`${r.complianceRate}%`}
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: '11px',
                              fontWeight: 800,
                              bgcolor: r.complianceRate >= 80 ? 'rgba(29,158,117,0.1)' : 'rgba(226,75,74,0.1)',
                              color: r.complianceRate >= 80 ? '#1D9E75' : '#E24B4A',
                            }}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}
      </DialogContent>

      {/* Footer Actions */}
      <DialogActions sx={{ p: 2.5, pt: 1, bgcolor: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
        <Button onClick={onClose} variant="outlined" color="inherit" sx={{ textTransform: 'none', fontWeight: 600 }}>
          Close
        </Button>

        {isKeyValid && (
          <>
            <Button
              onClick={handleCopyJson}
              variant="outlined"
              startIcon={<FileJson style={{ width: 16, height: 16 }} />}
              sx={{ textTransform: 'none', fontWeight: 700, borderColor: '#580000', color: '#580000' }}
            >
              {copied ? 'Copied to Clipboard!' : 'Copy JSON Payload'}
            </Button>
            <Button
              onClick={handleDownloadCsv}
              variant="contained"
              startIcon={<Download style={{ width: 16, height: 16 }} />}
              sx={{ textTransform: 'none', fontWeight: 700, bgcolor: '#580000', '&:hover': { bgcolor: '#7A0000' } }}
            >
              Download CSV Report
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  )
}
