import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock3,
  Download,
  Flame,
  UserX,
} from 'lucide-react'
import { useState } from 'react'
import Card from '../../components/ui/Card'
import IconCircle from '../../components/ui/IconCircle'
import PillButton from '../../components/ui/PillButton'
import SectionHeader from '../../components/ui/SectionHeader'
import StatusChip from '../../components/ui/StatusChip'
import { useDashboardData } from '../../hooks/useDashboardData'
import type {
  AttendanceStatus,
  HighlightCard,
} from '../../lib/sampleDashboardData'

const iconMap = {
  award: Award,
  flame: Flame,
  clock: Clock3,
  check: CheckCircle2,
  alert: AlertTriangle,
  'user-x': UserX,
} as const

function statusTone(status: AttendanceStatus) {
  switch (status) {
    case 'On time':
    case 'Working':
      return 'success' as const
    case 'Late':
    case 'Not started':
      return 'warning' as const
    case 'Absent':
      return 'danger' as const
  }
}

function HighlightStat({
  card,
  sample,
}: {
  card: HighlightCard
  sample?: boolean
}) {
  const Icon = iconMap[card.icon]
  return (
    <div className="relative flex min-h-[180px] flex-col items-start rounded-[2rem] bg-soft/80 p-5">
      {sample ? (
        <div className="absolute top-4 right-4">
          <StatusChip tone="neutral">Sample data</StatusChip>
        </div>
      ) : null}
      <IconCircle tone={card.featured ? 'ink' : 'soft'} size="lg">
        <Icon className="h-5 w-5" />
      </IconCircle>
      <p className="mt-auto pt-8 text-2xl font-semibold tracking-tight text-ink">
        {card.value}
      </p>
      {card.detail ? (
        <p className="mt-1 text-sm text-ink-muted">{card.detail}</p>
      ) : null}
      <p className="mt-2 text-xs font-medium text-ink-muted">{card.label}</p>
    </div>
  )
}

function AttendanceChart({
  statistics,
}: {
  statistics: ReturnType<typeof useDashboardData>['statistics']
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const max = Math.max(
    ...statistics.map((period) => period.onTime + period.late),
    1,
  )

  return (
    <div className="relative h-64">
      <div className="flex h-full items-end gap-2 px-1">
        {statistics.map((period, index) => {
          const total = period.onTime + period.late
          const onTimeHeight = `${(period.onTime / max) * 100}%`
          const lateHeight = `${(period.late / max) * 100}%`
          return (
            <div
              key={period.label}
              className="group relative flex flex-1 flex-col items-center gap-2"
              onMouseEnter={() => setHoverIndex(index)}
              onMouseLeave={() => setHoverIndex(null)}
            >
              <div className="flex h-48 w-full items-end justify-center gap-1">
                <div
                  className="w-[42%] rounded-full bg-ink"
                  style={{ height: onTimeHeight }}
                />
                <div
                  className="w-[42%] rounded-full bg-bar-light"
                  style={{ height: lateHeight }}
                />
              </div>
              <span className="text-[11px] font-medium text-ink-muted">
                {period.label}
              </span>
              {hoverIndex === index ? (
                <div className="absolute bottom-[calc(100%-1.5rem)] left-1/2 z-10 -translate-x-1/2 rounded-full bg-ink px-3 py-1.5 text-xs whitespace-nowrap text-white shadow-[var(--shadow-soft)]">
                  On time {period.onTime} · Late {period.late} · Total {total}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const data = useDashboardData()
  const [statusFilter, setStatusFilter] = useState('all')

  const filteredRows =
    statusFilter === 'all'
      ? data.todayAttendance
      : statusFilter === 'Working'
        ? data.todayAttendance.filter((row) => row.showWorking)
        : data.todayAttendance.filter((row) => row.status === statusFilter)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Dashboard</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Overview of today’s attendance.
        </p>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-ink">Highlights</h2>
            <p className="mt-1 text-sm text-ink-muted">
              This month at a glance
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {data.highlights.map((card) => (
            <HighlightStat
              key={card.id}
              card={card}
              sample={card.id !== 'late' && card.id !== 'absent'}
            />
          ))}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <SectionHeader
            title="Attendance Statistics"
            subtitle="On time vs late over the last 12 months"
            action={<StatusChip tone="neutral">Sample data</StatusChip>}
          />
          <div className="mt-6">
            <AttendanceChart statistics={data.statistics} />
          </div>
          <div className="mt-4 flex gap-4 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-ink" /> On time
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-bar-light" /> Late
            </span>
          </div>
        </Card>

        <Card>
          <SectionHeader title="Live Activity" subtitle="Recent clock events" />
          {data.liveEmpty ? (
            <div className="mt-5 rounded-[1.25rem] bg-soft/80 px-4 py-10 text-center text-sm text-ink-muted">
              No recent clock events yet.
            </div>
          ) : (
            <ul className="mt-5 space-y-3">
              {data.liveActivity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-[1.25rem] bg-soft/80 px-3 py-3"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-sm font-semibold text-ink">
                    {item.name.charAt(0)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {item.name}
                    </p>
                    <p className="text-xs text-ink-muted">{item.detail}</p>
                  </div>
                  <StatusChip
                    tone={item.direction === 'IN' ? 'success' : 'warning'}
                  >
                    {item.direction}
                  </StatusChip>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <Card>
        <SectionHeader
          title="Today's Attendance"
          action={
            <>
              <label className="sr-only" htmlFor="status-filter">
                Status
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="min-h-11 rounded-full border border-line bg-soft px-4 text-sm text-ink outline-none"
              >
                <option value="all">Status</option>
                <option value="On time">On time</option>
                <option value="Late">Late</option>
                <option value="Absent">Absent</option>
                <option value="Working">Working</option>
                <option value="Not started">Not started</option>
              </select>
              <PillButton variant="primary">
                Export
                <Download className="h-4 w-4" />
              </PillButton>
            </>
          }
        />

        <div className="mt-5 space-y-2">
          {data.todayEmpty ? (
            <div className="rounded-[1.25rem] bg-soft/80 px-4 py-10 text-center text-sm text-ink-muted">
              No active employees scheduled for today.
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="rounded-[1.25rem] bg-soft/80 px-4 py-10 text-center text-sm text-ink-muted">
              No employees match this status.
            </div>
          ) : (
            filteredRows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-2 items-center gap-3 rounded-[1.25rem] bg-soft/80 px-4 py-3 text-sm md:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_1fr]"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-xs font-semibold">
                    {row.employee.charAt(0)}
                  </span>
                  <span className="font-medium text-ink">{row.employee}</span>
                </div>
                <span className="text-ink-muted">{row.shift}</span>
                <span className="text-ink-muted">{row.clockIn}</span>
                <span className="text-ink-muted">{row.clockOut}</span>
                <div className="flex flex-wrap items-center gap-2 md:justify-self-end">
                  <StatusChip tone={statusTone(row.status)}>
                    {row.status}
                  </StatusChip>
                  {row.showWorking ? (
                    <StatusChip tone="success">Working</StatusChip>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  )
}
