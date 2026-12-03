import type { RefObject } from 'react'

export type FaceScanState =
  | 'idle'
  | 'starting'
  | 'searching'
  | 'detected'
  | 'success'
  | 'failure'

type FaceScanRingProps = {
  state: FaceScanState
  progress: number
  variant?: 'in' | 'out'
  videoRef: RefObject<HTMLVideoElement | null>
  showVideo?: boolean
}

const TICK_COUNT = 72
const SIZE = 100
const CENTER = SIZE / 2
const INNER_R = 38
const OUTER_R = 44

function FaceFrameIcon() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-[42%] w-[42%] text-ink-muted"
      aria-hidden
    >
      <path
        d="M28 42 V28 H42"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M92 42 V28 H78"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M28 78 V92 H42"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M92 78 V92 H78"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="48" cy="54" r="3.5" fill="currentColor" />
      <circle cx="72" cy="54" r="3.5" fill="currentColor" />
      <path
        d="M60 58 V68"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M48 78 Q60 88 72 78"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function usePrefersReducedMotion() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function FaceScanRing({
  state,
  progress,
  variant = 'in',
  videoRef,
  showVideo = false,
}: FaceScanRingProps) {
  const reducedMotion = usePrefersReducedMotion()
  const filledCount = Math.round(Math.min(1, Math.max(0, progress)) * TICK_COUNT)
  const successColor =
    variant === 'out' ? 'var(--color-warning)' : 'var(--color-success)'

  const ticks = Array.from({ length: TICK_COUNT }, (_, index) => {
    const angle = (index / TICK_COUNT) * Math.PI * 2 - Math.PI / 2
    const x1 = CENTER + Math.cos(angle) * INNER_R
    const y1 = CENTER + Math.sin(angle) * INNER_R
    const x2 = CENTER + Math.cos(angle) * OUTER_R
    const y2 = CENTER + Math.sin(angle) * OUTER_R

    let stroke = 'var(--color-bar-light)'
    if (state === 'success') stroke = successColor
    else if (state === 'failure') stroke = 'var(--color-danger)'
    else if (state === 'detected') {
      if (reducedMotion) {
        stroke = progress > 0 ? 'var(--color-ink)' : 'var(--color-bar-light)'
      } else {
        stroke =
          index < filledCount ? 'var(--color-ink)' : 'var(--color-bar-light)'
      }
    }

    const animated =
      !reducedMotion && (state === 'starting' || state === 'searching')

    return (
      <line
        key={index}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        className={animated ? 'motion-safe-pulse' : undefined}
        style={
          animated
            ? {
                animation:
                  state === 'starting'
                    ? 'face-ring-pulse 1.6s ease-in-out infinite'
                    : 'face-ring-pulse 2.2s ease-in-out infinite',
                animationDelay: `${(index / TICK_COUNT) * (state === 'starting' ? 0.9 : 2.2)}s`,
              }
            : undefined
        }
      />
    )
  })

  return (
    <div
      className="face-scan-ring relative mx-auto aspect-square shrink-0"
      style={
        state === 'failure' && !reducedMotion
          ? { animation: 'face-ring-shake 0.35s ease-in-out' }
          : undefined
      }
    >
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        {ticks}
      </svg>

      <div className="absolute inset-[12%] overflow-hidden rounded-full border-[3px] border-white bg-soft shadow-[inset_0_0_0_1px_rgba(0,0,0,0.04)]">
        {showVideo ? (
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full object-cover -scale-x-100"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-soft">
            <FaceFrameIcon />
          </div>
        )}

        {state === 'success' ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/15">
            <svg viewBox="0 0 64 64" className="h-[28%] w-[28%]" aria-hidden>
              <path
                d="M16 34 L28 46 L48 22"
                fill="none"
                stroke={successColor}
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="64"
                strokeDashoffset={reducedMotion ? 0 : 64}
                className={reducedMotion ? undefined : 'motion-safe-check'}
                style={
                  reducedMotion
                    ? undefined
                    : { animation: 'face-check-draw 0.45s ease forwards' }
                }
              />
            </svg>
          </div>
        ) : null}
      </div>
    </div>
  )
}
