import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Сдвиг, после которого отпущенная шторка закрывается, px. */
const CLOSE_DISTANCE = 80
/** Быстрый смах закрывает и с меньшего сдвига, px/мс. */
const CLOSE_SPEED = 0.5

/**
 * Окно снизу экрана поверх всего (и меню-пилюли): затемнение и кремовая
 * карточка. Рисуется в body — `fixed` внутри анимированных карточек иначе
 * привязывается к ним, а не к экрану. Закрыть — `onClose`: фон, Escape или
 * свайп вниз за ручку сверху.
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
  const slide = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLButtonElement>(null)
  /** Начало жеста и последняя точка: скорость смаха — по последним ~100 мс. */
  const drag = useRef<{
    y: number
    dy: number
    at: { t: number; dy: number }
  } | null>(null)

  useEffect(() => {
    if (!onClose) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const moveTo = (dy: number, animate: boolean) => {
    if (!slide.current || !shade.current) return
    const smooth =
      animate && !matchMedia('(prefers-reduced-motion: reduce)').matches
    slide.current.style.transition = smooth ? 'transform 200ms ease-out' : ''
    shade.current.style.transition = smooth ? 'opacity 200ms ease-out' : ''
    slide.current.style.transform = dy ? `translateY(${dy}px)` : ''
    shade.current.style.opacity = String(Math.max(0, 1 - dy / 300))
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, dy: 0, at: { t: e.timeStamp, dy: 0 } }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    d.dy = Math.max(0, e.clientY - d.y)
    // Точку отсчёта скорости держим не старше ~100 мс.
    if (e.timeStamp - d.at.t > 100) d.at = { t: e.timeStamp, dy: d.dy }
    moveTo(d.dy, false)
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const speed = (d.dy - d.at.dy) / Math.max(1, e.timeStamp - d.at.t)
    if (d.dy > CLOSE_DISTANCE || (d.dy > 20 && speed > CLOSE_SPEED)) onClose?.()
    else moveTo(0, true)
  }
  /** Жест отменила система (звонок, скролл страницы) — просто возвращаем. */
  const onCancel = () => {
    drag.current = null
    moveTo(0, true)
  }

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <button
        ref={shade}
        type="button"
        aria-label="Закрыть"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <div ref={slide} className="relative m-3 flex w-full max-w-md">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          className="rise flex w-full flex-col gap-4 rounded-md bg-card p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-card-foreground"
        >
          {onClose && (
            // Тянуть можно только за ручку: слайдеры и прокрутка внутри не мешают.
            <div
              aria-hidden
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onCancel}
              className="-mx-5 -mt-5 -mb-2 flex h-7 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
            >
              <span className="h-1 w-10 rounded-full bg-border" />
            </div>
          )}
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
