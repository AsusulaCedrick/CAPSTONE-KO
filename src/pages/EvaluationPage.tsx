import { useState, useEffect, useMemo } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TablePagination,
  TextField,
  InputAdornment,
  Chip,
  Card,
  CardContent,
  CircularProgress,
  Alert,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material'

import SearchIcon from '@mui/icons-material/Search'
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined'
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined'
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined'
import FilterListIcon from '@mui/icons-material/FilterList'
import RefreshIcon from '@mui/icons-material/Refresh'

import { useAuth } from '@/auth/AuthContext'
import { getTransactionsApi } from '@/api'
import type { Transaction, TransactionEvaluation } from '@/types'
import { EvaluationFormModal } from '@/components/opcr/EvaluationFormModal'
import { formatSlaDuration, computeActualDurationSeconds } from '@/utils/slaRatingCalculator'
import { TopBar } from '@/components/layout/TopBar'

type SortField = 'office_name' | 'service_name' | 'id' | 'time_out'
type SortOrder = 'asc' | 'desc'

export function EvaluationPage() {
  const { user } = useAuth()

  // EMS-031 AC 3: Restrict access to OPCR Evaluator role only. Return 403 / redirect if unauthorized.
  if (user && user.role !== 'opcr_evaluator') {
    return <Navigate to="/unauthorized" replace />
  }

  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [completedTxns, setCompletedTxns] = useState<Transaction[]>([])

  // Evaluation Form Modal State (EMS-033 & EMS-034)
  const [selectedTxnForEval, setSelectedTxnForEval] = useState<Transaction | null>(null)
  const [isEvalModalOpen, setIsEvalModalOpen] = useState<boolean>(false)
  const [evaluationsMap, setEvaluationsMap] = useState<Record<string, TransactionEvaluation>>(() => {
    try {
      const saved = localStorage.getItem('opcr_evaluations_store')
      return saved ? JSON.parse(saved) : {}
    } catch {
      return {}
    }
  })
  
  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState<string>('')
  
  // EMS-032 AC 2: Persist selected office filter across Evaluation module screens
  const [selectedOffice, setSelectedOffice] = useState<string>(() => {
    return sessionStorage.getItem('opcr_eval_selected_office') || 'ALL'
  })

  // Table Sorting State
  const [sortField, setSortField] = useState<SortField>('time_out')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')

  // Pagination State
  const [page, setPage] = useState<number>(0)
  const [rowsPerPage, setRowsPerPage] = useState<number>(10)

  // Handle Opening Evaluation Modal (EMS-033 AC 2)
  const handleOpenEvalModal = (txn: Transaction) => {
    setSelectedTxnForEval(txn)
    setIsEvalModalOpen(true)
  }

  // Handle Submitting Evaluation (EMS-034 AC 2)
  const handleEvaluationSuccess = (evaluation: TransactionEvaluation) => {
    setEvaluationsMap((prev) => {
      const updated = { ...prev, [evaluation.transaction_id]: evaluation }
      try {
        localStorage.setItem('opcr_evaluations_store', JSON.stringify(updated))
      } catch {
        // storage fallback
      }
      return updated
    })
  }

  // Fetch cross-office completed transactions
  const fetchCompletedTransactions = async () => {
    setLoading(true)
    setError(null)
    try {
      // Fetch all transactions across all offices
      const allTxns = await getTransactionsApi()
      // EMS-031 AC 1: Filter ONLY transactions with status = Completed across all participating offices
      const completed = allTxns.filter((t) => t.status === 'completed')
      setCompletedTxns(completed)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load completed transactions'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCompletedTransactions()
  }, [])

  // EMS-032 AC 1: Compute offices populated ONLY with offices that have at least 1 completed transaction
  const participatingOffices = useMemo(() => {
    const officeMap = new Map<string, { office_key: string; office_name: string; count: number }>()

    completedTxns.forEach((t) => {
      if (!t.office_name) return
      const key = t.office_id || t.office_name
      const existing = officeMap.get(key)
      if (existing) {
        existing.count += 1
      } else {
        officeMap.set(key, {
          office_key: key,
          office_name: t.office_name,
          count: 1,
        })
      }
    })

    // Filter out any offices with 0 completed transactions and sort alphabetically
    return Array.from(officeMap.values()).sort((a, b) => a.office_name.localeCompare(b.office_name))
  }, [completedTxns])

  // EMS-032 AC 2: Handle office selector change & persist to sessionStorage
  const handleOfficeChange = (officeKey: string) => {
    setSelectedOffice(officeKey)
    sessionStorage.setItem('opcr_eval_selected_office', officeKey)
    setPage(0)
  }

  // Handle Sort Toggle
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortOrder('asc')
    }
  }

  // Filtered and Sorted Completed Transactions
  const filteredAndSortedTxns = useMemo(() => {
    let result = [...completedTxns]

    // EMS-032 AC 2: Filter by selected office if not 'ALL'
    if (selectedOffice !== 'ALL') {
      result = result.filter(
        (t) => t.office_id === selectedOffice || t.office_name === selectedOffice
      )
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      result = result.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          (t.office_name && t.office_name.toLowerCase().includes(q)) ||
          (t.service_name && t.service_name.toLowerCase().includes(q)) ||
          (t.client_name && t.client_name.toLowerCase().includes(q))
      )
    }

    // Sort (EMS-031 AC 2: Table can be sorted by any of these columns)
    result.sort((a, b) => {
      let aVal = ''
      let bVal = ''

      if (sortField === 'office_name') {
        aVal = a.office_name || ''
        bVal = b.office_name || ''
      } else if (sortField === 'service_name') {
        aVal = a.service_name || ''
        bVal = b.service_name || ''
      } else if (sortField === 'id') {
        aVal = a.id || ''
        bVal = b.id || ''
      } else if (sortField === 'time_out') {
        aVal = a.time_out || a.created_at || ''
        bVal = b.time_out || b.created_at || ''
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1
      return 0
    })

    return result
  }, [completedTxns, selectedOffice, searchQuery, sortField, sortOrder])

  // Count distinct offices with completed transactions
  const uniqueOfficesCount = useMemo(() => {
    return participatingOffices.length
  }, [participatingOffices])

  // Format Date Rendered (`time_out`)
  const formatDateRendered = (timeOutString: string | null, createdAtString: string) => {
    const targetDate = timeOutString ? new Date(timeOutString) : new Date(createdAtString)
    if (isNaN(targetDate.getTime())) return 'N/A'
    return targetDate.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', bgcolor: '#F5F7FA' }}>
      <TopBar />

      <Box sx={{ flex: 1, pt: '24px', pb: '24px', pl: '24px', pr: '24px', overflowY: 'auto', scrollbarGutter: 'stable', display: 'flex', flexDirection: 'column', gap: 2.5, maxWidth: 1400, width: '100%', margin: '0 auto' }}>
      {/* Header Banner */}
      <Box
        sx={{
          bgcolor: '#580000',
          color: 'white',
          borderRadius: '12px',
          p: { xs: 2.5, md: 3.5 },
          mb: 3,
          boxShadow: '0 4px 20px rgba(88, 0, 0, 0.15)',
          background: 'linear-gradient(135deg, #580000 0%, #3D0000 100%)',
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2 }}>
          <Box>
            <Box sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
              <RateReviewOutlinedIcon sx={{ fontSize: 32, color: '#C8960C' }} />
              <Typography variant="h5" sx={{ fontWeight: 700, fontFamily: 'DM Serif Display, Georgia, serif', letterSpacing: '-0.02em' }}>
                OPCR Service Evaluation Module
              </Typography>
            </Box>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.8)', maxWidth: 700 }}>
              Cross-office completed transaction overview for OPCR Evaluator assessment. Review completed services rendered across all participating offices.
            </Typography>
          </Box>
          <Chip
            icon={<CheckCircleOutlinedIcon style={{ color: '#580000' }} />}
            label="Role: OPCR Evaluator"
            sx={{
              bgcolor: '#C8960C',
              color: '#580000',
              fontWeight: 800,
              fontSize: '12px',
              height: 32,
              alignSelf: { xs: 'flex-start', sm: 'center' },
            }}
          />
        </Box>
      </Box>

      {/* Summary KPI Cards */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, mb: 3 }}>
        <Card sx={{ flex: 1, borderRadius: '10px', borderLeft: '4px solid #C8960C', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
            <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Total Completed Services
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#1E293B', mt: 0.5 }}>
              {loading ? '-' : completedTxns.length}
            </Typography>
            <Typography variant="caption" sx={{ color: '#64748B' }}>
              Ready for OPCR Likert evaluation
            </Typography>
          </CardContent>
        </Card>

        <Card sx={{ flex: 1, borderRadius: '10px', borderLeft: '4px solid #1D9E75', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
            <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Participating Offices
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#1E293B', mt: 0.5 }}>
              {loading ? '-' : uniqueOfficesCount}
            </Typography>
            <Typography variant="caption" sx={{ color: '#64748B' }}>
              Offices with completed transactions
            </Typography>
          </CardContent>
        </Card>

        <Card sx={{ flex: 1, borderRadius: '10px', borderLeft: '4px solid #1B3A6B', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
            <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Filtered Overview
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#1B3A6B', mt: 0.5 }}>
              {loading ? '-' : filteredAndSortedTxns.length}
            </Typography>
            <Typography variant="caption" sx={{ color: '#64748B' }}>
              Matching current office & search filter
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {/* Main Table Paper */}
      <Paper elevation={0} sx={{ border: '1px solid #E2E8F0', borderRadius: '12px', bgcolor: 'white', overflow: 'hidden' }}>
        {/* Controls Bar */}
        <Box sx={{ p: 2.5, borderBottom: '1px solid #E2E8F0', bgcolor: '#FAFAFA' }}>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { md: 'center' }, gap: 2 }}>
            {/* Filter Controls (Search + Office Selector EMS-032) */}
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, alignItems: { sm: 'center' }, width: { xs: '100%', md: 'auto' } }}>
              {/* Office Selector Control (EMS-032 AC 1 & AC 2) */}
              <FormControl size="small" sx={{ minWidth: 260, bgcolor: 'white' }}>
                <InputLabel id="office-select-label" sx={{ fontSize: '13px', fontWeight: 600 }}>
                  Office Selector Filter
                </InputLabel>
                <Select
                  labelId="office-select-label"
                  value={selectedOffice}
                  label="Office Selector Filter"
                  onChange={(e) => handleOfficeChange(e.target.value)}
                  sx={{ borderRadius: '6px', fontSize: '13.5px', fontWeight: 600 }}
                >
                  <MenuItem value="ALL">
                    <em>All Participating Offices ({completedTxns.length})</em>
                  </MenuItem>
                  {participatingOffices.map((off) => (
                    <MenuItem key={off.office_key} value={off.office_key}>
                      {off.office_name} ({off.count})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {/* Search Field */}
              <TextField
                size="small"
                placeholder="Search by Txn #, Office, Service..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ width: { xs: '100%', sm: 280 }, bgcolor: 'white' }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon sx={{ color: '#94A3B8' }} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1.5, alignItems: 'center' }}>
              {/* Active Filter Reset Indicator */}
              {selectedOffice !== 'ALL' && (
                <Button
                  size="small"
                  onClick={() => handleOfficeChange('ALL')}
                  sx={{ color: '#580000', fontSize: '12px', textTransform: 'none', fontWeight: 700 }}
                >
                  Reset Filter
                </Button>
              )}

              <Button
                variant="outlined"
                size="small"
                startIcon={<RefreshIcon />}
                onClick={fetchCompletedTransactions}
                sx={{ color: '#475569', borderColor: '#CBD5E1', '&:hover': { borderColor: '#94A3B8', bgcolor: '#F1F5F9' } }}
              >
                Refresh List
              </Button>
            </Box>
          </Box>
        </Box>

        {/* Error Alert */}
        {error && (
          <Alert severity="error" sx={{ m: 2 }}>
            {error}
          </Alert>
        )}

        {/* Loading Spinner */}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', p: 8 }}>
            <CircularProgress size={40} sx={{ color: '#580000' }} />
          </Box>
        ) : (
          <TableContainer sx={{ maxHeight: 560, overflowY: 'auto', scrollbarGutter: 'stable' }}>
            <Table stickyHeader sx={{ minWidth: 700 }}>
              <TableHead>
                <TableRow sx={{ '& th': { bgcolor: '#580000', color: '#FFFFFF', fontWeight: 700, py: 1.8 } }}>
                  {/* Office Name (Sortable) */}
                  <TableCell>
                    <TableSortLabel
                      active={sortField === 'office_name'}
                      direction={sortField === 'office_name' ? sortOrder : 'asc'}
                      onClick={() => handleSort('office_name')}
                      sx={{ color: '#FFFFFF !important', '&.Mui-active': { color: '#FDE68A !important' }, '& .MuiTableSortLabel-icon': { color: '#FFFFFF !important' } }}
                    >
                      <Box sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 0.5 }}>
                        <BusinessOutlinedIcon sx={{ fontSize: 16, color: '#FFFFFF' }} />
                        <span>Office Name</span>
                      </Box>
                    </TableSortLabel>
                  </TableCell>

                  {/* Service Name (Sortable) */}
                  <TableCell>
                    <TableSortLabel
                      active={sortField === 'service_name'}
                      direction={sortField === 'service_name' ? sortOrder : 'asc'}
                      onClick={() => handleSort('service_name')}
                      sx={{ color: '#FFFFFF !important', '&.Mui-active': { color: '#FDE68A !important' }, '& .MuiTableSortLabel-icon': { color: '#FFFFFF !important' } }}
                    >
                      Service Name
                    </TableSortLabel>
                  </TableCell>

                  {/* Transaction Number (Sortable) */}
                  <TableCell>
                    <TableSortLabel
                      active={sortField === 'id'}
                      direction={sortField === 'id' ? sortOrder : 'asc'}
                      onClick={() => handleSort('id')}
                      sx={{ color: '#FFFFFF !important', '&.Mui-active': { color: '#FDE68A !important' }, '& .MuiTableSortLabel-icon': { color: '#FFFFFF !important' } }}
                    >
                      Transaction Number
                    </TableSortLabel>
                  </TableCell>

                  {/* Date Rendered (Sortable) */}
                  <TableCell>
                    <TableSortLabel
                      active={sortField === 'time_out'}
                      direction={sortField === 'time_out' ? sortOrder : 'asc'}
                      onClick={() => handleSort('time_out')}
                      sx={{ color: '#FFFFFF !important', '&.Mui-active': { color: '#FDE68A !important' }, '& .MuiTableSortLabel-icon': { color: '#FFFFFF !important' } }}
                    >
                      Date Rendered
                    </TableSortLabel>
                  </TableCell>

                  {/* Status Indicator */}
                  <TableCell align="center">
                    Status
                  </TableCell>

                  {/* Actions Column (EMS-033 AC 2) */}
                  <TableCell align="center">
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {filteredAndSortedTxns.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                      <Box sx={{ textAlign: 'center', color: '#64748B' }}>
                        <FilterListIcon sx={{ fontSize: 40, color: '#CBD5E1', mb: 1 }} />
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                          No Completed Transactions Found
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#94A3B8', mt: 0.5 }}>
                          {selectedOffice !== 'ALL' || searchQuery
                            ? `No completed transactions match your selected office or search criteria.`
                            : 'There are currently no completed service transactions available for evaluation.'}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAndSortedTxns
                    .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                    .map((txn) => {
                      const evaluation = evaluationsMap[txn.id]
                      const isEvaluated = Boolean(evaluation)

                      return (
                        <TableRow
                          key={txn.id}
                          hover
                          sx={{ '&:last-child td, &:last-child th': { border: 0 }, transition: 'background-color 0.15s ease' }}
                        >
                          {/* Office Name */}
                          <TableCell sx={{ fontWeight: 600, color: '#1E293B' }}>
                            <Box sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 1 }}>
                              <Box
                                sx={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  bgcolor: '#C8960C',
                                  flexShrink: 0,
                                }}
                              />
                              <span>{txn.office_name || 'N/A'}</span>
                            </Box>
                          </TableCell>

                          {/* Service Name */}
                          <TableCell sx={{ color: '#334155', fontWeight: 500 }}>
                            {txn.service_name || 'Service Transaction'}
                          </TableCell>

                          {/* Transaction Number */}
                          <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700, color: '#580000' }}>
                            {txn.id}
                          </TableCell>

                          {/* Date Rendered & Processing Duration */}
                          <TableCell sx={{ color: '#475569', fontSize: '13px' }}>
                            <Typography variant="body2" sx={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                              {formatDateRendered(txn.time_out, txn.created_at)}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#64748B', display: 'block', fontSize: '11px' }}>
                              Duration: {formatSlaDuration(computeActualDurationSeconds(txn.time_in, txn.time_out, txn.created_at))}
                            </Typography>
                          </TableCell>

                          {/* Status Badge */}
                          <TableCell align="center">
                            <Chip
                              label="Completed"
                              size="small"
                              sx={{
                                bgcolor: '#E6F4EA',
                                color: '#137333',
                                fontWeight: 700,
                                fontSize: '11.5px',
                                border: '1px solid #CEEAD6',
                              }}
                            />
                          </TableCell>

                          {/* Actions Column (EMS-033, EMS-034, EMS-035, EMS-036) */}
                          <TableCell align="center">
                            {isEvaluated ? (
                              <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1, justifyContent: 'center', alignItems: 'center' }}>
                                <Chip
                                  label={`⭐ ${evaluation.average_rating.toFixed(2)} / 5.0 ${evaluation.is_auto_calculated ? '(Auto SLA)' : 'Evaluated'}`}
                                  size="small"
                                  sx={{
                                    bgcolor: '#FEF3C7',
                                    color: '#92400E',
                                    fontWeight: 700,
                                    fontSize: '11.5px',
                                    border: '1px solid #FCD34D',
                                  }}
                                />
                                <Button
                                  size="small"
                                  onClick={() => handleOpenEvalModal(txn)}
                                  sx={{
                                    color: '#580000',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    minWidth: 'auto',
                                    p: '2px 6px',
                                  }}
                                >
                                  Edit
                                </Button>
                              </Box>
                            ) : (
                              <Button
                                variant="contained"
                                size="small"
                                startIcon={<RateReviewOutlinedIcon sx={{ fontSize: 16 }} />}
                                onClick={() => handleOpenEvalModal(txn)}
                                sx={{
                                  bgcolor: '#580000',
                                  color: 'white',
                                  fontWeight: 700,
                                  fontSize: '12px',
                                  textTransform: 'none',
                                  borderRadius: '6px',
                                  py: 0.6,
                                  px: 1.8,
                                  boxShadow: '0 2px 6px rgba(88, 0, 0, 0.2)',
                                  '&:hover': { bgcolor: '#400000' },
                                }}
                              >
                                Evaluate
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {/* Table Pagination */}
        {!loading && filteredAndSortedTxns.length > 0 && (
          <TablePagination
            rowsPerPageOptions={[5, 10, 25, 50]}
            component="div"
            count={filteredAndSortedTxns.length}
            rowsPerPage={rowsPerPage}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10))
              setPage(0)
            }}
            sx={{ borderTop: '1px solid #E2E8F0' }}
          />
        )}
      </Paper>

        {/* OPCR 5-Point Likert Rating Form Modal (EMS-033 & EMS-034) */}
        <EvaluationFormModal
          open={isEvalModalOpen}
          onClose={() => setIsEvalModalOpen(false)}
          transaction={selectedTxnForEval}
          onSubmitSuccess={handleEvaluationSuccess}
        />
      </Box>
    </Box>
  )
}

export default EvaluationPage
