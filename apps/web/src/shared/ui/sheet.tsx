import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Окно снизу экрана поверх всего (и меню-пилюли): затемнение и кремовая
 * карточка. Рисуется в body — `fixed` внутри анимированных карточек иначе
 * привязывается к ним, а не к экрану. Закрыть — `onClose` (фон и Escape).
 */
export function Sheet({
  label,
  onClose,
  children,
}: {
  label: string
  onClose?: () => void
  children: ReactNode
}) {
  useEffect(() => {
    if (!onClose) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Закрыть"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="rise relative m-3 flex w-full max-w-md flex-col gap-4 rounded-md bg-card p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-card-foreground"
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
