import { computeAttendanceDisplay } from './attendanceStatus'
import {
  addDaysToDayKey,
  getDayKey,
  getMinutesSinceMidnightInZone,
  getMonthStartDayKey,
  getWeekdayIndexForDayKey,
  listDayKeysInclusive,
  maxDayKey,
  minDayKey,
  parseHmToMinutes,
} from './timezone'

export type StatsEvent = {
  employeeId: string
  type: 'IN' | 'OUT'
  dayKey: string
  at: Date
}

export type StatsEmployee = {
  id: string
  name: string
  shiftStart: string
  workDays: number[]
  /** YYYY-MM-DD in business timezone; null means treat as always employed. */
  createdAtDayKey: string | null
}

export type DayStatus = 'on_time' | 'late' | 'absent'

export type EmployeeDayStat = {
  dayKey: string
  scheduled: boolean
  /** Null when the day is not yet countable (today before grace and no IN). */
  status: DayStatus | null
  minutesLate: number
  workedMinutes: number
  incomplete: boolean
}

export type EmployeeMonthStats = {
  employeeId: string
  name: string
  days: EmployeeDayStat[]
  onTimeDays: number
  lateDays: number
  absentDays: number
  /** Countable scheduled days (on_time + late + absent). */
  scheduledElapsed: number
  totalLateMinutes: number
  workedMinutes: number
  onTimeRate: number
  longestOnTimeStreak: number
}

export type ChartDay = {
  dayKey: string
  label: string
  onTime: number
  late: number
}

export type HighlightCard = {
  id: string
  label: string
  value: string
  detail?: string
}

const NEEDS_DATA = 'Needs data'

function eventsForEmployeeDay(
  events: StatsEvent[],
  employeeId: string,
  dayKey: string,
): StatsEvent[] {
  return events
    .filter(
      (event) => event.employeeId === employeeId && event.dayKey === dayKey,
    )
    .slice()
    .sort((a, b) => a.at.getTime() - b.at.getTime())
}

/** Sum closed IN→OUT intervals; unpaired trailing IN marks incomplete. */
export function computeWorkedMinutes(dayEvents: StatsEvent[]): {
  workedMinutes: number
  incomplete: boolean
} {
  let workedMinutes = 0
  let openIn: Date | null = null
  let incomplete = false

  for (const event of dayEvents) {
    if (event.type === 'IN') {
      if (openIn) {
        // Consecutive IN: drop the previous open interval as incomplete.
        incomplete = true
      }
      openIn = event.at
    } else if (event.type === 'OUT' && openIn) {
      const delta = (event.at.getTime() - openIn.getTime()) / 60_000
      if (delta > 0) workedMinutes += delta
      openIn = null
    }
  }

  if (openIn) incomplete = true

  return { workedMinutes, incomplete }
}

function lateMinutes(
  shiftStart: string,
  firstIn: Date,
  timeZone: string,
): number {
  const shiftStartMinutes = parseHmToMinutes(shiftStart)
  const firstInMinutes = getMinutesSinceMidnightInZone(firstIn, timeZone)
  return Math.max(0, firstInMinutes - shiftStartMinutes)
}

function statusForScheduledDay(args: {
  shiftStart: string
  dayEvents: StatsEvent[]
  dayKey: string
  todayKey: string
  now: Date
  graceMinutes: number
  timeZone: string
}): { status: DayStatus | null; minutesLate: number } {
  const firstIn =
    args.dayEvents.find((event) => event.type === 'IN')?.at ?? null
  const lastIn =
    [...args.dayEvents].reverse().find((event) => event.type === 'IN')?.at ??
    null
  const lastOut =
    [...args.dayEvents].reverse().find((event) => event.type === 'OUT')?.at ??
    null

  // Past days are fully closed: never "Not started".
  if (args.dayKey < args.todayKey) {
    if (!firstIn) {
      return { status: 'absent', minutesLate: 0 }
    }
    const graceCutoff =
      parseHmToMinutes(args.shiftStart) + args.graceMinutes
    const firstInMinutes = getMinutesSinceMidnightInZone(
      firstIn,
      args.timeZone,
    )
    if (firstInMinutes > graceCutoff) {
      return {
        status: 'late',
        minutesLate: lateMinutes(args.shiftStart, firstIn, args.timeZone),
      }
    }
    return { status: 'on_time', minutesLate: 0 }
  }

  const display = computeAttendanceDisplay({
    shiftStart: args.shiftStart,
    firstIn,
    lastOut,
    lastIn,
    now: args.now,
    graceMinutes: args.graceMinutes,
    timeZone: args.timeZone,
  })

  if (display.primary === 'Not started') {
    return { status: null, minutesLate: 0 }
  }

  if (display.primary === 'Absent') {
    return { status: 'absent', minutesLate: 0 }
  }

  if (display.primary === 'Late' && firstIn) {
    return {
      status: 'late',
      minutesLate: lateMinutes(args.shiftStart, firstIn, args.timeZone),
    }
  }

  return { status: 'on_time', minutesLate: 0 }
}

