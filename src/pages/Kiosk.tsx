import * as faceapi from '@vladmandic/face-api'
import { ScanFace } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import FaceScanRing, {
  type FaceScanState,
} from '../components/FaceScanRing'
import PillButton from '../components/ui/PillButton'
import StatusChip from '../components/ui/StatusChip'
import { BRAND } from '../config/brand'
import { useCamera } from '../hooks/useCamera'
import { LanguageProvider, useI18n } from '../i18n/LanguageContext'
import { loadModels } from '../lib/faceModels'

const DETECT_DURATION_MS = 1500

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

function KioskContent() {
  const { t } = useI18n()
  const [searchParams] = useSearchParams()
  const preview = searchParams.get('preview')

  const [now, setNow] = useState(() => new Date())
  const [started, setStarted] = useState(false)
  const [modelsReady, setModelsReady] = useState(false)
  const [modelError, setModelError] = useState<string | null>(null)
  const [faceDetected, setFaceDetected] = useState(false)
  const [progress, setProgress] = useState(0)

  const { videoRef, ready: cameraReady, errorCode } = useCamera(started)

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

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

  const sessionReady =
    started && cameraReady && modelsReady && !errorCode && !modelError

  useEffect(() => {
    if (!sessionReady) return

    const video = videoRef.current
    if (!video) return

    let active = true
    let rafId = 0
    const options = new faceapi.TinyFaceDetectorOptions({
      inputSize: 320,
      scoreThreshold: 0.5,
    })

    const detect = async () => {
      if (!active) return

      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        const detection = await faceapi.detectSingleFace(video, options)
        if (!active) return
        setFaceDetected(Boolean(detection))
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
      setFaceDetected(false)
      setProgress(0)
    }
  }, [sessionReady, videoRef])

  const previewState = useMemo(() => {
    if (preview === 'success-in') {
      return { state: 'success' as const, variant: 'in' as const, progress: 1 }
    }
    if (preview === 'success-out') {
      return { state: 'success' as const, variant: 'out' as const, progress: 1 }
    }
    if (preview === 'failure') {
      return { state: 'failure' as const, variant: 'in' as const, progress: 0 }
    }
    return null
  }, [preview])

  useEffect(() => {
    if (!sessionReady || !faceDetected) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    if (reducedMotion) {
      const id = window.requestAnimationFrame(() => setProgress(1))
      return () => window.cancelAnimationFrame(id)
    }

    const startedAt = performance.now()
    let rafId = 0

    const tick = (time: number) => {
      const next = Math.min(1, (time - startedAt) / DETECT_DURATION_MS)
      setProgress(next)
      if (next < 1) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [sessionReady, faceDetected])

  const displayProgress = previewState
    ? previewState.progress
    : sessionReady && faceDetected
      ? progress
      : 0

  const ringState: FaceScanState = previewState
    ? previewState.state
    : !started
      ? 'idle'
      : errorCode || modelError
        ? 'failure'
        : !cameraReady || !modelsReady
          ? 'starting'
          : faceDetected
            ? 'detected'
            : 'searching'

  const statusLabel = (() => {
    if (previewState?.state === 'success') {
      return previewState.variant === 'out' ? 'Clocked out' : 'Clocked in'
    }
    if (previewState?.state === 'failure') return 'Not recognized'
    if (!started) return t('readyToScan')
    if (errorCode === 'permission-denied') return t('cameraPermissionDenied')
    if (errorCode === 'not-found') return t('cameraNotFound')
    if (errorCode === 'generic') return t('cameraGenericError')
    if (modelError) return modelError
    if (!cameraReady) return t('startingCamera')
    if (!modelsReady) return t('loadingModels')
    if (faceDetected) return t('faceDetected')
    return t('noFace')
  })()

  const statusTone =
    previewState?.state === 'success'
      ? previewState.variant === 'out'
        ? 'warning'
        : 'success'
      : previewState?.state === 'failure' || errorCode || modelError
        ? 'danger'
        : 'neutral'

  return (
    <div className="bg-canvas flex h-full min-h-0 flex-col overflow-hidden px-[clamp(1rem,3vw,2.5rem)] py-[clamp(0.75rem,2vh,1.5rem)] text-ink">
      <header className="flex shrink-0 items-start justify-between gap-4">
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
          variant={previewState?.variant ?? 'in'}
          videoRef={videoRef}
          showVideo={started || Boolean(previewState)}
        />

        <StatusChip tone={statusTone} dot className="min-h-10 px-4 text-sm">
          {statusLabel}
        </StatusChip>

        {!started && !previewState ? (
          <PillButton
            size="lg"
            className="min-h-14 px-8 text-base"
            onClick={() => setStarted(true)}
          >
            <ScanFace className="h-5 w-5" />
            {t('startFaceScan')}
          </PillButton>
        ) : null}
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
