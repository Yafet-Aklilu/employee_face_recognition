import { Download } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import Card from '../../components/ui/Card'
import PillButton from '../../components/ui/PillButton'
import SectionHeader from '../../components/ui/SectionHeader'
import StatusChip from '../../components/ui/StatusChip'
import { TIMEZONE } from '../../config/kiosk'
import { subscribeToAttendanceForDay } from '../../lib/attendance'
import { formatTimeInZone, getDayKey } from '../../lib/timezone'
import type { AttendanceEvent } from '../../types/attendance'

function exportCsv(dayKey: string, events: AttendanceEvent[]) {
  const rows = [
    ['time', 'employee', 'type', 'employeeId', 'dayKey'],
    ...events.map((event) => [
      event.timestamp
        ? formatTimeInZone(event.timestamp.toDate(), TIMEZONE)
        : '',
      event.employeeName,
      event.type,
      event.employeeId,
      event.dayKey,
    ]),
  ]

  const csv = rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
        .join(','),
    )
    .join('\n')

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `attendance-${dayKey}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function Attendance() {
  const [dayKey, setDayKey] = useState(() => getDayKey(new Date(), TIMEZONE))
  const [events, setEvents] = useState<AttendanceEvent[]>([])
  const [error, setError] = useState<string | null>(null)

  const todayKey = useMemo(() => getDayKey(new Date(), TIMEZONE), [])

  useEffect(() => {
    return subscribeToAttendanceForDay(
      dayKey,
      (next) => {
        setError(null)
        setEvents(next)
      },
      (err) => {
        console.error(err)
        setError(err.message)
      },
    )
  }, [dayKey])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Attendance</h1>
          <p className="mt-1 text-sm text-ink-muted">
            View clock-in and clock-out records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm text-ink-muted" htmlFor="attendance-day">
            Date
          </label>
          <input
            id="attendance-day"
            type="date"
            value={dayKey}
            onChange={(event) => setDayKey(event.target.value)}
            className="min-h-11 rounded-full border border-line bg-soft px-4 text-sm text-ink outline-none"
          />
          <PillButton
            variant="primary"
            onClick={() => exportCsv(dayKey, events)}
            disabled={events.length === 0}
          >
            Export CSV
            <Download className="h-4 w-4" />
          </PillButton>
        </div>
      </div>

      <Card>
        <SectionHeader
          title="Attendance records"
          subtitle={
            dayKey === todayKey
              ? 'Live updates for today'
              : `Events for ${dayKey}`
          }
        />

        {error ? (
          <p className="mt-5 rounded-[1.25rem] bg-danger-tint px-4 py-3 text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-5 space-y-2">
          {events.length === 0 ? (
            <div className="rounded-[1.25rem] bg-soft px-6 py-12 text-center text-sm text-ink-muted">
              No attendance records for this day.
            </div>
          ) : (
            events.map((event) => {
              const time = event.timestamp
                ? formatTimeInZone(event.timestamp.toDate(), TIMEZONE)
                : '--:--'
              return (
                <div
                  key={event.id}
                  className="grid grid-cols-[0.7fr_1.4fr_auto] items-center gap-3 rounded-[1.25rem] bg-soft/80 px-4 py-3 text-sm"
                >
                  <span className="font-medium text-ink">{time}</span>
                  <span className="truncate text-ink">{event.employeeName}</span>
                  <StatusChip
                    tone={event.type === 'IN' ? 'success' : 'warning'}
                  >
                    {event.type}
                  </StatusChip>
                </div>
              )
            })
          )}
        </div>
      </Card>
    </div>
  )
}