function longestOnTimeStreak(days: EmployeeDayStat[]): number {
  let best = 0
  let current = 0
  for (const day of days) {
    if (!day.scheduled || day.status === null) continue
    if (day.status === 'on_time') {
      current += 1
      best = Math.max(best, current)
    } else {
      current = 0
    }
  }
  return best
}

/**
 * Per-employee stats for the month window [monthStart, today], starting each
 * employee at max(monthStart, createdAtDay). Non-scheduled days contribute
 * worked minutes only.
 */
export function computeEmployeeMonthStats(args: {
  employees: StatsEmployee[]
  events: StatsEvent[]
  now: Date
  graceMinutes: number
  timeZone: string
}): EmployeeMonthStats[] {
  const todayKey = getDayKey(args.now, args.timeZone)
  const monthStart = getMonthStartDayKey(args.now, args.timeZone)

  return args.employees.map((employee) => {
    const start = maxDayKey(monthStart, employee.createdAtDayKey ?? monthStart)
    const dayKeys = listDayKeysInclusive(start, todayKey)
    const days: EmployeeDayStat[] = []

    for (const dayKey of dayKeys) {
      const weekday = getWeekdayIndexForDayKey(dayKey, args.timeZone)
      const scheduled = employee.workDays.includes(weekday)
      const dayEvents = eventsForEmployeeDay(
        args.events,
        employee.id,
        dayKey,
      )
      const { workedMinutes, incomplete } = computeWorkedMinutes(dayEvents)

      if (!scheduled) {
        if (dayEvents.length > 0) {
          days.push({
            dayKey,
            scheduled: false,
            status: null,
            minutesLate: 0,
            workedMinutes,
            incomplete,
          })
        }
        continue
      }

      const { status, minutesLate } = statusForScheduledDay({
        shiftStart: employee.shiftStart,
        dayEvents,
        dayKey,
        todayKey,
        now: args.now,
        graceMinutes: args.graceMinutes,
        timeZone: args.timeZone,
      })

      days.push({
        dayKey,
        scheduled: true,
        status,
        minutesLate,
        workedMinutes,
        incomplete,
      })
    }

    const countable = days.filter(
      (day) => day.scheduled && day.status !== null,
    )
    const onTimeDays = countable.filter((day) => day.status === 'on_time')
      .length
    const lateDays = countable.filter((day) => day.status === 'late').length
    const absentDays = countable.filter((day) => day.status === 'absent')
      .length
    const scheduledElapsed = countable.length
    const totalLateMinutes = countable.reduce(
      (sum, day) => sum + day.minutesLate,
      0,
    )
    const workedMinutes = days.reduce(
      (sum, day) => sum + day.workedMinutes,
      0,
    )

    return {
      employeeId: employee.id,
      name: employee.name,
      days,
      onTimeDays,
      lateDays,
      absentDays,
      scheduledElapsed,
      totalLateMinutes,
      workedMinutes,
      onTimeRate:
        scheduledElapsed > 0 ? onTimeDays / scheduledElapsed : 0,
      longestOnTimeStreak: longestOnTimeStreak(days),
    }
  })
}

