import type { KeyboardEvent } from 'react'
import { cn } from '@/shared/lib'

/**
 * Поле под цифровую клавиатуру: граммы, ккал, БЖУ. Пропускает цифры и одну
 * запятую, если `decimal`.
 */
export function NumberField({
  label,
  value,
  onChange,
  decimal,
  autoFocus,
  onEnter,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  decimal?: boolean
  autoFocus?: boolean
  onEnter?: () => void
  className?: string
}) {
  return (
    <label
      className={cn('flex min-w-0 flex-col items-center gap-1', className)}
    >
      <input
        inputMode={decimal ? 'decimal' : 'numeric'}
        enterKeyHint="done"
        placeholder="0"
        aria-label={label}
        value={value}
        maxLength={5}
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- поле сразу под палец после выбора продукта
        autoFocus={autoFocus}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e: KeyboardEvent) => {
          if (e.key === 'Enter') onEnter?.()
        }}
        onChange={(e) => {
          const raw = e.target.value.replace('.', ',')
          onChange(
            decimal
              ? raw.replace(/[^\d,]/g, '').replace(/(,.*),/g, '$1')
              : raw.replace(/\D/g, ''),
          )
        }}
        className="h-14 w-full min-w-0 rounded-md border-2 border-input bg-card text-card-foreground text-center font-mono text-2xl font-bold tabular-nums outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/50 focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-ring/20"
      />
      <span className="mono-label text-muted-foreground">{label}</span>
    </label>
  )
}
