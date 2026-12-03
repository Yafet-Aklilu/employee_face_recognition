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
  featured?: boolean
  icon:
    | 'award'
    | 'flame'
    | 'clock'
    | 'check'
    | 'alert'
    | 'user-x'
}

export type AttendancePeriod = {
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

export type DashboardData = {
  highlights: HighlightCard[]
  statistics: AttendancePeriod[]
  liveActivity: LiveActivityItem[]
  todayAttendance: TodayAttendanceRow[]
}

export const sampleDashboardData: DashboardData = {
  highlights: [
    {
      id: 'eom',
      label: 'Employee of the Month',
      value: 'Sara Bekele',
      detail: 'Score 98',
      featured: true,
      icon: 'award',
    },
    {
      id: 'streak',
      label: 'Longest On-time Streak',
      value: '21 days',
      detail: 'Daniel Haile',
      icon: 'flame',
    },
    {
      id: 'hours',
      label: 'Most Hours This Month',
      value: '168h',
      detail: 'Mekdes Tadesse',
      icon: 'clock',
    },
    {
      id: 'perfect',
      label: 'Perfect Attendance',
      value: '12',
      icon: 'check',
    },
    {
      id: 'late',
      label: 'Late Today',
      value: '3',
      icon: 'alert',
    },
    {
      id: 'absent',
      label: 'Absent Today',
      value: '2',
      icon: 'user-x',
    },
  ],
  statistics: [
    { label: 'Jan', onTime: 42, late: 8 },
    { label: 'Feb', onTime: 38, late: 10 },
    { label: 'Mar', onTime: 45, late: 6 },
    { label: 'Apr', onTime: 40, late: 9 },
    { label: 'May', onTime: 48, late: 5 },
    { label: 'Jun', onTime: 44, late: 7 },
    { label: 'Jul', onTime: 46, late: 6 },
    { label: 'Aug', onTime: 41, late: 11 },
    { label: 'Sep', onTime: 49, late: 4 },
    { label: 'Oct', onTime: 43, late: 8 },
    { label: 'Nov', onTime: 47, late: 5 },
    { label: 'Dec', onTime: 39, late: 9 },
  ],
  liveActivity: [
    {
      id: '1',
      name: 'Helen Girma',
      detail: 'Clocked in 08:02',
      direction: 'IN',
    },
    {
      id: '2',
      name: 'Yonas Alemu',
      detail: 'Clocked out 12:05',
      direction: 'OUT',
    },
    {
      id: '3',
      name: 'Liya Kebede',
      detail: 'Clocked in 08:11',
      direction: 'IN',
    },
    {
      id: '4',
      name: 'Abel Tesfaye',
      detail: 'Clocked in 07:58',
      direction: 'IN',
    },
    {
      id: '5',
      name: 'Naomi Desta',
      detail: 'Clocked out 17:01',
      direction: 'OUT',
    },
  ],
  todayAttendance: [
    {
      id: '1',
      employee: 'Helen Girma',
      shift: '09:00 - 17:00',
      clockIn: '08:02',
      clockOut: '—',
      status: 'Working',
    },
    {
      id: '2',
      employee: 'Yonas Alemu',
      shift: '09:00 - 17:00',
      clockIn: '09:18',
      clockOut: '12:05',
      status: 'Late',
    },
    {
      id: '3',
      employee: 'Liya Kebede',
      shift: '08:00 - 16:00',
      clockIn: '08:11',
      clockOut: '—',
      status: 'Late',
    },
    {
      id: '4',
      employee: 'Abel Tesfaye',
      shift: '09:00 - 17:00',
      clockIn: '07:58',
      clockOut: '—',
      status: 'On time',
    },
    {
      id: '5',
      employee: 'Naomi Desta',
      shift: '10:00 - 18:00',
      clockIn: '—',
      clockOut: '—',
      status: 'Absent',
    },
  ],
}
