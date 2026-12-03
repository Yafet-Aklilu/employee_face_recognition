import { useEffect, useMemo, useState } from 'react'
import { GRACE_MINUTES, TIMEZONE } from '../config/kiosk'
import {
  subscribeToAttendanceForDay,
  subscribeToRecentAttendance,
} from '../lib/attendance'
import { computeAttendanceDisplay } from '../lib/attendanceStatus'
import { subscribeToEmployees } from '../lib/employees'
import {
  sampleDashboardData,
  type AttendanceStatus,
  type DashboardData,
  type HighlightCard,
  type LiveActivityItem,
  type TodayAttendanceRow,
} from '../lib/sampleDashboardData'
import { formatTimeInZone, getDayKey, getWeekdayIndex } from '../lib/timezone'
import type { AttendanceEvent } from '../types/attendance'
import type { Employee } from '../types/employee'

function primaryToneStatus(primary: string): AttendanceStatus {
  if (primary === 'Late') return 'Late'
  if (primary === 'Absent') return 'Absent'
  if (primary === 'Not started') return 'Not started'
  return 'On time'
}

export type DashboardViewModel = DashboardData & {
  lateTodayCount: number
  absentTodayCount: number
  liveEmpty: boolean
  todayEmpty: boolean
}

export function useDashboardData(): DashboardViewModel {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [todayEvents, setTodayEvents] = useState<AttendanceEvent[]>([])
  const [recentEvents, setRecentEvents] = useState<AttendanceEvent[]>([])
  const [now, setNow] = useState(() => new Date())

  const dayKey = useMemo(() => getDayKey(now, TIMEZONE), [now])
  const weekday = useMemo(() => getWeekdayIndex(now, TIMEZONE), [now])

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
    return subscribeToAttendanceForDay(
      dayKey,
      setTodayEvents,
      (error) => {
        console.error('Failed to load today attendance:', error)
      },
    )
  }, [dayKey])

  useEffect(() => {
    return subscribeToRecentAttendance(10, setRecentEvents, (error) => {
      console.error('Failed to load live activity:', error)
    })
  }, [])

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
        clockIn: firstIn ? formatTimeInZone(firstIn, TIMEZONE) : '—',
        clockOut: lastOut ? formatTimeInZone(lastOut, TIMEZONE) : '—',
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

  const highlights: HighlightCard[] = sampleDashboardData.highlights.map(
    (card) => {
      if (card.id === 'late') {
        return { ...card, value: String(lateTodayCount) }
      }
      if (card.id === 'absent') {
        return { ...card, value: String(absentTodayCount) }
      }
      return card
    },
  )

  return {
    highlights,
    statistics: sampleDashboardData.statistics,
    liveActivity,
    todayAttendance,
    lateTodayCount,
    absentTodayCount,
    liveEmpty: liveActivity.length === 0,
    todayEmpty: todayAttendance.length === 0,
  }
}
