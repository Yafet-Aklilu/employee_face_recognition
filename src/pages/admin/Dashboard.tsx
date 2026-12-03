import { useState } from 'react'
import Card from '../../components/ui/Card'
import SectionHeader from '../../components/ui/SectionHeader'
import StatusChip from '../../components/ui/StatusChip'
import { useDashboardData } from '../../hooks/useDashboardData'
import type { AttendanceStatus, HighlightCard } from '../../types/dashboard'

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

function HighlightStat({ card }: { card: HighlightCard }) {
  return (
    <div className="relative flex min-h-[160px] flex-col items-start rounded-[var(--radius-card)] bg-soft/80 p-5">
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
  needsData,
}: {
  statistics: ReturnType<typeof useDashboardData>['statistics']
  needsData: boolean
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  if (needsData) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-ink-muted">
        Needs data to summarize
      </div>
    )
  }

  const max = Math.max(
    ...statistics.map((period) => Math.max(period.onTime, period.late)),
    1,
  )

  return (
    <div className="relative h-64">
      <div className="flex h-full items-end gap-1 px-1 sm:gap-2">
        {statistics.map((period, index) => {
          const total = period.onTime + period.late
          const onTimeHeight = `${(period.onTime / max) * 100}%`
          const lateHeight = `${(period.late / max) * 100}%`
          return (
            <div
              key={period.dayKey}
              className="group relative flex min-w-0 flex-1 flex-col items-center gap-2"
              onMouseEnter={() => setHoverIndex(index)}
              onMouseLeave={() => setHoverIndex(null)}
            >
              <div className="flex h-48 w-full items-end justify-center gap-0.5 sm:gap-1">
                <div
                  className="w-[42%] rounded-full bg-ink"
                  style={{ height: onTimeHeight }}
                />
                <div
                  className="w-[42%] rounded-full bg-bar-light"
                  style={{ height: lateHeight }}
                />
              </div>
              <span className="max-w-full truncate text-[10px] font-medium text-ink-muted sm:text-[11px]">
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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-ink">Dashboard</h1>

      <section>
        <h2 className="mb-4 text-xl font-semibold text-ink">Highlights</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {data.highlights.map((card) => (
            <HighlightStat key={card.id} card={card} />
          ))}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <SectionHeader title="Last 14 days" />
          <div className="mt-6">
            <AttendanceChart
              statistics={data.statistics}
              needsData={data.chartNeedsData}
            />
          </div>
          {!data.chartNeedsData ? (
            <div className="mt-4 flex gap-4 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-ink" /> On time
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-bar-light" /> Late
              </span>
            </div>
          ) : null}
        </Card>

        <Card>
          <SectionHeader title="Live activity" />
          {data.liveEmpty ? (
            <div className="mt-5 rounded-[var(--radius-card)] bg-soft/80 px-4 py-10 text-center text-sm text-ink-muted">
              No activity yet
            </div>
          ) : (
            <ul className="mt-5 space-y-3">
              {data.liveActivity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-[var(--radius-card)] bg-soft/80 px-3 py-3"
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
        <SectionHeader title="Today's attendance" />

        <div className="mt-5 space-y-2">
          {data.todayEmpty ? (
            <div className="rounded-[var(--radius-card)] bg-soft/80 px-4 py-10 text-center text-sm text-ink-muted">
              No activity yet
            </div>
          ) : (
            data.todayAttendance.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-2 items-center gap-3 rounded-[var(--radius-card)] bg-soft/80 px-4 py-3 text-sm md:grid-cols-[1.4fr_1fr_0.8fr_0.8fr_1fr]"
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
