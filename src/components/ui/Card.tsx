import type { ReactNode } from 'react'

type CardProps = {
  children: ReactNode
  className?: string
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

const paddingClass = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
} as const

export default function Card({
  children,
  className = '',
  padding = 'md',
}: CardProps) {
  return (
    <div
      className={[
        'rounded-[var(--radius-card)] bg-surface shadow-[var(--shadow-soft)]',
        paddingClass[padding],
        className,
      ].join(' ')}
    >
      {children}
    </div>
  )
}
