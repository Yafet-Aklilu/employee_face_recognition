import {
  Timestamp,
  collection,
  getDocs,
  type DocumentData,
} from 'firebase/firestore'
import type { Employee } from '../types/employee'
import { db } from './firebase'

function mapEmployee(id: string, data: DocumentData): Employee {
  return {
    id,
    name: String(data.name ?? ''),
    role: String(data.role ?? ''),
    shiftStart: String(data.shiftStart ?? ''),
    shiftEnd: String(data.shiftEnd ?? ''),
    workDays: Array.isArray(data.workDays)
      ? data.workDays.map((day: unknown) => Number(day))
      : [],
    status: data.status === 'inactive' ? 'inactive' : 'active',
    faceRegistered: Boolean(data.faceRegistered),
    createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
  }
}

export async function fetchAllEmployees(): Promise<Employee[]> {
  const snapshot = await getDocs(collection(db, 'employees'))
  return snapshot.docs
    .map((document) => mapEmployee(document.id, document.data()))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function fetchAllFaceSamples(): Promise<
  { employeeId: string; samples: number[][] }[]
> {
  const snapshot = await getDocs(collection(db, 'faces'))
  return snapshot.docs.map((document) => {
    const data = document.data()
    const samplesRaw = Array.isArray(data.samples) ? data.samples : []
    const samples = samplesRaw
      .map((sample: unknown) => {
        if (
          sample &&
          typeof sample === 'object' &&
          'values' in sample &&
          Array.isArray((sample as { values: unknown }).values)
        ) {
          return (sample as { values: unknown[] }).values.map((value) =>
            Number(value),
          )
        }
        return null
      })
      .filter((sample): sample is number[] => Boolean(sample))

    return {
      employeeId: document.id,
      samples,
    }
  })
}