export function buildHighlightCards(args: {
  monthStats: EmployeeMonthStats[]
  lateToday: number
  absentToday: number
}): HighlightCard[] {
  const eligibleForEom = args.monthStats.filter(
    (stat) => stat.scheduledElapsed >= 3,
  )
  const eom = [...eligibleForEom].sort((a, b) => {
    if (b.onTimeRate !== a.onTimeRate) return b.onTimeRate - a.onTimeRate
    if (a.totalLateMinutes !== b.totalLateMinutes) {
      return a.totalLateMinutes - b.totalLateMinutes
    }
    return b.workedMinutes - a.workedMinutes
  })[0]

  const streakLeader = [...args.monthStats]
    .filter((stat) => stat.longestOnTimeStreak > 0)
    .sort((a, b) => {
      if (b.longestOnTimeStreak !== a.longestOnTimeStreak) {
        return b.longestOnTimeStreak - a.longestOnTimeStreak
      }
      return a.name.localeCompare(b.name)
    })[0]

  const hoursLeader = [...args.monthStats]
    .filter((stat) => stat.workedMinutes > 0)
    .sort((a, b) => {
      if (b.workedMinutes !== a.workedMinutes) {
        return b.workedMinutes - a.workedMinutes
      }
      return a.name.localeCompare(b.name)
    })[0]

  const hasAnyScheduled = args.monthStats.some(
    (stat) => stat.scheduledElapsed > 0,
  )
  const perfectCount = args.monthStats.filter(
    (stat) =>
      stat.scheduledElapsed >= 1 &&
      stat.lateDays === 0 &&
      stat.absentDays === 0,
  ).length

  return [
    {
      id: 'eom',
      label: 'Employee of the Month',
      value: eom ? eom.name : NEEDS_DATA,
      detail: eom
        ? `${Math.round(eom.onTimeRate * 100)}% on time`
        : undefined,
    },
    {
      id: 'streak',
      label: 'Longest On-time Streak',
      value: streakLeader
        ? `${streakLeader.longestOnTimeStreak} days`
        : NEEDS_DATA,
      detail: streakLeader ? streakLeader.name : undefined,
    },
    {
      id: 'hours',
      label: 'Most Hours This Month',
      value: hoursLeader
        ? `${(hoursLeader.workedMinutes / 60).toFixed(1)}h`
        : NEEDS_DATA,
      detail: hoursLeader ? hoursLeader.name : undefined,
    },
    {
      id: 'perfect',
      label: 'Perfect Attendance',
      value: hasAnyScheduled ? String(perfectCount) : NEEDS_DATA,
    },
    {
      id: 'late',
      label: 'Late Today',
      value: String(args.lateToday),
    },
    {
      id: 'absent',
      label: 'Absent Today',
      value: String(args.absentToday),
    },
  ]
}

/**
 * Last 14 calendar days (today and 13 days before). Counts on-time / late
 * among active employees scheduled that weekday.
 */
export function buildLast14DaysChart(args: {
  employees: StatsEmployee[]
  events: StatsEvent[]
  now: Date
  graceMinutes: number
  timeZone: string
  formatLabel: (dayKey: string) => string
}): ChartDay[] {
  const todayKey = getDayKey(args.now, args.timeZone)
  const startKey = addDaysToDayKey(todayKey, -13)
  const dayKeys = listDayKeysInclusive(startKey, todayKey)

  return dayKeys.map((dayKey) => {
    const weekday = getWeekdayIndexForDayKey(dayKey, args.timeZone)
    let onTime = 0
    let late = 0

    for (const employee of args.employees) {
      if (!employee.workDays.includes(weekday)) continue
      const created = employee.createdAtDayKey
      if (created && dayKey < created) continue

      const dayEvents = eventsForEmployeeDay(
        args.events,
        employee.id,
        dayKey,
      )
      const { status } = statusForScheduledDay({
        shiftStart: employee.shiftStart,
        dayEvents,
        dayKey,
        todayKey,
        now: args.now,
        graceMinutes: args.graceMinutes,
        timeZone: args.timeZone,
      })
      if (status === 'on_time') onTime += 1
      if (status === 'late') late += 1
    }

    return {
      dayKey,
      label: args.formatLabel(dayKey),
      onTime,
      late,
    }
  })
}

/** Query window: earlier of month start and 13 days ago, through today. */
export function getDashboardRangeDayKeys(
  now: Date,
  timeZone: string,
): { startDayKey: string; endDayKey: string } {
  const todayKey = getDayKey(now, timeZone)
  const monthStart = getMonthStartDayKey(now, timeZone)
  const fourteenStart = addDaysToDayKey(todayKey, -13)
  return {
    startDayKey: minDayKey(monthStart, fourteenStart),
    endDayKey: todayKey,
  }
}
