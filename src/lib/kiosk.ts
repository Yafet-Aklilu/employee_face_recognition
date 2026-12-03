import * as faceapi from '@vladmandic/face-api'
import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { DUPLICATE_FACE_THRESHOLD } from '../config/kiosk'
import { db } from './firebase'
import { fetchAllEmployees, fetchAllFaceSamples } from './facesCatalog'

export type KioskMode = 'scan' | 'register'

export type KioskLastResult = {
  employeeId: string
  status: 'duplicate'
  matchedEmployeeName: string
  at: Timestamp | null
}

export type KioskControl = {
  mode: KioskMode
  employeeId: string | null
  employeeName: string | null
  requestedAt: Timestamp | null
  lastResult: KioskLastResult | null
}

export type FaceSample = {
  values: number[]
}

export type SaveFaceResult =
  | { status: 'saved' }
  | { status: 'duplicate'; matchedEmployeeName: string }

const controlRef = doc(db, 'kiosk', 'control')

export const DEFAULT_KIOSK_CONTROL: KioskControl = {
  mode: 'scan',
  employeeId: null,
  employeeName: null,
  requestedAt: null,
  lastResult: null,
}

function mapLastResult(raw: unknown): KioskLastResult | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Record<string, unknown>
  if (data.status !== 'duplicate') return null
  if (typeof data.employeeId !== 'string') return null
  if (typeof data.matchedEmployeeName !== 'string') return null

  return {
    employeeId: data.employeeId,
    status: 'duplicate',
    matchedEmployeeName: data.matchedEmployeeName,
    at:
      data.at && typeof data.at === 'object' && 'toDate' in data.at
        ? (data.at as Timestamp)
        : null,
  }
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
    lastResult: mapLastResult(data.lastResult),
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
  await setDoc(
    controlRef,
    {
      mode: 'register',
      employeeId,
      employeeName,
      requestedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function cancelRegistration(): Promise<void> {
  await setDoc(
    controlRef,
    {
      mode: 'scan',
      employeeId: null,
      employeeName: null,
      requestedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function dismissLastResult(): Promise<void> {
  await setDoc(
    controlRef,
    {
      lastResult: null,
    },
    { merge: true },
  )
}

async function findDuplicateMatch(
  employeeId: string,
  samples: number[][],
): Promise<string | null> {
  const [faces, employees] = await Promise.all([
    fetchAllFaceSamples(),
    fetchAllEmployees(),
  ])

  const others = faces.filter(
    (face) => face.employeeId !== employeeId && face.samples.length > 0,
  )
  if (others.length === 0) return null

  const labeled = others.map(
    (face) =>
      new faceapi.LabeledFaceDescriptors(
        face.employeeId,
        face.samples.map((sample) => new Float32Array(sample)),
      ),
  )
  const matcher = new faceapi.FaceMatcher(labeled, DUPLICATE_FACE_THRESHOLD)
  const counts = new Map<string, number>()

  for (const sample of samples) {
    const match = matcher.findBestMatch(new Float32Array(sample))
    if (match.label === 'unknown') continue
    counts.set(match.label, (counts.get(match.label) ?? 0) + 1)
  }

  let topLabel: string | null = null
  let topCount = 0
  for (const [label, count] of counts) {
    if (count > topCount) {
      topLabel = label
      topCount = count
    }
  }

  if (!topLabel || topCount < 3) return null

  const matched =
    employees.find((employee) => employee.id === topLabel)?.name ?? topLabel
  return matched
}

export async function saveFaceSamples(
  employeeId: string,
  samples: number[][],
): Promise<SaveFaceResult> {
  const duplicateName = await findDuplicateMatch(employeeId, samples)
  if (duplicateName) {
    await setDoc(controlRef, {
      mode: 'scan',
      employeeId: null,
      employeeName: null,
      requestedAt: serverTimestamp(),
      lastResult: {
        employeeId,
        status: 'duplicate',
        matchedEmployeeName: duplicateName,
        at: serverTimestamp(),
      },
    })
    return { status: 'duplicate', matchedEmployeeName: duplicateName }
  }

  const wrapped: FaceSample[] = samples.map((values) => ({
    values: [...values],
  }))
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
    lastResult: null,
  })

  await batch.commit()
  return { status: 'saved' }
}
