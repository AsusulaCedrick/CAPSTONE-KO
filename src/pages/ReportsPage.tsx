import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '@/auth/AuthContext'
import { getTransactionsApi, getServicesApi } from '@/api'
import type { Transaction, Service } from '@/types'
import { MOCK_SERVICES } from '@/utils/mockData'
import { TopBar } from '@/components/layout/TopBar'
import { OPCRDataExportModal } from '@/components/opcr/OPCRDataExportModal'
import {
  aggregateOpcrPerformanceData,
  ARMS_OPCR_API_KEY,
} from '@/services/opcrDataService'
import type { EvaluationPeriodType } from '@/services/planningStandardApi'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material'
import {
  FileSpreadsheet,
  Download,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  BarChart3,
} from 'lucide-react'

export default function ReportsPage() {
  const { user } = useAuth()

  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)

  const [periodFilter, setPeriodFilter] = useState<EvaluationPeriodType>('ALL_TIME')
  const [exportModalOpen, setExportModalOpen] = useState(false)

  useEffect(() => {
    Promise.all([getTransactionsApi(), getServicesApi()])
      .then(([txns, svcs]) => {
        setTransactions(txns || [])
        setServices(svcs && svcs.length > 0 ? svcs : MOCK_SERVICES)
      })
      .finally(() => setLoading(false))
  }, [])

  const opcrPayload = useMemo(() => {
    return aggregateOpcrPerformanceData(
      transactions,
      services,
      user?.role === 'opcr_evaluator' ? undefined : user?.office_id,
      periodFilter
    )
  }, [transactions, services, user, periodFilter])

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, flex: 1, bgcolor: '#F5F7FA' }}>
      <TopBar />

      <Box
        sx={{
          flex: 1,
          p: { xs: 2, sm: 3, md: 4 },
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        {/* Header Title Row */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontFamily: "'DM Serif Display', Georgia, serif", color: '#580000', fontWeight: 700 }}>
              OPCR Quarterly Performance Reports & API Access
            </Typography>
            <Typography sx={{ fontSize: '13px', color: '#64748B', mt: 0.5 }}>
              EMS-018: Structured OPCR performance data aggregation, ARMS API key authorization & audit trail logging.
            </Typography>
          </Box>

          <Button
            variant="contained"
            startIcon={<ShieldCheck style={{ width: 18, height: 18 }} />}
            onClick={() => setExportModalOpen(true)}
            sx={{
              bgcolor: '#580000',
              color: 'white',
              fontWeight: 700,
              textTransform: 'none',
              borderRadius: '8px',
              px: 2.5,
              py: 1,
              boxShadow: '0 4px 6px -1px rgba(88,0,0,0.2)',
              '&:hover': { bgcolor: '#7A0000' },
            }}
          >
            Access OPCR Data Payload (API Key)
          </Button>
        </Box>

        {/* Filter Toolbar */}
        <Paper elevation={0} sx={{ p: 2, borderRadius: '10px', border: '1px solid #E2E8F0', bgcolor: 'white' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 240 }}>
              <InputLabel>Evaluation Quarter / Period</InputLabel>
              <Select
                value={periodFilter}
                label="Evaluation Quarter / Period"
                onChange={(e) => setPeriodFilter(e.target.value as EvaluationPeriodType)}
              >
                <MenuItem value="ALL_TIME">All Time (All Records)</MenuItem>
                <MenuItem value="Q1">Q1 (Jan 1 – Mar 31)</MenuItem>
                <MenuItem value="Q2">Q2 (Apr 1 – Jun 30)</MenuItem>
                <MenuItem value="Q3">Q3 (Jul 1 – Sep 30)</MenuItem>
                <MenuItem value="Q4">Q4 (Oct 1 – Dec 31)</MenuItem>
                <MenuItem value="SEM_1">Sem 1 (Aug 1 – Jan 31)</MenuItem>
                <MenuItem value="SEM_2">Sem 2 (Feb 1 – Jul 31)</MenuItem>
                <MenuItem value="ANNUAL">Annual Full Year</MenuItem>
              </Select>
            </FormControl>

            <Chip
              icon={<FileSpreadsheet style={{ width: 14, height: 14 }} />}
              label={`Active Period: ${opcrPayload.periodLabel}`}
              sx={{ bgcolor: 'rgba(88,0,0,0.06)', color: '#580000', fontWeight: 600, fontSize: '12px' }}
            />
          </Box>
        </Paper>

        {/* KPI Cards */}
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ bgcolor: 'white', borderRadius: '10px', borderTop: '4px solid #580000', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Typography sx={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
                  Evaluated Services
                </Typography>
                <Typography sx={{ fontSize: '26px', fontWeight: 800, color: '#580000', mt: 0.5 }}>
                  {opcrPayload.totalServicesEvaluated}
                </Typography>
                <Typography sx={{ fontSize: '11.5px', color: '#94A3B8', mt: 0.5 }}>Active catalog items</Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ bgcolor: 'white', borderRadius: '10px', borderTop: '4px solid #1D9E75', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Typography sx={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
                  Compliant PSS Results
                </Typography>
                <Typography sx={{ fontSize: '26px', fontWeight: 800, color: '#1D9E75', mt: 0.5 }}>
                  {opcrPayload.globalCompliantCount}
                </Typography>
                <Typography sx={{ fontSize: '11.5px', color: '#94A3B8', mt: 0.5 }}>Within SLA targets</Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ bgcolor: 'white', borderRadius: '10px', borderTop: '4px solid #E24B4A', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Typography sx={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
                  Non-Compliant Results
                </Typography>
                <Typography sx={{ fontSize: '26px', fontWeight: 800, color: '#E24B4A', mt: 0.5 }}>
                  {opcrPayload.globalNonCompliantCount}
                </Typography>
                <Typography sx={{ fontSize: '11.5px', color: '#94A3B8', mt: 0.5 }}>Breached target times</Typography>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ bgcolor: 'white', borderRadius: '10px', borderTop: '4px solid #BA7517', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Typography sx={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>
                  Flagged Pending Computation
                </Typography>
                <Typography sx={{ fontSize: '26px', fontWeight: 800, color: '#BA7517', mt: 0.5 }}>
                  {opcrPayload.globalPendingCount}
                </Typography>
                <Typography sx={{ fontSize: '11.5px', color: '#94A3B8', mt: 0.5 }}>Excluded from rate formula</Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Aggregated Performance Table */}
        <Paper elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '12px', bgcolor: 'white', overflow: 'hidden' }}>
          <Box sx={{ p: 2.5, borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ fontWeight: 700, fontSize: '15px', color: '#1E293B' }}>
              Structured OPCR Evaluation Summary ({opcrPayload.periodLabel})
            </Typography>
            <Chip
              label={`Overall Compliance Rate: ${opcrPayload.globalComplianceRate}%`}
              sx={{
                bgcolor: opcrPayload.globalComplianceRate >= 80 ? 'rgba(29,158,117,0.1)' : 'rgba(226,75,74,0.1)',
                color: opcrPayload.globalComplianceRate >= 80 ? '#1D9E75' : '#E24B4A',
                fontWeight: 800,
                fontSize: '12px',
              }}
            />
          </Box>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: '#580000' }}>
                  <TableCell sx={{ color: 'white', fontWeight: 700 }}>SERVICE</TableCell>
                  <TableCell sx={{ color: 'white', fontWeight: 700 }}>CATEGORY</TableCell>
                  <TableCell align="center" sx={{ color: 'white', fontWeight: 700 }}>TOTAL VOL</TableCell>
                  <TableCell align="center" sx={{ color: 'white', fontWeight: 700 }}>COMPLIANT</TableCell>
                  <TableCell align="center" sx={{ color: 'white', fontWeight: 700 }}>NON-COMPLIANT</TableCell>
                  <TableCell align="center" sx={{ color: 'white', fontWeight: 700 }}>FLAGGED PENDING</TableCell>
                  <TableCell align="right" sx={{ color: 'white', fontWeight: 700 }}>COMPLIANCE RATE</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {opcrPayload.records.map((r) => (
                  <TableRow key={r.serviceId} hover>
                    <TableCell sx={{ fontWeight: 600, fontSize: '13px' }}>{r.serviceName}</TableCell>
                    <TableCell sx={{ fontSize: '12px', color: '#64748B' }}>{r.category}</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 600 }}>{r.totalTransactions}</TableCell>
                    <TableCell align="center" sx={{ color: '#1D9E75', fontWeight: 700 }}>{r.compliantCount}</TableCell>
                    <TableCell align="center" sx={{ color: r.nonCompliantCount > 0 ? '#E24B4A' : '#64748B', fontWeight: 700 }}>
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
                          fontWeight: 800,
                          bgcolor: r.complianceRate >= 80 ? 'rgba(29,158,117,0.1)' : 'rgba(226,75,74,0.1)',
                          color: r.complianceRate >= 80 ? '#1D9E75' : '#E24B4A',
                        }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>

      {/* Export Modal */}
      <OPCRDataExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        transactions={transactions}
        services={services}
      />
    </Box>
  )
}
