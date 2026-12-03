import {
  Timestamp,
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import type {
  Employee,
  EmployeeInput,
  EmployeeStatus,
} from '../types/employee'
import { db } from './firebase'

const employeesCollection = collection(db, 'employees')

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

export function subscribeToEmployees(
  onData: (employees: Employee[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const employeesQuery = query(employeesCollection, orderBy('name'))

  return onSnapshot(
    employeesQuery,
    (snapshot) => {
      const employees = snapshot.docs.map((document) =>
        mapEmployee(document.id, document.data()),
      )
      onData(employees)
    },
    (error) => {
      onError?.(error)
    },
  )
}

export async function addEmployee(input: EmployeeInput): Promise<string> {
  const document = await addDoc(employeesCollection, {
    name: input.name.trim(),
    role: input.role.trim(),
    shiftStart: input.shiftStart,
    shiftEnd: input.shiftEnd,
    workDays: [...input.workDays].sort((a, b) => a - b),
    status: 'active' as EmployeeStatus,
    faceRegistered: false,
    createdAt: serverTimestamp(),
  })

  return document.id
}

export async function updateEmployee(
  id: string,
  input: EmployeeInput,
): Promise<void> {
  await updateDoc(doc(db, 'employees', id), {
    name: input.name.trim(),
    role: input.role.trim(),
    shiftStart: input.shiftStart,
    shiftEnd: input.shiftEnd,
    workDays: [...input.workDays].sort((a, b) => a - b),
  })
}

export async function setEmployeeStatus(
  id: string,
  status: EmployeeStatus,
): Promise<void> {
  await updateDoc(doc(db, 'employees', id), { status })
}
