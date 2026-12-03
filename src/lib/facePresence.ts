import {
  FACE_LOSS_FRAME_THRESHOLD,
  FACE_LOSS_GRACE_MS,
} from '../config/kiosk'

export type FacePresenceState = {
  present: boolean
  inGrace: boolean
  lost: boolean
}

export function createFacePresenceTracker() {
  let noFaceFrames = 0
  let graceStartedAt: number | null = null
  let present = false

  return {
    update(detected: boolean, now = performance.now()): FacePresenceState {
      if (detected) {
        noFaceFrames = 0
        graceStartedAt = null
        present = true
        return { present: true, inGrace: false, lost: false }
      }

      noFaceFrames += 1

      // Ignore brief single-frame (or short) dips.
      if (noFaceFrames < FACE_LOSS_FRAME_THRESHOLD) {
        return { present, inGrace: false, lost: false }
      }

      if (graceStartedAt === null) {
        graceStartedAt = now
      }

      const elapsed = now - graceStartedAt
      if (elapsed >= FACE_LOSS_GRACE_MS) {
        const wasPresent = present
        present = false
        return { present: false, inGrace: false, lost: wasPresent }
      }

      // Grace: keep treating as present, but paused.
      return { present: true, inGrace: true, lost: false }
    },

    reset() {
      noFaceFrames = 0
      graceStartedAt = null
      present = false
    },
  }
}
