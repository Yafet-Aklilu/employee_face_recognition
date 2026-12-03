import { useEffect, useMemo, useState } from 'react'
import { GRACE_MINUTES, TIMEZONE } from '../config/kiosk'
import {
  subscribeToAttendanceRange,
  subscribeToRecentAttendance,
} from '../lib/attendance'
import { computeAttendanceDisplay } from '../lib/attendanceStatus'
import {
  buildHighlightCards,
  buildLast14DaysChart,
  computeEmployeeMonthStats,
  getDashboardRangeDayKeys,
  type StatsEmployee,
  type StatsEvent,
} from '../lib/attendanceStats'
import { subscribeToEmployees } from '../lib/employees'
import {
  formatDayKeyShort,
  formatTimeInZone,
  getDayKey,
  getWeekdayIndex,
} from '../lib/timezone'
import type {
  AttendanceStatus,
  HighlightCard,
  LiveActivityItem,
  TodayAttendanceRow,
} from '../types/dashboard'
import type { AttendanceEvent } from '../types/attendance'
import type { Employee } from '../types/employee'

function primaryToneStatus(primary: string): AttendanceStatus {
  if (primary === 'Late') return 'Late'
  if (primary === 'Absent') return 'Absent'
  if (primary === 'Not started') return 'Not started'
  return 'On time'
}

function toStatsEvents(events: AttendanceEvent[]): StatsEvent[] {
  return events
    .filter((event) => event.timestamp !== null)
    .map((event) => ({
      employeeId: event.employeeId,
      type: event.type,
      dayKey: event.dayKey,
      at: event.timestamp!.toDate(),
    }))
}

function toStatsEmployees(employees: Employee[]): StatsEmployee[] {
  return employees
    .filter((employee) => employee.status === 'active')
    .map((employee) => ({
      id: employee.id,
      name: employee.name,
      shiftStart: employee.shiftStart,
      workDays: employee.workDays,
      createdAtDayKey: employee.createdAt
        ? getDayKey(employee.createdAt.toDate(), TIMEZONE)
        : null,
    }))
}

export type DashboardViewModel = {
  highlights: HighlightCard[]
  statistics: {
    dayKey: string
    label: string
    onTime: number
    late: number
  }[]
  chartNeedsData: boolean
  liveActivity: LiveActivityItem[]
  todayAttendance: TodayAttendanceRow[]
  lateTodayCount: number
  absentTodayCount: number
  liveEmpty: boolean
  todayEmpty: boolean
}

export function useDashboardData(): DashboardViewModel {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [rangeEvents, setRangeEvents] = useState<AttendanceEvent[]>([])
  const [recentEvents, setRecentEvents] = useState<AttendanceEvent[]>([])
  const [now, setNow] = useState(() => new Date())

  const todayKey = useMemo(() => getDayKey(now, TIMEZONE), [now])
  const weekday = useMemo(() => getWeekdayIndex(now, TIMEZONE), [now])
  const range = useMemo(
    () => getDashboardRangeDayKeys(now, TIMEZONE),
    [now],
  )

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    return subscribeToEmployees(setEmployees, (error) => {
      console.error('Failed to load employees for dashboard:', error)
    })
  }, [])

  useEffect(() => {
    return subscribeToAttendanceRange(
      range.startDayKey,
      range.endDayKey,
      setRangeEvents,
      (error) => {
        console.error('Failed to load attendance range:', error)
      },
    )
  }, [range.startDayKey, range.endDayKey])

  useEffect(() => {
    return subscribeToRecentAttendance(10, setRecentEvents, (error) => {
      console.error('Failed to load live activity:', error)
    })
  }, [])

  const todayEvents = useMemo(
    () => rangeEvents.filter((event) => event.dayKey === todayKey),
    [rangeEvents, todayKey],
  )

  const liveActivity: LiveActivityItem[] = useMemo(
    () =>
      recentEvents.map((event) => {
        const time = event.timestamp
          ? formatTimeInZone(event.timestamp.toDate(), TIMEZONE)
          : '--:--'
        return {
          id: event.id,
          name: event.employeeName,
          detail:
            event.type === 'IN'
              ? `Clocked in ${time}`
              : `Clocked out ${time}`,
          direction: event.type,
        }
      }),
    [recentEvents],
  )

  const todayAttendance: TodayAttendanceRow[] = useMemo(() => {
    const activeWorkingToday = employees.filter(
      (employee) =>
        employee.status === 'active' && employee.workDays.includes(weekday),
    )

    return activeWorkingToday.map((employee) => {
      const events = todayEvents
        .filter((event) => event.employeeId === employee.id)
        .slice()
        .sort((a, b) => {
          const aTime = a.timestamp?.toMillis() ?? 0
          const bTime = b.timestamp?.toMillis() ?? 0
          return aTime - bTime
        })

      const firstIn =
        events.find((event) => event.type === 'IN')?.timestamp?.toDate() ??
        null
      const lastIn =
        [...events]
          .reverse()
          .find((event) => event.type === 'IN')
          ?.timestamp?.toDate() ?? null
      const lastOut =
        [...events]
          .reverse()
          .find((event) => event.type === 'OUT')
          ?.timestamp?.toDate() ?? null

      const display = computeAttendanceDisplay({
        shiftStart: employee.shiftStart,
        firstIn,
        lastOut,
        lastIn,
        now,
        graceMinutes: GRACE_MINUTES,
        timeZone: TIMEZONE,
      })

      return {
        id: employee.id,
        employee: employee.name,
        shift: `${employee.shiftStart} - ${employee.shiftEnd}`,
        clockIn: firstIn ? formatTimeInZone(firstIn, TIMEZONE) : '-',
        clockOut: lastOut ? formatTimeInZone(lastOut, TIMEZONE) : '-',
        status: primaryToneStatus(display.primary),
        showWorking: display.showWorking,
      }
    })
  }, [employees, todayEvents, weekday, now])

  const lateTodayCount = todayAttendance.filter(
    (row) => row.status === 'Late',
  ).length
  const absentTodayCount = todayAttendance.filter(
    (row) => row.status === 'Absent',
  ).length

  const statsEmployees = useMemo(
    () => toStatsEmployees(employees),
    [employees],
  )
  const statsEvents = useMemo(() => toStatsEvents(rangeEvents), [rangeEvents])

  const monthStats = useMemo(
    () =>
      computeEmployeeMonthStats({
        employees: statsEmployees,
        events: statsEvents,
        now,
        graceMinutes: GRACE_MINUTES,
        timeZone: TIMEZONE,
      }),
    [statsEmployees, statsEvents, now],
  )

  const highlights = useMemo(
    () =>
      buildHighlightCards({
        monthStats,
        lateToday: lateTodayCount,
        absentToday: absentTodayCount,
      }),
    [monthStats, lateTodayCount, absentTodayCount],
  )

  const statistics = useMemo(
    () =>
      buildLast14DaysChart({
        employees: statsEmployees,
        events: statsEvents,
        now,
        graceMinutes: GRACE_MINUTES,
        timeZone: TIMEZONE,
        formatLabel: (dayKey) => formatDayKeyShort(dayKey, TIMEZONE),
      }),
    [statsEmployees, statsEvents, now],
  )

  return {
    highlights,
    statistics,
    chartNeedsData: rangeEvents.length === 0,
    liveActivity,
    todayAttendance,
    lateTodayCount,
    absentTodayCount,
    liveEmpty: liveActivity.length === 0,
    todayEmpty: todayAttendance.length === 0,
  }
}
