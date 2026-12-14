import type { ComponentProps } from 'react'
import { cn, haptic as vibrate } from '@/shared/lib'
import { HapticOverlay } from './haptic-overlay'

/**
 * Pill-кнопки как в FAS. Жёлтый — только контур, не заливка.
 * На сцене: default (кремовая) и highlight (жёлтый контур).
 * В карточках: ink (чернильная) и outline.
 */
const variants = {
  default: 'bg-primary text-primary-foreground',
  highlight: 'border-2 border-accent text-accent hover:bg-accent/15',
  ink: 'bg-ink text-ink-foreground hover:bg-ink/85',
  outline: 'border-2 border-ink text-ink hover:bg-ink/5',
  ghost: 'hover:translate-y-0 hover:bg-current/10',
  destructive: 'bg-destructive text-bone-white hover:bg-destructive/90',
}

const sizes = {
  default: 'h-11 px-[17px] text-base',
  sm: 'h-9 px-3.5 text-sm',
  icon: 'size-10',
}

export type ButtonProps = ComponentProps<'button'> & {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
  /**
   * Тактильный отклик — только для важных действий (записать еду, сохранить):
   * вибрация на Android, системный «тик» на iPhone. `success` — длиннее.
   */
  haptic?: boolean | 'success'
}

export function Button({
  className,
  variant = 'default',
  size = 'default',
  type = 'button',
  haptic,
  onClick,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={(e) => {
        if (haptic) vibrate(haptic === 'success' ? 'success' : 'tap')
        onClick?.(e)
      }}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full font-bold tracking-[0.04em] whitespace-nowrap outline-none transition-[transform,background-color,color,opacity] duration-200 hover:-translate-y-0.5 focus-visible:ring-[3px] focus-visible:ring-ring active:translate-y-0 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4',
        variants[variant],
        sizes[size],
        haptic && 'relative',
        className,
      )}
      {...props}
    >
      {children}
      {haptic && <HapticOverlay disabled={props.disabled} />}
    </button>
  )
}
