import {
  Timestamp,
  addDoc,
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import { CLOCK_COOLDOWN_SECONDS, TIMEZONE } from '../config/kiosk'
import type {
  AttendanceEvent,
  AttendanceType,
  RecordClockResult,
} from '../types/attendance'
import { db } from './firebase'
import { formatTimeInZone, getDayKey } from './timezone'

const attendanceCollection = collection(db, 'attendance')

function mapAttendance(id: string, data: DocumentData): AttendanceEvent {
  return {
    id,
    employeeId: String(data.employeeId ?? ''),
    employeeName: String(data.employeeName ?? ''),
    type: data.type === 'OUT' ? 'OUT' : 'IN',
    timestamp: data.timestamp instanceof Timestamp ? data.timestamp : null,
    dayKey: String(data.dayKey ?? ''),
    source: 'kiosk',
  }
}

function sortByTimestampDesc(events: AttendanceEvent[]): AttendanceEvent[] {
  return [...events].sort((a, b) => {
    const aTime = a.timestamp?.toMillis() ?? 0
    const bTime = b.timestamp?.toMillis() ?? 0
    return bTime - aTime
  })
}

export async function recordClock(employee: {
  id: string
  name: string
}): Promise<RecordClockResult> {
  const dayKey = getDayKey(new Date(), TIMEZONE)
  const existingQuery = query(
    attendanceCollection,
    where('employeeId', '==', employee.id),
    where('dayKey', '==', dayKey),
  )

  const snapshot = await getDocs(existingQuery)
  const events = sortByTimestampDesc(
    snapshot.docs.map((document) =>
      mapAttendance(document.id, document.data()),
    ),
  )

  const latest = events[0] ?? null
  if (latest?.timestamp) {
    const ageMs = Date.now() - latest.timestamp.toMillis()
    if (ageMs < CLOCK_COOLDOWN_SECONDS * 1000) {
      return { status: 'cooldown' }
    }
  }

  const type: AttendanceType =
    !latest || latest.type === 'OUT' ? 'IN' : 'OUT'

  const created = await addDoc(attendanceCollection, {
    employeeId: employee.id,
    employeeName: employee.name,
    type,
    timestamp: serverTimestamp(),
    dayKey,
    source: 'kiosk',
  })

  return {
    status: 'recorded',
    id: created.id,
    type,
    time: formatTimeInZone(new Date(), TIMEZONE),
  }
}

export function subscribeToAttendanceForDay(
  dayKey: string,
  onData: (events: AttendanceEvent[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const dayQuery = query(
    attendanceCollection,
    where('dayKey', '==', dayKey),
  )

  return onSnapshot(
    dayQuery,
    { includeMetadataChanges: false },
    (snapshot) => {
      const events = sortByTimestampDesc(
        snapshot.docs.map((document) =>
          mapAttendance(
            document.id,
            document.data({ serverTimestamps: 'estimate' }),
          ),
        ),
      )
      onData(events)
    },
    (error) => {
      onError?.(error)
    },
  )
}

export function subscribeToRecentAttendance(
  max: number,
  onData: (events: AttendanceEvent[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const recentQuery = query(
    attendanceCollection,
    orderBy('timestamp', 'desc'),
    limit(max),
  )

  return onSnapshot(
    recentQuery,
    (snapshot) => {
      const events = snapshot.docs.map((document) =>
        mapAttendance(
          document.id,
          document.data({ serverTimestamps: 'estimate' }),
        ),
      )
      onData(events)
    },
    (error) => {
      onError?.(error)
    },
  )
}

/** Range query on dayKey only (single-field index). Inclusive bounds. */
export function subscribeToAttendanceRange(
  startDayKey: string,
  endDayKey: string,
  onData: (events: AttendanceEvent[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const rangeQuery = query(
    attendanceCollection,
    where('dayKey', '>=', startDayKey),
    where('dayKey', '<=', endDayKey),
  )

  return onSnapshot(
    rangeQuery,
    (snapshot) => {
      const events = sortByTimestampDesc(
        snapshot.docs.map((document) =>
          mapAttendance(
            document.id,
            document.data({ serverTimestamps: 'estimate' }),
          ),
        ),
      )
      onData(events)
    },
    (error) => {
      onError?.(error)
    },
  )
}
