import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from './firebase'

export type KioskMode = 'scan' | 'register'

export type KioskControl = {
  mode: KioskMode
  employeeId: string | null
  employeeName: string | null
  requestedAt: Timestamp | null
}

export type FaceSample = {
  values: number[]
}

const controlRef = doc(db, 'kiosk', 'control')

export const DEFAULT_KIOSK_CONTROL: KioskControl = {
  mode: 'scan',
  employeeId: null,
  employeeName: null,
  requestedAt: null,
}

function mapControl(data: Record<string, unknown> | undefined): KioskControl {
  if (!data) return DEFAULT_KIOSK_CONTROL

  return {
    mode: data.mode === 'register' ? 'register' : 'scan',
    employeeId: typeof data.employeeId === 'string' ? data.employeeId : null,
    employeeName:
      typeof data.employeeName === 'string' ? data.employeeName : null,
    requestedAt:
      data.requestedAt &&
      typeof data.requestedAt === 'object' &&
      'toDate' in data.requestedAt
        ? (data.requestedAt as Timestamp)
        : null,
  }
}

export function subscribeToControl(
  onData: (control: KioskControl) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    controlRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(DEFAULT_KIOSK_CONTROL)
        return
      }
      onData(mapControl(snapshot.data()))
    },
    (error) => {
      onError?.(error)
    },
  )
}

export async function requestRegistration(
  employeeId: string,
  employeeName: string,
): Promise<void> {
  await setDoc(controlRef, {
    mode: 'register',
    employeeId,
    employeeName,
    requestedAt: serverTimestamp(),
  })
}

export async function cancelRegistration(): Promise<void> {
  await setDoc(controlRef, {
    mode: 'scan',
    employeeId: null,
    employeeName: null,
    requestedAt: serverTimestamp(),
  })
}

export async function saveFaceSamples(
  employeeId: string,
  samples: number[][],
): Promise<void> {
  const wrapped: FaceSample[] = samples.map((values) => ({ values: [...values] }))
  const batch = writeBatch(db)

  batch.set(doc(db, 'faces', employeeId), {
    samples: wrapped,
    updatedAt: serverTimestamp(),
  })

  batch.update(doc(db, 'employees', employeeId), {
    faceRegistered: true,
  })

  batch.set(controlRef, {
    mode: 'scan',
    employeeId: null,
    employeeName: null,
    requestedAt: serverTimestamp(),
  })

  await batch.commit()
}
