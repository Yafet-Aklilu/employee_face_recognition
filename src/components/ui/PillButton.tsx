import type { ButtonHTMLAttributes, ReactNode } from 'react'

type PillButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode
  variant?: 'primary' | 'secondary'
  size?: 'md' | 'lg'
}

export default function PillButton({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: PillButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-50'

  const sizes = {
    md: 'min-h-11 px-5 text-sm',
    lg: 'min-h-14 min-h-[56px] px-7 text-base',
  } as const

  const variants = {
    primary: 'bg-primary-gradient text-white hover:opacity-90',
    secondary: 'border border-line bg-soft text-ink hover:bg-white',
  } as const

  return (
    <button
      type={type}
      className={[base, sizes[size], variants[variant], className].join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}
