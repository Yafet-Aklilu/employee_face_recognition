import type { Timestamp } from 'firebase/firestore'

export type AttendanceType = 'IN' | 'OUT'

export interface AttendanceEvent {
  id: string
  employeeId: string
  employeeName: string
  type: AttendanceType
  timestamp: Timestamp | null
  dayKey: string
  source: 'kiosk'
}

export type RecordClockResult =
  | { status: 'cooldown' }
  | { status: 'recorded'; type: AttendanceType; time: string }
