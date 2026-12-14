import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/shared/lib'
import { Button } from './button'

/** Номера вокруг текущей, первая и последняя; пропуски — «…». */
function numbers(page: number, pages: number) {
  const set = new Set([1, pages, page - 1, page, page + 1])
  const list = [...set]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b)
  const out: (number | '…')[] = []
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) out.push('…')
    out.push(n)
  })
  return out
}

/** «1–50 из 1 275» и кнопки страниц под списком. Одна страница — ничего. */
export function Pagination({
  page,
  pages,
  size,
  total,
  setPage,
}: {
  page: number
  pages: number
  size: number
  total: number
  setPage: (page: number) => void
}) {
  if (pages <= 1) return null
  const go = (to: number) => {
    setPage(to)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const from = (page - 1) * size + 1
  const to = Math.min(total, page * size)

  return (
    <nav
      aria-label="Страницы"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3"
    >
      <span className="mono-label text-muted-foreground tabular-nums">
        {from}–{to} из {total.toLocaleString('ru-RU')}
      </span>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label="Предыдущая страница"
          disabled={page === 1}
          onClick={() => go(page - 1)}
        >
          <ChevronLeft />
        </Button>
        {numbers(page, pages).map((n, i) =>
          n === '…' ? (
            <span key={`gap-${i}`} className="px-1 text-muted-foreground">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              aria-current={n === page ? 'page' : undefined}
              onClick={() => go(n)}
              className={cn(
                'h-9 min-w-9 cursor-pointer rounded-full px-2 font-mono text-sm font-bold tabular-nums transition-colors',
                n === page ? 'bg-ink text-ink-foreground' : 'hover:bg-muted',
              )}
            >
              {n}
            </button>
          ),
        )}
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label="Следующая страница"
          disabled={page === pages}
          onClick={() => go(page + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </nav>
  )
}
