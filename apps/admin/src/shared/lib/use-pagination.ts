import { useState } from 'react'

/**
 * Страницы списка на клиенте. Номер страницы сам ужимается, если строк
 * стало меньше (поиск, фильтр); `reset()` — вернуться на первую.
 */
export function usePagination<T>(rows: T[], size = 50) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const current = Math.min(page, pages)
  return {
    page: current,
    pages,
    size,
    total: rows.length,
    rows: rows.slice((current - 1) * size, current * size),
    setPage,
    reset: () => setPage(1),
  }
}
