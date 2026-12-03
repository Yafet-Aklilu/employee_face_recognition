import type { ReactNode } from 'react'

type StatusTone = 'neutral' | 'success' | 'warning' | 'danger' | 'ink'

type StatusChipProps = {
  children: ReactNode
  tone?: StatusTone
  className?: string
  dot?: boolean
}

const tones: Record<StatusTone, string> = {
  neutral: 'bg-soft text-ink-muted',
  success: 'bg-success-tint text-success',
  warning: 'bg-warning-tint text-warning',
  danger: 'bg-danger-tint text-danger',
  ink: 'bg-ink text-white',
}

const dots: Record<StatusTone, string> = {
  neutral: 'bg-ink-muted',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  ink: 'bg-white',
}

export default function StatusChip({
  children,
  tone = 'neutral',
  className = '',
  dot = false,
}: StatusChipProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium',
        tones[tone],
        className,
      ].join(' ')}
    >
      {dot ? (
        <span className={['h-1.5 w-1.5 rounded-full', dots[tone]].join(' ')} />
      ) : null}
      {children}
    </span>
  )
}
