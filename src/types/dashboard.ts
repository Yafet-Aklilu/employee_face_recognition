export type AttendanceStatus =
  | 'On time'
  | 'Late'
  | 'Absent'
  | 'Working'
  | 'Not started'

export type ActivityDirection = 'IN' | 'OUT'

export type HighlightCard = {
  id: string
  label: string
  value: string
  detail?: string
}

export type AttendancePeriod = {
  dayKey: string
  label: string
  onTime: number
  late: number
}

export type LiveActivityItem = {
  id: string
  name: string
  detail: string
  direction: ActivityDirection
}

export type TodayAttendanceRow = {
  id: string
  employee: string
  shift: string
  clockIn: string
  clockOut: string
  status: AttendanceStatus
  showWorking?: boolean
}
