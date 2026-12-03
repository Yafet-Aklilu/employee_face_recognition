import type { Timestamp } from 'firebase/firestore'

export type EmployeeStatus = 'active' | 'inactive'

export interface Employee {
  id: string
  name: string
  role: string
  shiftStart: string
  shiftEnd: string
  workDays: number[]
  status: EmployeeStatus
  faceRegistered: boolean
  createdAt: Timestamp | null
}

export type EmployeeInput = {
  name: string
  role: string
  shiftStart: string
  shiftEnd: string
  workDays: number[]
}
