import { GRACE_MINUTES, TIMEZONE } from '../config/kiosk'
import {
  ADMIN_CLOCK_MESSAGES,
  kioskMessageKey,
  type ClockMessageTier,
  type KioskMessageKey,
} from '../config/messages'
import {
  getMinutesSinceMidnightInZone,
  getWeekdayIndex,
  parseHmToMinutes,
} from './timezone'

export type ClockMessageEvent = {
  id: string
  type: 'IN' | 'OUT'
  at: Date
}

export type ClockMessageEmployee = {
  name: string
  shiftStart: string
  shiftEnd: string
  workDays: number[]
}

export type ClockMessageResult = {
  tier: ClockMessageTier
  variantIndex: number
  kioskKey: KioskMessageKey
  adminText: string
}

function hashEventId(id: string): number {
  let hash = 0
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0
  }
  return hash
}

function resolveInTier(
  deltaMinutes: number,
  offDay: boolean,
): ClockMessageTier {
  if (offDay) return 'in_off_day'
  if (deltaMinutes <= -30) return 'in_very_early'
  if (deltaMinutes <= -10) return 'in_early'
  if (deltaMinutes <= GRACE_MINUTES) return 'in_on_time'
  if (deltaMinutes <= 30) return 'in_slightly_late'
  if (deltaMinutes <= 90) return 'in_late'
  return 'in_very_late'
}

function resolveOutTier(deltaMinutes: number): ClockMessageTier {
  if (deltaMinutes < -10) return 'out_left_early'
  if (deltaMinutes < 30) return 'out_on_time'
  return 'out_overtime'
}

/**
 * Compare event time to the employee's shift in TIMEZONE and pick a stable
 * message variant from the event id hash.
 */
export function getClockMessage(
  event: ClockMessageEvent,
  employee: ClockMessageEmployee,
  timeZone = TIMEZONE,
): ClockMessageResult {
  const eventMinutes = getMinutesSinceMidnightInZone(event.at, timeZone)
  const weekday = getWeekdayIndex(event.at, timeZone)
  const offDay = !employee.workDays.includes(weekday)

  let tier: ClockMessageTier
  if (event.type === 'IN') {
    const shiftStart = parseHmToMinutes(employee.shiftStart)
    tier = resolveInTier(eventMinutes - shiftStart, offDay)
  } else {
    const shiftEnd = parseHmToMinutes(employee.shiftEnd)
    tier = resolveOutTier(eventMinutes - shiftEnd)
  }

  const variantIndex = hashEventId(event.id) % 4
  const adminTemplate = ADMIN_CLOCK_MESSAGES[tier][variantIndex]
  const adminText = adminTemplate.replaceAll('{name}', employee.name)

  return {
    tier,
    variantIndex,
    kioskKey: kioskMessageKey(tier, variantIndex),
    adminText,
  }
}
