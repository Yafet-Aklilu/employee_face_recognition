import { TIMEZONE } from '../config/kiosk'

export function getDayKey(date = new Date(), timeZone = TIMEZONE): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function getWeekdayIndex(date = new Date(), timeZone = TIMEZONE): number {
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
  }).format(date)

  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }

  return map[day] ?? 0
}

/** Weekday for a YYYY-MM-DD calendar day in the given timezone. */
export function getWeekdayIndexForDayKey(
  dayKey: string,
  timeZone = TIMEZONE,
): number {
  return getWeekdayIndex(dayKeyToReferenceDate(dayKey), timeZone)
}

/**
 * Stable reference instant for a calendar dayKey (noon UTC on that Y-M-D).
 * Safe for Africa/Addis_Ababa and other +/‑ offset zones when deriving weekday/dayKey.
 */
export function dayKeyToReferenceDate(dayKey: string): Date {
  const [year, month, day] = dayKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
}

export function addDaysToDayKey(dayKey: string, days: number): string {
  const date = dayKeyToReferenceDate(dayKey)
  date.setUTCDate(date.getUTCDate() + days)
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function listDayKeysInclusive(
  startDayKey: string,
  endDayKey: string,
): string[] {
  if (startDayKey > endDayKey) return []
  const keys: string[] = []
  let cursor = startDayKey
  while (cursor <= endDayKey) {
    keys.push(cursor)
    cursor = addDaysToDayKey(cursor, 1)
  }
  return keys
}

/** First calendar day of the month containing `date`, in the given timezone. */
export function getMonthStartDayKey(
  date = new Date(),
  timeZone = TIMEZONE,
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date)
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970'
  const month = parts.find((part) => part.type === 'month')?.value ?? '01'
  return `${year}-${month}-01`
}

export function formatDayKeyShort(
  dayKey: string,
  timeZone = TIMEZONE,
): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    month: 'short',
    day: 'numeric',
  }).format(dayKeyToReferenceDate(dayKey))
}

export function formatTimeInZone(
  date: Date,
  timeZone = TIMEZONE,
): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function getMinutesSinceMidnightInZone(
  date = new Date(),
  timeZone = TIMEZONE,
): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0)
  const minute = Number(
    parts.find((part) => part.type === 'minute')?.value ?? 0,
  )
  return hour * 60 + minute
}

export function parseHmToMinutes(hm: string): number {
  const [hours, minutes] = hm.split(':').map((value) => Number(value))
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0
  return hours * 60 + minutes
}

/** Compare dayKeys lexicographically (valid for YYYY-MM-DD). */
export function maxDayKey(a: string, b: string): string {
  return a >= b ? a : b
}

export function minDayKey(a: string, b: string): string {
  return a <= b ? a : b
}
