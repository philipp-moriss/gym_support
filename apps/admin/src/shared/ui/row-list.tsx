import type { ReactNode } from 'react'
import { cn } from '@/shared/lib'

/**
 * Список строк в одной кремовой карточке: шапка колонок на широком экране,
 * строки, пустое состояние и (необязательно) пагинация внизу. Сетку колонок
 * задаёт `cols` (grid-template-columns для md+), строки — `RowItem`.
 */
export function RowList({
  cols,
  headers,
  empty,
  footer,
  children,
}: {
  cols: string
  headers: string[]
  empty?: ReactNode
  footer?: ReactNode
  children: ReactNode
}) {
  const has = Array.isArray(children) ? children.length > 0 : !!children
  return (
    <div className="rounded-md bg-card text-card-foreground">
      <div
        className="mono-label hidden gap-4 border-b border-border px-5 py-3 text-muted-foreground md:grid"
        style={{ gridTemplateColumns: cols }}
      >
        {headers.map((h, i) => (
          <span key={i}>{h}</span>
        ))}
      </div>
      {has ? (
        <ul>{children}</ul>
      ) : (
        <p className="p-6 text-center text-muted-foreground">{empty}</p>
      )}
      {footer}
    </div>
  )
}

/** Строка списка: на телефоне — карточка, на md+ — колонки из `cols`. */
export function RowItem({
  cols,
  dim,
  className,
  children,
}: {
  cols: string
  dim?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <li
      className={cn(
        'row-item grid grid-cols-[minmax(0,1fr)_2.25rem] items-center gap-x-4 gap-y-2 border-b border-border px-5 py-3 last:border-0',
        dim && 'bg-muted/60',
        className,
      )}
      style={{ ['--cols' as string]: cols }}
    >
      {children}
    </li>
  )
}
