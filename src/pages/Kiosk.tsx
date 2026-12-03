import { FirebaseError } from 'firebase/app'
import { ScanFace } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import FaceScanRing, {
  type FaceScanState,
} from '../components/FaceScanRing'
import KioskRegistration from '../components/KioskRegistration'
import Card from '../components/ui/Card'
import PillButton from '../components/ui/PillButton'
import StatusChip from '../components/ui/StatusChip'
import { BRAND } from '../config/brand'
import {
  AUTO_CLOSE_COUNTDOWN_SECONDS,
  NO_FACE_AUTO_CLOSE_MS,
  SESSION_HARD_CAP_MS,
} from '../config/kiosk'
import { useAuth } from '../context/AuthContext'
import { useCamera } from '../hooks/useCamera'
import { useKioskRecognition } from '../hooks/useKioskRecognition'
import { LanguageProvider, useI18n } from '../i18n/LanguageContext'
import { loadModels } from '../lib/faceModels'
import {
  cancelRegistration,
  subscribeToControl,
  type KioskControl,
} from '../lib/kiosk'

function formatTime(date: Date) {
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatDate(date: Date) {
  return date.toLocaleDateString([], {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function BrandMark() {
  return (
    <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary-gradient text-white">
      <span className="h-[18px] w-[18px] rounded-full border-[2.5px] border-white" />
    </span>
  )
}

function LanguageToggle() {
  const { language, setLanguage, t } = useI18n()

  return (
    <div className="inline-flex rounded-full bg-soft p-1">
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={[
          'min-h-10 rounded-full px-4 text-sm font-medium transition',
          language === 'en'
            ? 'bg-primary-gradient text-white'
            : 'text-ink-muted',
        ].join(' ')}
      >
        {t('languageEnglish')}
      </button>
      <button
        type="button"
        onClick={() => setLanguage('am')}
        className={[
          'min-h-10 rounded-full px-4 text-sm font-medium transition',
          language === 'am'
            ? 'bg-primary-gradient text-white'
            : 'text-ink-muted',
        ].join(' ')}
      >
        {t('languageAmharic')}
      </button>
    </div>
  )
}

function DeviceSetup() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      if (
        err instanceof FirebaseError &&
        (err.code === 'auth/invalid-credential' ||
          err.code === 'auth/wrong-password' ||
          err.code === 'auth/user-not-found' ||
          err.code === 'auth/invalid-email')
      ) {
        setError('Invalid email or password.')
      } else {
        setError('Unable to sign in this device. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-canvas flex h-full items-center justify-center px-4">
      <Card className="w-full max-w-md" padding="lg">
        <div className="mb-6 flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="text-lg font-semibold text-ink">{BRAND.name}</p>
            <p className="text-sm text-ink-muted">Device setup</p>
          </div>
        </div>
        <h1 className="text-2xl font-semibold text-ink">Sign in this kiosk</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Use an admin account so this device can sync registration requests.
        </p>
        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="kiosk-email"
              className="mb-1.5 block text-xs font-medium text-ink-muted"
            >
              Email
            </label>
            <input
              id="kiosk-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-[var(--radius-input)] border border-line bg-soft px-4 py-3 text-sm text-ink outline-none focus:border-ink"
            />
          </div>
          <div>
            <label
              htmlFor="kiosk-password"
              className="mb-1.5 block text-xs font-medium text-ink-muted"
            >
              Password
            </label>
            <input
              id="kiosk-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-[var(--radius-input)] border border-line bg-soft px-4 py-3 text-sm text-ink outline-none focus:border-ink"
            />
          </div>
          {error ? (
            <p className="rounded-[var(--radius-input)] bg-danger-tint px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}
          <PillButton
            type="submit"
            size="lg"
            className="w-full"
            disabled={submitting}
          >
            {submitting ? 'Signing in…' : 'Sign in device'}
          </PillButton>
        </form>
      </Card>
    </div>
  )
}

function KioskContent() {
  const { t } = useI18n()
  const { user, loading: authLoading, signOut } = useAuth()
  const [searchParams] = useSearchParams()
  const preview = searchParams.get('preview')

  const [now, setNow] = useState(() => new Date())
  const [started, setStarted] = useState(false)
  const [modelsReady, setModelsReady] = useState(false)
  const [modelError, setModelError] = useState<string | null>(null)
  const [registrationKey, setRegistrationKey] = useState(0)
  const [heldRegistration, setHeldRegistration] = useState<{
    employeeId: string
    employeeName: string
  } | null>(null)
  const [closedMessage, setClosedMessage] = useState<string | null>(null)
  const [closingInSeconds, setClosingInSeconds] = useState<number | null>(null)

  const registrationLockedRef = useRef(false)
  const sessionStartedAtRef = useRef<number | null>(null)
  const lastFaceSeenAtRef = useRef<number | null>(null)

  const { videoRef, ready: cameraReady, errorCode } = useCamera(started)

  const showRegistrationPrompt =
    Boolean(heldRegistration) && !started && !preview

  const showRegistrationFlow =
    started && Boolean(heldRegistration) && !preview

  const scanSessionActive =
    started &&
    !showRegistrationFlow &&
    !preview &&
    cameraReady &&
    modelsReady &&
    !errorCode &&
    !modelError

  function stopCameraSession(options?: { message?: string | null }) {
    setStarted(false)
    setModelsReady(false)
    setModelError(null)
    setClosingInSeconds(null)
    sessionStartedAtRef.current = null
    lastFaceSeenAtRef.current = null
    setClosedMessage(options?.message ?? null)
  }

  function startCameraSession() {
    setClosedMessage(null)
    setClosingInSeconds(null)
    sessionStartedAtRef.current = performance.now()
    lastFaceSeenAtRef.current = performance.now()
    setStarted(true)
  }

  const recognition = useKioskRecognition({
    enabled: scanSessionActive,
    videoRef,
    onFinished: () => {
      stopCameraSession()
    },
  })

  const timersActive =
    scanSessionActive &&
    (!recognition.result || recognition.result.kind === 'unknown')

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!user) return
    const unsubscribe = subscribeToControl(
      (next: KioskControl) => {
        if (
          next.mode === 'register' &&
          next.employeeId &&
          next.employeeName
        ) {
          registrationLockedRef.current = false
          setHeldRegistration({
            employeeId: next.employeeId,
            employeeName: next.employeeName,
          })
          return
        }

        if (!registrationLockedRef.current) {
          setHeldRegistration(null)
        }
      },
      () => {
        if (!registrationLockedRef.current) {
          setHeldRegistration(null)
        }
      },
    )
    return unsubscribe
  }, [user])

  useEffect(() => {
    if (!started || !cameraReady || errorCode) return

    let cancelled = false

    async function load() {
      try {
        await loadModels()
        if (!cancelled) setModelsReady(true)
      } catch (err) {
        if (!cancelled) {
          setModelError(
            err instanceof Error
              ? `${t('modelLoadFailed')} ${err.message}`
              : t('modelLoadFailed'),
          )
        }
      }
    }

    void load()

    return () => {
      cancelled = true
      setModelsReady(false)
      setModelError(null)
    }
  }, [started, cameraReady, errorCode, t])

  // Keep auto-close "last face seen" aligned with recognition presence.
  useEffect(() => {
    if (recognition.facePresent && !recognition.faceInGrace) {
      lastFaceSeenAtRef.current = performance.now()
    }
  }, [recognition.facePresent, recognition.faceInGrace])

  // Auto-close timers (scan mode only; paused during terminal result overlays).
  useEffect(() => {
    if (!timersActive) return

    if (sessionStartedAtRef.current === null) {
      sessionStartedAtRef.current = performance.now()
    }
    if (lastFaceSeenAtRef.current === null) {
      lastFaceSeenAtRef.current = performance.now()
    }

    const id = window.setInterval(() => {
      const nowTs = performance.now()
      const startedAt = sessionStartedAtRef.current ?? nowTs
      const lastFace = lastFaceSeenAtRef.current ?? startedAt

      if (nowTs - startedAt >= SESSION_HARD_CAP_MS) {
        stopCameraSession({ message: t('cameraClosedTapAgain') })
        return
      }

      const noFaceElapsed = nowTs - lastFace
      const remaining = NO_FACE_AUTO_CLOSE_MS - noFaceElapsed

      if (remaining <= 0) {
        stopCameraSession({ message: t('cameraClosedTapAgain') })
        return
      }

      if (remaining <= AUTO_CLOSE_COUNTDOWN_SECONDS * 1000) {
        setClosingInSeconds(Math.max(1, Math.ceil(remaining / 1000)))
      } else {
        setClosingInSeconds(null)
      }
    }, 250)

    return () => {
      window.clearInterval(id)
    }
  }, [timersActive, t])

  const previewState = useMemo(() => {
    if (preview === 'success-in' || preview === 'result-in') {
      return {
        state: 'success' as const,
        variant: 'in' as const,
        progress: 1,
        title: t('welcomeName').replace('{name}', 'Alex'),
        detail: t('clockedInAt').replace('{time}', '08:02'),
        status: t('clockedInAt').replace('{time}', '08:02'),
      }
    }
    if (preview === 'success-out' || preview === 'result-out') {
      return {
        state: 'success' as const,
        variant: 'out' as const,
        progress: 1,
        title: t('goodbyeName').replace('{name}', 'Alex'),
        detail: t('clockedOutAt').replace('{time}', '17:05'),
        status: t('clockedOutAt').replace('{time}', '17:05'),
      }
    }
    if (preview === 'failure') {
      return {
        state: 'failure' as const,
        variant: 'in' as const,
        progress: 0,
        title: null as string | null,
        detail: null as string | null,
        status: t('notRecognized'),
      }
    }
    return null
  }, [preview, t])

  if (authLoading) {
    return (
      <div className="bg-canvas flex h-full items-center justify-center text-ink-muted">
        Loading…
      </div>
    )
  }

  if (!user) {
    return <DeviceSetup />
  }

  const result = recognition.result

  const resultTitle = (() => {
    if (previewState?.title) return previewState.title
    if (!result) return null
    if (result.kind === 'success') {
      return result.variant === 'out'
        ? t('goodbyeName').replace('{name}', result.name)
        : t('welcomeName').replace('{name}', result.name)
    }
    if (result.kind === 'cooldown') {
      return t('alreadyClocked').replace('{name}', result.name)
    }
    if (result.kind === 'inactive') return t('accountInactive')
    if (result.kind === 'unknown') return t('notRecognized')
    if (result.kind === 'error') return t('couldNotRecord')
    return null
  })()

  const resultDetail = (() => {
    if (previewState?.detail) return previewState.detail
    if (result?.kind === 'success') {
      return result.variant === 'out'
        ? t('clockedOutAt').replace('{time}', result.time)
        : t('clockedInAt').replace('{time}', result.time)
    }
    return null
  })()

  const displayProgress = previewState
    ? previewState.progress
    : scanSessionActive
      ? recognition.progress
      : 0

  const ringState: FaceScanState = previewState
    ? previewState.state
    : !started
      ? 'idle'
      : errorCode || modelError
        ? 'failure'
        : !cameraReady || !modelsReady
          ? 'starting'
          : recognition.ringState

  const ringVariant =
    previewState?.variant ?? recognition.ringVariant

  const statusLabel = (() => {
    if (previewState) return previewState.status
    if (result?.kind === 'success') {
      return result.variant === 'out'
        ? t('clockedOutAt').replace('{time}', result.time)
        : t('clockedInAt').replace('{time}', result.time)
    }
    if (result?.kind === 'cooldown') {
      return t('alreadyClocked').replace('{name}', result.name)
    }
    if (result?.kind === 'inactive') return t('accountInactive')
    if (result?.kind === 'unknown') return t('notRecognized')
    if (result?.kind === 'error') return t('couldNotRecord')
    if (closedMessage && !started) return closedMessage
    if (showRegistrationPrompt && heldRegistration) {
      return t('registrationRequested').replace(
        '{name}',
        heldRegistration.employeeName,
      )
    }
    if (!started) return t('readyToScan')
    if (errorCode === 'permission-denied') return t('cameraPermissionDenied')
    if (errorCode === 'not-found') return t('cameraNotFound')
    if (errorCode === 'generic') return t('cameraGenericError')
    if (modelError) return modelError
    if (!cameraReady) return t('startingCamera')
    if (!modelsReady) return t('loadingModels')
    if (recognition.busy) return t('recognizing')
    if (closingInSeconds !== null && timersActive) {
      return t('closingIn').replace('{seconds}', String(closingInSeconds))
    }
    switch (recognition.hint) {
      case 'no-faces':
        return t('noFacesRegistered')
      case 'move-closer':
        return t('moveCloser')
      case 'blink':
        return t('pleaseBlink')
      case 'recognizing':
        return t('recognizing')
      case 'face':
        return t('faceDetected')
      case 'no-face':
        return t('noFace')
      default:
        return recognition.facePresent && !recognition.faceInGrace
          ? t('faceDetected')
          : t('noFace')
    }
  })()

  const statusTone =
    previewState?.state === 'success'
      ? previewState.variant === 'out'
        ? 'warning'
        : 'success'
      : previewState?.state === 'failure'
        ? 'danger'
        : result?.kind === 'success'
          ? result.variant === 'out'
            ? 'warning'
            : 'success'
          : result?.kind === 'unknown' ||
              result?.kind === 'inactive' ||
              result?.kind === 'error' ||
              errorCode ||
              modelError
            ? 'danger'
            : result?.kind === 'cooldown'
              ? 'neutral'
              : closingInSeconds !== null
                ? 'warning'
                : closedMessage && !started
                  ? 'neutral'
                  : showRegistrationPrompt
                    ? 'ink'
                    : 'neutral'

  const showingResultOverlay = Boolean(previewState || result)

  return (
    <div className="bg-canvas relative flex h-full min-h-0 flex-col overflow-hidden px-[clamp(1rem,3vw,2.5rem)] py-[clamp(0.75rem,2vh,1.5rem)] text-ink">
      <button
        type="button"
        onClick={() => {
          stopCameraSession()
          void signOut()
        }}
        className="absolute top-4 right-4 z-20 text-xs text-ink-muted underline-offset-2 hover:text-ink hover:underline"
      >
        Sign out device
      </button>

      <header className="flex shrink-0 items-start justify-between gap-4 pr-24">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="text-[clamp(1.25rem,2.4vw,1.75rem)] font-semibold leading-none">
              {BRAND.name}
            </p>
            <p className="mt-1 text-[clamp(0.75rem,1.4vw,0.95rem)] text-ink-muted">
              {t('brandSubtitle')}
            </p>
          </div>
        </div>
        <div className="text-right">
          <time
            dateTime={now.toISOString()}
            className="block text-[clamp(1.75rem,4vw,3rem)] font-semibold leading-none tracking-tight"
          >
            {formatTime(now)}
          </time>
          <p className="mt-2 text-[clamp(0.75rem,1.5vw,1rem)] text-ink-muted">
            {formatDate(now)}
          </p>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[clamp(0.75rem,2vh,1.5rem)]">
        {showRegistrationFlow && heldRegistration ? (
          <KioskRegistration
            key={`${heldRegistration.employeeId}-${registrationKey}`}
            employeeId={heldRegistration.employeeId}
            employeeName={heldRegistration.employeeName}
            videoRef={videoRef}
            cameraReady={cameraReady && modelsReady}
            onDone={() => {
              registrationLockedRef.current = false
              setHeldRegistration(null)
              setRegistrationKey((value) => value + 1)
              stopCameraSession()
            }}
            onAbort={() => {
              registrationLockedRef.current = false
              setHeldRegistration(null)
              setRegistrationKey((value) => value + 1)
              stopCameraSession()
            }}
            onSavingComplete={() => {
              registrationLockedRef.current = true
            }}
          />
        ) : showRegistrationPrompt && heldRegistration ? (
          <div className="flex w-full max-w-xl flex-col items-center gap-6 text-center">
            <FaceScanRing
              state="idle"
              progress={0}
              videoRef={videoRef}
              showVideo={false}
            />
            <h1 className="text-[clamp(1.5rem,3.5vw,2.25rem)] font-semibold tracking-tight">
              {t('registrationRequested').replace(
                '{name}',
                heldRegistration.employeeName,
              )}
            </h1>
            <p className="text-sm text-ink-muted">
              {t('registrationBeginHint')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <PillButton
                size="lg"
                className="min-h-14 px-8"
                onClick={() => {
                  startCameraSession()
                }}
              >
                {t('begin')}
              </PillButton>
              <PillButton
                size="lg"
                variant="secondary"
                className="min-h-14 px-8"
                onClick={() => {
                  void cancelRegistration()
                    .catch(() => {
                      // Local clear still proceeds.
                    })
                    .finally(() => {
                      setHeldRegistration(null)
                    })
                }}
              >
                {t('cancel')}
              </PillButton>
            </div>
          </div>
        ) : (
          <>
            <div className="max-w-3xl text-center">
              <h1 className="text-[clamp(1.75rem,4.5vw,3.25rem)] font-semibold tracking-tight">
                {t('title')}
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-[clamp(0.9rem,1.8vw,1.125rem)] text-ink-muted">
                {t('subtitle')}
              </p>
            </div>

            <FaceScanRing
              state={ringState}
              progress={displayProgress}
              variant={ringVariant}
              videoRef={videoRef}
              showVideo={started || Boolean(previewState)}
            />

            {resultTitle ? (
              <div className="max-w-2xl text-center">
                <p className="text-[clamp(1.5rem,3.5vw,2.5rem)] font-semibold tracking-tight text-ink">
                  {resultTitle}
                </p>
                {resultDetail ? (
                  <p className="mt-2 text-[clamp(0.95rem,2vw,1.25rem)] text-ink-muted">
                    {resultDetail}
                  </p>
                ) : null}
              </div>
            ) : null}

            <StatusChip tone={statusTone} dot className="min-h-10 px-4 text-sm">
              {statusLabel}
            </StatusChip>

            {!started && !showingResultOverlay ? (
              <PillButton
                size="lg"
                className="min-h-14 px-8 text-base"
                onClick={() => {
                  startCameraSession()
                }}
              >
                <ScanFace className="h-5 w-5" />
                {t('startFaceScan')}
              </PillButton>
            ) : null}

            {started && !showingResultOverlay ? (
              <PillButton
                size="lg"
                variant="secondary"
                className="min-h-14 px-8"
                onClick={() => {
                  stopCameraSession()
                }}
              >
                {t('cancel')}
              </PillButton>
            ) : null}
          </>
        )}
      </main>

      <footer className="flex shrink-0 flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-muted">
          {t('terminalPrefix')} · {BRAND.terminalLabel.replace(/^Kiosk · /, '')}
        </p>
        <p className="text-center text-sm text-ink-muted sm:absolute sm:left-1/2 sm:-translate-x-1/2">
          {t('hint')}
        </p>
        <div className="sm:ml-auto">
          <LanguageToggle />
        </div>
      </footer>
    </div>
  )
}

export default function Kiosk() {
  return (
    <LanguageProvider>
      <KioskContent />
    </LanguageProvider>
  )
}
