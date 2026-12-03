import type { ReactNode } from 'react'

type IconCircleProps = {
  children: ReactNode
  tone?: 'soft' | 'ink'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
} as const

export default function IconCircle({
  children,
  tone = 'soft',
  size = 'md',
  className = '',
}: IconCircleProps) {
  return (
    <span
      className={[
        'inline-flex items-center justify-center rounded-full',
        sizes[size],
        tone === 'ink'
          ? 'bg-primary-gradient text-white'
          : 'bg-soft text-ink',
        className,
      ].join(' ')}
    >
      {children}
    </span>
  )
}
