import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn, haptic, useHideNav } from '@/shared/lib'
import { HapticOverlay } from './haptic-overlay'

/**
 * Панель главного действия вместо нижнего меню: та же чёрная «пилюля»,
 * на том же месте. Пока она открыта, меню спрятано, и кнопка ничего
 * не перекрывает — у страницы снизу и так запас под меню.
 * В body через портал: у <main> после анимации появления остаётся
 * transform, и fixed внутри него держался бы за страницу, а не за экран.
 */
export function BottomAction({ children }: { children: ReactNode }) {
  useHideNav()
  return createPortal(
    <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="rise mx-auto flex max-w-md gap-1 rounded-full bg-ink p-1.5">
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Жёлтая «пилюля» внутри чёрной панели — как открытая вкладка меню. */
export function BottomActionButton({
  children,
  disabled,
  busy,
  haptic: tick,
  onClick,
}: {
  children: ReactNode
  disabled?: boolean
  /** Идёт работа: кнопка не нажимается, но и не гаснет */
  busy?: boolean
  onClick: () => void
  /** Важное действие: вибрация / «тик» на iPhone; `success` — длиннее */
  haptic?: boolean | 'success'
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (tick) haptic(tick === 'success' ? 'success' : 'tap')
        onClick()
      }}
      className={cn(
        'relative flex h-12 min-w-0 flex-1 cursor-pointer [&>svg]:shrink-0 items-center justify-center gap-2 rounded-full bg-accent px-4 font-bold whitespace-nowrap text-accent-foreground transition-[transform,opacity] active:scale-[0.98] disabled:cursor-not-allowed',
        !busy && 'disabled:opacity-60',
      )}
    >
      {children}
      {tick && <HapticOverlay disabled={disabled} />}
    </button>
  )
}
