import type { FaceLandmarks68 } from '@vladmandic/face-api'

function distance(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

/** Eye aspect ratio from six landmark points (face-api eye order). */
function eyeAspectRatio(
  eye: Array<{ x: number; y: number }>,
): number {
  if (eye.length < 6) return 1
  const vertical1 = distance(eye[1], eye[5])
  const vertical2 = distance(eye[2], eye[4])
  const horizontal = distance(eye[0], eye[3])
  if (horizontal === 0) return 1
  return (vertical1 + vertical2) / (2 * horizontal)
}

export function averageEyeAspectRatio(landmarks: FaceLandmarks68): number {
  const left = landmarks.getLeftEye()
  const right = landmarks.getRightEye()
  return (eyeAspectRatio(left) + eyeAspectRatio(right)) / 2
}

/**
 * Tracks a blink: eyes close below closedThreshold then open above openThreshold.
 */
export function createBlinkTracker(
  closedThreshold = 0.22,
  openThreshold = 0.27,
) {
  let closed = false
  let lastBlinkAt: number | null = null

  return {
    update(ear: number, now = performance.now()) {
      if (!closed && ear < closedThreshold) {
        closed = true
      } else if (closed && ear > openThreshold) {
        closed = false
        lastBlinkAt = now
      }
    },
    blinkedWithin(ms: number, now = performance.now()) {
      return lastBlinkAt !== null && now - lastBlinkAt <= ms
    },
    reset() {
      closed = false
      lastBlinkAt = null
    },
  }
}
