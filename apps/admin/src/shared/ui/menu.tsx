import { MoreHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from './button'

/** Класс пункта меню: кнопка на всю ширину, без «подпрыгивания». */
export const menuItemClass =
  'h-10 w-full justify-start rounded-md px-3 text-[15px] tracking-normal hover:translate-y-0 hover:bg-muted active:scale-100'

/**
 * Меню «⋯» для действий в строке. Пункты остаются смонтированными, когда
 * меню закрыто: их окна подтверждения живут в портале и не должны пропасть.
 * Клик по пункту закрывает меню; клик мимо и Esc — тоже.
 */
export function Menu({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className="size-9"
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal className="size-5!" />
      </Button>
      <div
        role="menu"
        hidden={!open}
        onClick={() => setOpen(false)}
        className="rise absolute top-full right-0 z-30 mt-1 w-60 flex-col rounded-md border-2 border-ink bg-card p-1.5 text-card-foreground [&:not([hidden])]:flex"
      >
        {children}
      </div>
    </div>
  )
}
