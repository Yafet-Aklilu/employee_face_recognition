import { getMinutesSinceMidnightInZone, parseHmToMinutes } from './timezone'

export type AttendancePrimaryStatus =
  | 'On time'
  | 'Late'
  | 'Absent'
  | 'Not started'

export type AttendanceStatusDisplay = {
  primary: AttendancePrimaryStatus
  /** Show an extra "Working" chip when there is an IN with no later OUT. */
  showWorking: boolean
}

type Args = {
  shiftStart: string
  firstIn: Date | null
  lastOut: Date | null
  /** Most recent IN of the day, if any. Used with lastOut to detect a re-clock-in. */
  lastIn?: Date | null
  now: Date
  graceMinutes: number
  timeZone: string
}

/**
 * Pure status rules for today's attendance table.
 * - first IN after shiftStart + grace -> Late; otherwise On time
 * - has IN but no later OUT -> show Working as an extra chip
 * - no IN and now past shiftStart + grace -> Absent
 * - no IN and before that -> Not started
 */
export function computeAttendanceDisplay({
  shiftStart,
  firstIn,
  lastOut,
  lastIn = null,
  now,
  graceMinutes,
  timeZone,
}: Args): AttendanceStatusDisplay {
  const shiftStartMinutes = parseHmToMinutes(shiftStart)
  const graceCutoff = shiftStartMinutes + graceMinutes
  const nowMinutes = getMinutesSinceMidnightInZone(now, timeZone)

  if (!firstIn) {
    if (nowMinutes >= graceCutoff) {
      return { primary: 'Absent', showWorking: false }
    }
    return { primary: 'Not started', showWorking: false }
  }

  const firstInMinutes = getMinutesSinceMidnightInZone(firstIn, timeZone)
  const primary: 'On time' | 'Late' =
    firstInMinutes > graceCutoff ? 'Late' : 'On time'

  const effectiveLastIn = lastIn ?? firstIn
  const hasLaterOut = Boolean(
    lastOut && lastOut.getTime() >= effectiveLastIn.getTime(),
  )

  return {
    primary,
    showWorking: !hasLaterOut,
  }
}
