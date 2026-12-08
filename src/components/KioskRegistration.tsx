import * as faceapi from '@vladmandic/face-api'
import { useEffect, useRef, useState, type RefObject } from 'react'
import FaceScanRing, { type FaceScanState } from './FaceScanRing'
import PillButton from './ui/PillButton'
import StatusChip from './ui/StatusChip'
import { useI18n } from '../i18n/LanguageContext'
import { cancelRegistration, saveFaceSamples } from '../lib/kiosk'
import { createFacePresenceTracker } from '../lib/facePresence'

const POSES = [
  { id: 'straight', instruction: 'Look straight at the camera' },
  { id: 'left', instruction: 'Turn slightly left' },
  { id: 'right', instruction: 'Turn slightly right' },
  { id: 'up', instruction: 'Tilt your chin slightly up' },
  { id: 'smile', instruction: 'Smile' },
] as const

const SCORE_THRESHOLD = 0.8
const MIN_FACE_HEIGHT_RATIO = 0.25
const POSE_COOLDOWN_MS = 1200
const INACTIVITY_MS = 2 * 60 * 1000
const SUCCESS_MS = 3000
const SAVE_TIMEOUT_MS = 15_000

type Step =
  | 'consent'
  | 'capture'
  | 'saving'
  | 'success'
  | 'duplicate'
  | 'error'

type KioskRegistrationProps = {
  employeeId: string
  employeeName: string
  videoRef: RefObject<HTMLVideoElement | null>
  cameraReady: boolean
  onDone: () => void
  onAbort: () => void
  onSavingComplete?: () => void
}

type QualityHint = 'none' | 'no-face' | 'multiple' | 'closer'

