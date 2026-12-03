import * as faceapi from '@vladmandic/face-api'
import { MATCH_THRESHOLD } from '../config/kiosk'
import { fetchAllEmployees, fetchAllFaceSamples } from './facesCatalog'
import type { Employee } from '../types/employee'

export type RecognitionCatalog = {
  employeesById: Map<string, Employee>
  matcher: faceapi.FaceMatcher | null
  labeledDescriptors: faceapi.LabeledFaceDescriptors[]
  registeredCount: number
}

export async function loadRecognitionCatalog(): Promise<RecognitionCatalog> {
  const [employees, faces] = await Promise.all([
    fetchAllEmployees(),
    fetchAllFaceSamples(),
  ])

  const employeesById = new Map(employees.map((employee) => [employee.id, employee]))

  const labeled = faces
    .filter((face) => face.samples.length > 0)
    .map(
      (face) =>
        new faceapi.LabeledFaceDescriptors(
          face.employeeId,
          face.samples.map((sample) => new Float32Array(sample)),
        ),
    )

  const matcher =
    labeled.length > 0
      ? new faceapi.FaceMatcher(labeled, MATCH_THRESHOLD)
      : null

  return {
    employeesById,
    matcher,
    labeledDescriptors: labeled,
    registeredCount: labeled.length,
  }
}
