import * as faceapi from '@vladmandic/face-api'
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { FaceScanState } from '../components/FaceScanRing'
import {
  AMBIGUITY_MARGIN,
  CONSECUTIVE_MATCHES_REQUIRED,
  MATCH_INTERVAL_MS,
  MATCH_THRESHOLD,
  MIN_FACE_HEIGHT_RATIO,
  REQUIRE_BLINK,
} from '../config/kiosk'
import type { KioskMessageKey } from '../config/messages'
import { recordClock } from '../lib/attendance'
import { averageEyeAspectRatio, createBlinkTracker } from '../lib/blink'
import { getClockMessage } from '../lib/clockMessages'
import { findBestAndDifferentRunnerUp } from '../lib/faceMatch'
import { createFacePresenceTracker } from '../lib/facePresence'
import {
  loadRecognitionCatalog,
  type RecognitionCatalog,
} from '../lib/recognition'

export type ScanResultView =
  | {
      kind: 'success'
      variant: 'in' | 'out'
      name: string
      time: string
      messageKey: KioskMessageKey
    }
  | { kind: 'cooldown'; name: string }
  | { kind: 'inactive'; name: string }
  | { kind: 'unknown' }
  | { kind: 'ambiguous' }
  | { kind: 'error' }

type Hint =
  | 'none'
  | 'no-faces'
  | 'move-closer'
  | 'blink'
  | 'recognizing'
  | 'face'
  | 'no-face'

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Clock record timed out after 10 seconds.'))
    }, ms)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        window.clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export function useKioskRecognition({
  enabled,
  videoRef,
  onFinished,
}: {
  enabled: boolean
  videoRef: RefObject<HTMLVideoElement | null>
  onFinished: () => void
}) {
  const [facePresent, setFacePresent] = useState(false)
  const [faceInGrace, setFaceInGrace] = useState(false)
  const [progress, setProgress] = useState(0)
  const [hint, setHint] = useState<Hint>('none')
  const [result, setResult] = useState<ScanResultView | null>(null)
  const [busy, setBusy] = useState(false)

  const presenceTrackerRef = useRef(createFacePresenceTracker())
  const blinkTrackerRef = useRef(createBlinkTracker())
  const catalogRef = useRef<RecognitionCatalog | null>(null)
  const consecutiveRef = useRef<{ label: string; count: number }>({
    label: '',
    count: 0,
  })
  const unknownHadAmbiguityRef = useRef(false)
  const lastMatchAtRef = useRef(0)
  const handlingRef = useRef(false)
  const lastFaceSeenAtRef = useRef<number | null>(null)
  const onFinishedRef = useRef(onFinished)

  useEffect(() => {
    onFinishedRef.current = onFinished
  }, [onFinished])

  useEffect(() => {
    if (!enabled) {
      consecutiveRef.current = { label: '', count: 0 }
      handlingRef.current = false
      catalogRef.current = null
      presenceTrackerRef.current.reset()
      blinkTrackerRef.current.reset()
      lastFaceSeenAtRef.current = null
      return
    }

    let cancelled = false
    lastFaceSeenAtRef.current = performance.now()
    consecutiveRef.current = { label: '', count: 0 }
    handlingRef.current = false

    async function bootstrap() {
      try {
        const catalog = await loadRecognitionCatalog()
        if (cancelled) return
        catalogRef.current = catalog
        // Initialize UI after async work (avoids sync setState-in-effect lint).
        setFacePresent(false)
        setFaceInGrace(false)
        setProgress(0)
        setResult(null)
        setBusy(false)
        setHint(catalog.registeredCount === 0 ? 'no-faces' : 'no-face')
      } catch (error) {
        console.error('Failed to load recognition catalog:', error)
      }
    }

    void bootstrap()

    return () => {
      cancelled = true
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    // Pause matching while any result overlay is showing (including unknown).
    if (result) return

    const video = videoRef.current
    if (!video) return

    let active = true
    let rafId = 0
    const tracker = presenceTrackerRef.current
    const blinkTracker = blinkTrackerRef.current
    tracker.reset()
    blinkTracker.reset()
    consecutiveRef.current = { label: '', count: 0 }
    lastMatchAtRef.current = 0

    const options = new faceapi.TinyFaceDetectorOptions({
      inputSize: 320,
      scoreThreshold: 0.5,
    })

    const detect = async () => {
      if (!active || handlingRef.current) return
      const nowTs = performance.now()

      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        try {
          const detection = await faceapi
            .detectSingleFace(video, options)
            .withFaceLandmarks()
            .withFaceDescriptor()

          if (!active || handlingRef.current) return

          const hasFace = Boolean(detection)
          const presence = tracker.update(hasFace, nowTs)
          setFacePresent(presence.present)
          setFaceInGrace(presence.inGrace)

          if (presence.present && !presence.inGrace) {
            lastFaceSeenAtRef.current = nowTs
          }

          if (presence.lost) {
            consecutiveRef.current = { label: '', count: 0 }
            setProgress(0)
            if (catalogRef.current?.registeredCount === 0) {
              setHint('no-faces')
            } else {
              setHint('no-face')
            }
          } else if (presence.inGrace) {
            // Pause match streak visually; keep progress.
          } else if (detection) {
            const tallEnough =
              detection.detection.box.height >=
              video.videoHeight * MIN_FACE_HEIGHT_RATIO

            if (!tallEnough) {
              setHint('move-closer')
            } else {
              const catalog = catalogRef.current
              if (!catalog || catalog.registeredCount === 0) {
                setHint('no-faces')
              } else if (
                nowTs - lastMatchAtRef.current >= MATCH_INTERVAL_MS &&
                catalog.matcher
              ) {
                lastMatchAtRef.current = nowTs

                if (REQUIRE_BLINK) {
                  const ear = averageEyeAspectRatio(detection.landmarks)
                  blinkTracker.update(ear, nowTs)
                }

                const { best, runnerUp } = findBestAndDifferentRunnerUp(
                  catalog.labeledDescriptors,
                  detection.descriptor,
                )
                const label =
                  best && best.distance <= MATCH_THRESHOLD
                    ? best.label
                    : 'unknown'

                const ambiguous =
                  label !== 'unknown' &&
                  best !== null &&
                  runnerUp !== null &&
                  runnerUp.distance <= MATCH_THRESHOLD &&
                  runnerUp.distance - best.distance < AMBIGUITY_MARGIN

                if (ambiguous && best && runnerUp) {
                  console.warn(
                    'Ambiguous face match between employees:',
                    best.label,
                    runnerUp.label,
                  )
                  // Count toward the unknown streak; on threshold show verify failure.
                  if (consecutiveRef.current.label === 'unknown') {
                    consecutiveRef.current.count += 1
                  } else {
                    consecutiveRef.current = { label: 'unknown', count: 1 }
                    unknownHadAmbiguityRef.current = false
                  }
                  unknownHadAmbiguityRef.current = true
                  setProgress(
                    consecutiveRef.current.count /
                      CONSECUTIVE_MATCHES_REQUIRED,
                  )
                  setHint('recognizing')

                  if (
                    consecutiveRef.current.count >=
                    CONSECUTIVE_MATCHES_REQUIRED
                  ) {
                    consecutiveRef.current = { label: '', count: 0 }
                    setProgress(0)
                    setResult({ kind: 'ambiguous' })
                    unknownHadAmbiguityRef.current = false
                  }
                } else if (label === 'unknown') {
                  if (consecutiveRef.current.label === 'unknown') {
                    consecutiveRef.current.count += 1
                  } else {
                    consecutiveRef.current = { label: 'unknown', count: 1 }
                    unknownHadAmbiguityRef.current = false
                  }
                  setProgress(
                    consecutiveRef.current.count / CONSECUTIVE_MATCHES_REQUIRED,
                  )
                  setHint('recognizing')

                  if (
                    consecutiveRef.current.count >= CONSECUTIVE_MATCHES_REQUIRED
                  ) {
                    const ambiguousStreak = unknownHadAmbiguityRef.current
                    consecutiveRef.current = { label: '', count: 0 }
                    unknownHadAmbiguityRef.current = false
                    setProgress(0)
                    setResult({
                      kind: ambiguousStreak ? 'ambiguous' : 'unknown',
                    })
                  }
                } else {
                  if (REQUIRE_BLINK && !blinkTracker.blinkedWithin(6000, nowTs)) {
                    setHint('blink')
                    consecutiveRef.current = { label: '', count: 0 }
                    setProgress(0)
                  } else if (consecutiveRef.current.label === label) {
                    consecutiveRef.current.count += 1
                    setProgress(
                      consecutiveRef.current.count /
                        CONSECUTIVE_MATCHES_REQUIRED,
                    )
                    setHint('recognizing')

                    if (
                      consecutiveRef.current.count >=
                      CONSECUTIVE_MATCHES_REQUIRED
                    ) {
                      handlingRef.current = true
                      const employee = catalog.employeesById.get(label)
                      consecutiveRef.current = { label: '', count: 0 }
                      setProgress(1)

                      if (!employee) {
                        setResult({ kind: 'unknown' })
                        handlingRef.current = false
                      } else if (employee.status === 'inactive') {
                        setResult({
                          kind: 'inactive',
                          name: employee.name,
                        })
                      } else {
                        setBusy(true)
                        try {
                          const clock = await withTimeout(
                            recordClock({
                              id: employee.id,
                              name: employee.name,
                            }),
                            10_000,
                          )
                          if (!active) return
                          if (clock.status === 'cooldown') {
                            setResult({
                              kind: 'cooldown',
                              name: employee.name,
                            })
                          } else {
                            const message = getClockMessage(
                              {
                                id: clock.id,
                                type: clock.type,
                                at: new Date(),
                              },
                              {
                                name: employee.name,
                                shiftStart: employee.shiftStart,
                                shiftEnd: employee.shiftEnd,
                                workDays: employee.workDays,
                              },
                            )
                            setResult({
                              kind: 'success',
                              variant: clock.type === 'IN' ? 'in' : 'out',
                              name: employee.name,
                              time: clock.time,
                              messageKey: message.kioskKey,
                            })
                          }
                        } catch (error) {
                          console.error('Could not record attendance:', error)
                          if (active) {
                            setResult({ kind: 'error' })
                          }
                        } finally {
                          setBusy(false)
                        }
                      }
                    }
                  } else {
                    consecutiveRef.current = { label, count: 1 }
                    setProgress(1 / CONSECUTIVE_MATCHES_REQUIRED)
                    setHint('recognizing')
                  }
                }
              } else if (catalogRef.current?.registeredCount === 0) {
                setHint('no-faces')
              } else {
                setHint('face')
              }
            }
          } else if (!presence.present) {
            setHint(
              catalogRef.current?.registeredCount === 0 ? 'no-faces' : 'no-face',
            )
          }
        } catch {
          if (active) {
            setHint('no-face')
          }
        }
      }

      if (active) {
        rafId = window.requestAnimationFrame(() => {
          void detect()
        })
      }
    }

    rafId = window.requestAnimationFrame(() => {
      void detect()
    })

    return () => {
      active = false
      window.cancelAnimationFrame(rafId)
      tracker.reset()
      blinkTracker.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, videoRef, result?.kind])

  // Auto-clear unknown/ambiguous after 2.5s and keep searching.
  useEffect(() => {
    if (result?.kind !== 'unknown' && result?.kind !== 'ambiguous') return
    const id = window.setTimeout(() => {
      setResult(null)
      handlingRef.current = false
      consecutiveRef.current = { label: '', count: 0 }
      setProgress(0)
    }, 2500)
    return () => window.clearTimeout(id)
  }, [result])

  // Finish session for terminal results after 3s.
  useEffect(() => {
    if (!result) return
    if (result.kind === 'unknown' || result.kind === 'ambiguous') return

    const id = window.setTimeout(() => {
      setResult(null)
      handlingRef.current = false
      onFinishedRef.current()
    }, 3000)

    return () => window.clearTimeout(id)
  }, [result])

  const ringState: FaceScanState = result
    ? result.kind === 'success'
      ? 'success'
      : result.kind === 'unknown' ||
          result.kind === 'ambiguous' ||
          result.kind === 'inactive' ||
          result.kind === 'error'
        ? 'failure'
        : 'searching'
    : !facePresent
      ? 'searching'
      : faceInGrace
        ? 'searching'
        : 'detected'

  return {
    facePresent: enabled ? facePresent : false,
    faceInGrace: enabled ? faceInGrace : false,
    progress: !enabled
      ? 0
      : result?.kind === 'success'
        ? 1
        : progress,
    hint: enabled ? hint : ('none' as Hint),
    result: enabled ? result : null,
    busy: enabled ? busy : false,
    ringState: enabled ? ringState : ('searching' as FaceScanState),
    ringVariant:
      result?.kind === 'success'
        ? result.variant
        : ('in' as 'in' | 'out'),
  }
}
