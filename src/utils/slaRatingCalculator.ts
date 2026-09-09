/**
 * Utility functions for computing automated SLA-based performance ratings
 * (Timeliness, Quality, Effectiveness) and formatting SLA duration metrics.
 * 
 * EMS-035 & EMS-036 implementation
 */

import type { DocumentaryStatus } from '@/types'

export interface SlaRatingComputation {
  actualProcessingSeconds: number
  pssTargetSeconds: number
  slaRatio: number // actual / target
  isCompliant: boolean
  timelinessRating: number // 1.0 to 5.0 decimal
  qualityRating: number // 1.0 to 5.0 decimal
  effectivenessRating: number // 1.0 to 5.0 decimal
  averageRating: number // 1.0 to 5.0 decimal
  performanceSummary: string
  timeDifferenceDisplay: string
}

/**
 * Calculates actual transaction duration in seconds from time_in to time_out.
 */
export function computeActualDurationSeconds(
  timeIn: string,
  timeOut: string | null,
  createdAt?: string
): number {
  const start = new Date(timeIn || createdAt || Date.now()).getTime()
  const end = timeOut ? new Date(timeOut).getTime() : Date.now()
  const diffMs = Math.max(0, end - start)
  return Math.floor(diffMs / 1000)
}

/**
 * Formats duration in seconds to human-readable text (e.g. "18 mins 30 secs", "1 hr 15 mins").
 */
export function formatSlaDuration(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '0 secs'
  
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  if (hrs > 0) {
    return mins > 0 ? `${hrs} hr ${mins} mins` : `${hrs} hr`
  }
  if (mins > 0) {
    return secs > 0 ? `${mins} mins ${secs} secs` : `${mins} mins`
  }
  return `${secs} secs`
}

/**
 * Computes automated SLA ratings for Timeliness, Quality, and Effectiveness.
 * 
 * Formula:
 * - SLA Ratio R = actual_duration / pss_target
 * - Timeliness:
 *     R <= 1.0 (Compliant): 5.00
 *     R > 1.0 (Breached): max(1.00, 5.00 - (R - 1.0) * 2.5)
 * 
 * - Quality:
 *     Base quality from documentary completeness (complete = 5.0, for_compliance = 4.0, incomplete = 2.0)
 *     Adjusted by SLA breach penalty if R > 1.0.
 * 
 * - Effectiveness:
 *     Weighted average of Timeliness (50%) and Quality (50%).
 */
export function computeSlaRatings(
  timeIn: string,
  timeOut: string | null,
  pssTargetSeconds: number,
  documentaryStatus: DocumentaryStatus = 'complete',
  createdAt?: string,
  isBreached?: boolean,
  slaStatusStr?: string
): SlaRatingComputation {
  // Ensure target is at least 1 second to avoid division by 0
  const safeTargetSeconds = Math.max(1, pssTargetSeconds || 900) // Default fallback 15 mins
  const actualProcessingSeconds = computeActualDurationSeconds(timeIn, timeOut, createdAt)
  
  const rawRatio = actualProcessingSeconds / safeTargetSeconds
  const isBreachExplicit = Boolean(isBreached || slaStatusStr === 'non_compliant' || rawRatio > 1.0)
  const isCompliant = !isBreachExplicit
  const slaRatio = isBreachExplicit ? Math.max(1.01, rawRatio) : rawRatio

  let timelinessRating: number
  let qualityRating: number
  let effectivenessRating: number

  if (isBreachExplicit) {
    // SLA Breach Penalty Calculation:
    // Any explicit SLA breach or overrun auto-computes to 1.00 (Poor) rating across all dimensions
    timelinessRating = 1.00
    qualityRating = 1.00
    effectivenessRating = 1.00
  } else {
    // SLA Compliant (within PSS target)
    timelinessRating = 5.00
    qualityRating = documentaryStatus === 'for_compliance' ? 4.00 : (documentaryStatus === 'incomplete' ? 2.00 : 5.00)
    effectivenessRating = parseFloat(((timelinessRating * 0.5) + (qualityRating * 0.5)).toFixed(2))
  }

  const rawAverage = (timelinessRating + qualityRating + effectivenessRating) / 3
  const averageRating = parseFloat(rawAverage.toFixed(2))

  // Time difference display text
  let timeDifferenceDisplay: string
  if (isCompliant) {
    const savedSeconds = safeTargetSeconds - actualProcessingSeconds
    const percentFaster = Math.round(((safeTargetSeconds - actualProcessingSeconds) / safeTargetSeconds) * 100)
    timeDifferenceDisplay = savedSeconds === 0 
      ? 'Completed exactly on PSS target time' 
      : `${formatSlaDuration(savedSeconds)} (${percentFaster}%) faster than PSS target`
  } else {
    const exceededSeconds = Math.max(1, actualProcessingSeconds - safeTargetSeconds)
    const percentExceeded = Math.round((exceededSeconds / safeTargetSeconds) * 100)
    timeDifferenceDisplay = `Exceeded PSS target by ${formatSlaDuration(exceededSeconds)} (${percentExceeded}% overrun)`
  }

  // Performance summary text
  let performanceSummary = ''
  if (averageRating >= 4.5) performanceSummary = 'Outstanding SLA Time & Quality Performance'
  else if (averageRating >= 3.5) performanceSummary = 'Very Satisfactory SLA Time Performance'
  else if (averageRating >= 2.5) performanceSummary = 'Satisfactory Performance with Minor Delay'
  else if (averageRating >= 1.5) performanceSummary = 'Unsatisfactory Processing SLA Breach'
  else performanceSummary = 'Critical SLA Breach & Poor Performance'

  return {
    actualProcessingSeconds,
    pssTargetSeconds: safeTargetSeconds,
    slaRatio,
    isCompliant,
    timelinessRating,
    qualityRating,
    effectivenessRating,
    averageRating,
    performanceSummary,
    timeDifferenceDisplay,
  }
}
