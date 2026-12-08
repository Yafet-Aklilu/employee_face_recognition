import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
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
const BATCH_LIMIT = 450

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

/** Deletes the employee, face templates, and all attendance events for them. */
export async function deleteEmployee(id: string): Promise<void> {
  const attendanceQuery = query(
    collection(db, 'attendance'),
    where('employeeId', '==', id),
  )
  const attendanceSnap = await getDocs(attendanceQuery)
  const attendanceRefs = attendanceSnap.docs.map((document) => document.ref)

  for (let i = 0; i < attendanceRefs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db)
    for (const ref of attendanceRefs.slice(i, i + BATCH_LIMIT)) {
      batch.delete(ref)
    }
    await batch.commit()
  }

  const controlRef = doc(db, 'kiosk', 'control')
  const controlSnap = await getDoc(controlRef)
  const controlEmployeeId = controlSnap.data()?.employeeId

  await Promise.all([
    deleteDoc(doc(db, 'faces', id)).catch(() => {
      // Face doc may not exist yet.
    }),
    deleteDoc(doc(db, 'employees', id)),
    controlEmployeeId === id
      ? setDoc(
          controlRef,
          {
            mode: 'scan',
            employeeId: null,
            employeeName: null,
            requestedAt: serverTimestamp(),
            lastResult: null,
          },
          { merge: true },
        )
      : Promise.resolve(),
  ])
}
