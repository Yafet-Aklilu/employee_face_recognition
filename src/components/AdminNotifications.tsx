import { Bell } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { TIMEZONE } from '../config/kiosk'
import { subscribeToRecentAttendance } from '../lib/attendance'
import { getClockMessage } from '../lib/clockMessages'
import { subscribeToEmployees } from '../lib/employees'
import { formatTimeInZone } from '../lib/timezone'
import type { AttendanceEvent } from '../types/attendance'
import type { Employee } from '../types/employee'

type ToastItem = {
  id: string
  message: string
}

type FeedItem = {
  id: string
  name: string
  message: string
  time: string
}

const TOAST_MS = 6_000
const MAX_TOASTS = 3
const FEED_LIMIT = 20

export default function AdminNotifications() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [events, setEvents] = useState<AttendanceEvent[]>([])
  const [open, setOpen] = useState(false)
  const [unreadIds, setUnreadIds] = useState<Set<string>>(() => new Set())
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(
    () => new Set(),
  )
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const primedRef = useRef(false)
  const knownIdsRef = useRef<Set<string>>(new Set())
  const employeesRef = useRef<Employee[]>([])
  const panelRef = useRef<HTMLDivElement | null>(null)
  const toastTimersRef = useRef<Map<string, number>>(new Map())

  useEffect(() => {
    employeesRef.current = employees
  }, [employees])

  useEffect(() => {
    return subscribeToEmployees(setEmployees, (error) => {
      console.error('Failed to load employees for notifications:', error)
    })
  }, [])

  useEffect(() => {
    return subscribeToRecentAttendance(
      FEED_LIMIT,
      (next) => {
        if (!primedRef.current) {
          knownIdsRef.current = new Set(next.map((event) => event.id))
          primedRef.current = true
          setEvents(next)
          return
        }

        const fresh = next.filter(
          (event) => !knownIdsRef.current.has(event.id),
        )
        for (const event of fresh) {
          knownIdsRef.current.add(event.id)
        }

        if (fresh.length > 0) {
          setUnreadIds((current) => {
            const nextUnread = new Set(current)
            for (const event of fresh) nextUnread.add(event.id)
            return nextUnread
          })

          const additions = fresh.map((event) => ({
            id: event.id,
            message: messageForEvent(event, employeesRef.current),
          }))

          setToasts((current) => {
            const merged = [...additions, ...current].slice(0, MAX_TOASTS)
            const kept = new Set(merged.map((item) => item.id))
            for (const [id, timer] of toastTimersRef.current) {
              if (!kept.has(id)) {
                window.clearTimeout(timer)
                toastTimersRef.current.delete(id)
              }
            }
            for (const toast of additions) {
              if (toastTimersRef.current.has(toast.id)) continue
              if (!kept.has(toast.id)) continue
              const timer = window.setTimeout(() => {
                toastTimersRef.current.delete(toast.id)
                setToasts((items) =>
                  items.filter((item) => item.id !== toast.id),
                )
              }, TOAST_MS)
              toastTimersRef.current.set(toast.id, timer)
            }
            return merged
          })
        }

        setEvents(next)
      },
      (error) => {
        console.error('Failed to load notification feed:', error)
      },
    )
  }, [])

  useEffect(() => {
    const timers = toastTimersRef.current
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: MouseEvent) {
      if (!panelRef.current) return
      if (!panelRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  const feed: FeedItem[] = useMemo(
    () =>
      events
        .filter((event) => !dismissedIds.has(event.id))
        .map((event) => ({
          id: event.id,
          name: event.employeeName,
          message: messageForEvent(event, employees),
          time: event.timestamp
            ? formatTimeInZone(event.timestamp.toDate(), TIMEZONE)
            : '--:--',
        })),
    [events, employees, dismissedIds],
  )

  const unreadCount = useMemo(() => {
    let count = 0
    for (const id of unreadIds) {
      if (!dismissedIds.has(id)) count += 1
    }
    return count
  }, [unreadIds, dismissedIds])

  function dismissToast(id: string) {
    const timer = toastTimersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      toastTimersRef.current.delete(id)
    }
    setToasts((current) => current.filter((item) => item.id !== id))
  }

  function clearAllNotifications() {
    for (const timer of toastTimersRef.current.values()) {
      window.clearTimeout(timer)
    }
    toastTimersRef.current.clear()
    setToasts([])
    setUnreadIds(new Set())
    setDismissedIds((current) => {
      const next = new Set(current)
      for (const event of events) next.add(event.id)
      return next
    })
  }

  function openPanel() {
    setOpen(true)
    setUnreadIds(new Set())
  }

  return (
    <>
      <div className="relative" ref={panelRef}>
        <button
          type="button"
          aria-label="Notifications"
          aria-expanded={open}
          onClick={() => {
            if (open) {
              setOpen(false)
              return
            }
            openPanel()
          }}
          className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:bg-soft"
        >
          <Bell className="h-5 w-5" aria-hidden />
          {unreadCount > 0 ? (
            <span className="absolute -top-1 -right-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : null}
        </button>

        {open ? (
          <div className="absolute top-12 right-0 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <p className="text-sm font-semibold text-ink">Recent clocks</p>
              <button
                type="button"
                className="text-xs font-medium text-ink-muted transition hover:text-ink disabled:opacity-40"
                disabled={feed.length === 0 && toasts.length === 0}
                onClick={clearAllNotifications}
              >
                Clear
              </button>
            </div>
            {feed.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-muted">
                No activity yet
              </p>
            ) : (
              <ul className="max-h-80 overflow-y-auto">
                {feed.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0"
                  >
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-soft text-sm font-semibold text-ink">
                      {item.name.charAt(0)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink">{item.message}</p>
                      <p className="mt-1 text-xs text-ink-muted">{item.time}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      <div
        className="pointer-events-none fixed top-4 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <button
            key={toast.id}
            type="button"
            className="pointer-events-auto rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-left text-sm text-ink shadow-[var(--shadow-soft)]"
            onClick={() => dismissToast(toast.id)}
          >
            {toast.message}
          </button>
        ))}
      </div>
    </>
  )
}

function messageForEvent(
  event: AttendanceEvent,
  employees: Employee[],
): string {
  const employee = employees.find((item) => item.id === event.employeeId)
  if (!event.timestamp || !employee) {
    return `${event.employeeName} clocked ${event.type}`
  }

  return getClockMessage(
    {
      id: event.id,
      type: event.type,
      at: event.timestamp.toDate(),
    },
    {
      name: employee.name,
      shiftStart: employee.shiftStart,
      shiftEnd: employee.shiftEnd,
      workDays: employee.workDays,
    },
  ).adminText
}
