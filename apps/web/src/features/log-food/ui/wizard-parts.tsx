import type { ReactNode } from 'react'
import { cn, haptic } from '@/shared/lib'

export function Label({ children }: { children: ReactNode }) {
  return <span className="mono-label text-muted-foreground">{children}</span>
}

/** Большая карточка-выбор: на сцене — кремовая, выбранная — с жёлтым контуром. */
export function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => {
        haptic()
        onClick()
      }}
      className={cn(
        'flex cursor-pointer flex-col gap-0.5 rounded-md border-2 bg-card p-4 text-left text-card-foreground transition-[border-color,transform] active:scale-[0.98]',
        active
          ? 'border-ink ring-4 ring-accent'
          : 'border-input hover:border-ink',
      )}
    >
      {children}
    </button>
  )
}