function hintLabel(hint: QualityHint) {
  switch (hint) {
    case 'no-face':
      return 'No face'
    case 'multiple':
      return 'Only one person please'
    case 'closer':
      return 'Move closer'
    default:
      return null
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Save timed out after 15 seconds.'))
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

export default function KioskRegistration({
  employeeId,
  employeeName,
  videoRef,
  cameraReady,
  onDone,
  onAbort,
  onSavingComplete,
}: KioskRegistrationProps) {
  const { t } = useI18n()
  const [step, setStep] = useState<Step>('consent')
  const [poseIndex, setPoseIndex] = useState(0)
  const [samples, setSamples] = useState<number[][]>([])
  const [hint, setHint] = useState<QualityHint>('none')
  const [facePresent, setFacePresent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cooldownUntil, setCooldownUntil] = useState(0)

  const samplesRef = useRef<number[][]>([])
  const poseIndexRef = useRef(0)
  const capturingRef = useRef(false)
  const lastActivityRef = useRef(0)
  const finishedRef = useRef(false)
  const savingRef = useRef(false)
  const presenceTrackerRef = useRef(createFacePresenceTracker())

  function touchActivity() {
    lastActivityRef.current = Date.now()
  }

  useEffect(() => {
    lastActivityRef.current = Date.now()
  }, [])

  useEffect(() => {
    samplesRef.current = samples
  }, [samples])

  useEffect(() => {
    poseIndexRef.current = poseIndex
  }, [poseIndex])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (finishedRef.current) return
      if (step === 'success' || step === 'duplicate' || step === 'saving') return
      if (Date.now() - lastActivityRef.current >= INACTIVITY_MS) {
        finishedRef.current = true
        void cancelRegistration()
          .catch(() => {
            // Ignore cancel errors; local abort still proceeds.
          })
          .finally(() => {
            onAbort()
          })
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [step, onAbort])

  async function persistSamples(nextSamples: number[][]) {
    if (savingRef.current || finishedRef.current) return

    savingRef.current = true
    setError(null)
    setStep('saving')
    touchActivity()
    // Lock before Firestore returns to scan mode so kiosk recognition stays off.
    onSavingComplete?.()

    try {
      const result = await withTimeout(
        saveFaceSamples(employeeId, nextSamples),
        SAVE_TIMEOUT_MS,
      )
      finishedRef.current = true
      if (result.status === 'duplicate') {
        setStep('duplicate')
        window.setTimeout(() => {
          onAbort()
        }, SUCCESS_MS)
        return
      }
      setStep('success')
      window.setTimeout(() => {
        onDone()
      }, SUCCESS_MS)
    } catch (err) {
      console.error('Face registration save failed:', err)
      savingRef.current = false
      capturingRef.current = false
      setError(
        err instanceof Error ? err.message : 'Unable to save face samples.',
      )
      setStep('error')
    }
  }

  useEffect(() => {
    if (step !== 'capture' || !cameraReady) return

    const video = videoRef.current
    if (!video) return

    let active = true
    let rafId = 0
    const tracker = presenceTrackerRef.current
    tracker.reset()
    const options = new faceapi.TinyFaceDetectorOptions({
      inputSize: 320,
      scoreThreshold: 0.5,
    })

    const loop = async () => {
      if (!active) return

      if (
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        !capturingRef.current &&
        !savingRef.current &&
        Date.now() >= cooldownUntil
      ) {
        try {
          const faces = await faceapi.detectAllFaces(video, options)
          if (!active) return

          const nowTs = performance.now()

          if (faces.length === 0) {
            const presence = tracker.update(false, nowTs)
            if (!presence.present) {
              setFacePresent(false)
              setHint('no-face')
            }
            // During grace: keep prior facePresent / hint (paused).
          } else if (faces.length > 1) {
            tracker.update(false, nowTs)
            setFacePresent(false)
            setHint('multiple')
          } else {
            const face = faces[0]
            const tallEnough =
              face.box.height >= video.videoHeight * MIN_FACE_HEIGHT_RATIO
            const qualityOk = face.score >= SCORE_THRESHOLD && tallEnough

            tracker.update(true, nowTs)
            setFacePresent(true)

            if (!qualityOk) {
              setHint('closer')
            } else {
              setHint('none')
              capturingRef.current = true

              const result = await faceapi
                .detectSingleFace(video, options)
                .withFaceLandmarks()
                .withFaceDescriptor()

              if (!active) {
                capturingRef.current = false
                return
              }

              if (result) {
                touchActivity()
                const descriptor = Array.from(result.descriptor)
                const nextSamples = [...samplesRef.current, descriptor]
                samplesRef.current = nextSamples
                setSamples(nextSamples)

                const nextPose = poseIndexRef.current + 1
                if (nextPose >= POSES.length) {
                  void persistSamples(nextSamples)
                } else {
                  poseIndexRef.current = nextPose
                  setPoseIndex(nextPose)
                  setCooldownUntil(Date.now() + POSE_COOLDOWN_MS)
                  capturingRef.current = false
                  tracker.reset()
                }
              } else {
                capturingRef.current = false
                setHint('no-face')
              }
            }
          }
        } catch {
          if (active) {
            const presence = tracker.update(false)
            if (!presence.present) {
              setHint('no-face')
              setFacePresent(false)
            }
            capturingRef.current = false
          }
        }
      }

      if (active) {
        rafId = window.requestAnimationFrame(() => {
          void loop()
        })
      }
    }

    rafId = window.requestAnimationFrame(() => {
      void loop()
    })

    return () => {
      active = false
      window.cancelAnimationFrame(rafId)
      tracker.reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, cameraReady, videoRef, cooldownUntil, employeeId])

  const ringState: FaceScanState =
    step === 'success'
      ? 'success'
      : step === 'saving'
        ? 'detected'
        : facePresent
          ? 'detected'
          : 'searching'

  if (step === 'consent') {
    return (
      <div className="flex w-full flex-col items-center gap-[clamp(0.35rem,1.2dvh,0.85rem)] text-center">
        <StatusChip tone="ink" className="min-h-[56px] px-5 text-sm sm:text-base">
          Face registration
        </StatusChip>
        <h1 className="text-[clamp(1.15rem,2.5vw,1.65rem)] font-semibold tracking-tight">
          Registering {employeeName}
        </h1>
        <p className="max-w-md text-sm text-ink-muted">
          Face data is stored as numeric templates for attendance only.
        </p>
        <div className="sr-only" aria-hidden>
          <FaceScanRing
            state="starting"
            progress={0}
            videoRef={videoRef}
            showVideo
          />
        </div>
        <PillButton
          size="lg"
          className="px-8"
          onClick={() => {
            touchActivity()
            setStep('capture')
          }}
        >
          I agree
        </PillButton>
      </div>
    )
  }

  if (step === 'success') {
    return (
      <div className="flex w-full flex-col items-center gap-[clamp(0.35rem,1.2dvh,0.85rem)] text-center">
        <FaceScanRing
          state="success"
          progress={1}
          videoRef={videoRef}
          showVideo
        />
        <StatusChip
          tone="success"
          dot
          className="min-h-[56px] px-5 text-sm sm:text-base"
        >
          Face registered
        </StatusChip>
        <p className="text-sm text-ink-muted">
          Registration complete. Not clocked in.
        </p>
      </div>
    )
  }

  if (step === 'duplicate') {
    return (
      <div className="flex w-full flex-col items-center gap-[clamp(0.35rem,1.2dvh,0.85rem)] text-center">
        <FaceScanRing
          state="failure"
          progress={0}
          videoRef={videoRef}
          showVideo
        />
        <StatusChip
          tone="danger"
          dot
          className="min-h-[56px] px-5 text-sm sm:text-base"
        >
          Registration blocked
        </StatusChip>
        <p className="max-w-md text-[clamp(0.95rem,1.8vw,1.15rem)] text-ink">
          {t('registrationDuplicate')}
        </p>
      </div>
    )
  }

  if (step === 'error') {
    return (
      <div className="flex w-full flex-col items-center gap-[clamp(0.35rem,1.2dvh,0.85rem)] text-center">
        <FaceScanRing
          state="failure"
          progress={0}
          videoRef={videoRef}
          showVideo
        />
        <StatusChip
          tone="danger"
          dot
          className="min-h-[56px] px-5 text-sm sm:text-base"
        >
          Save failed
        </StatusChip>
        <p className="max-w-md rounded-[var(--radius-input)] bg-danger-tint px-4 py-3 text-sm text-danger">
          {error ?? 'Unable to save face samples.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <PillButton
            size="lg"
            onClick={() => {
              void persistSamples(samplesRef.current)
            }}
          >
            Try again
          </PillButton>
          <PillButton
            size="lg"
            variant="secondary"
            onClick={() => {
              finishedRef.current = true
              void cancelRegistration()
                .catch(() => {
                  // Local abort still proceeds.
                })
                .finally(() => {
                  onAbort()
                })
            }}
          >
            Cancel
          </PillButton>
        </div>
      </div>
    )
  }

  const pose = POSES[Math.min(poseIndex, POSES.length - 1)]
  const progressLabel = `${Math.min(poseIndex + 1, POSES.length)} of ${POSES.length}`

  return (
    <div className="flex w-full flex-col items-center gap-[clamp(0.35rem,1.2dvh,0.85rem)] text-center">
      <div className="shrink-0">
        <p className="text-sm font-medium text-ink-muted">
          Registering {employeeName}
        </p>
        <h1 className="mt-1 text-[clamp(1.1rem,2.4vw,1.5rem)] font-semibold">
          {pose.instruction}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">Pose {progressLabel}</p>
      </div>

      <FaceScanRing
        state={ringState}
        progress={
          step === 'saving'
            ? 1
            : poseIndex / POSES.length + (facePresent ? 0.1 : 0)
        }
        videoRef={videoRef}
        showVideo
      />

      <StatusChip
        tone={
          step === 'saving'
            ? 'ink'
            : hint !== 'none'
              ? 'warning'
              : facePresent
                ? 'success'
                : 'neutral'
        }
        dot
        className="min-h-[56px] px-5 text-sm sm:text-base"
      >
        {step === 'saving'
          ? 'Saving…'
          : hintLabel(hint) ??
            (facePresent ? 'Hold still…' : 'Position your face')}
      </StatusChip>
    </div>
  )
}
