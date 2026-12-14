import { useState } from 'react'

/** Строк на странице списка: вместе с шапкой и пагинацией влезает в экран. */
export const PAGE_SIZE = 10

/**
 * Страницы списка на клиенте. Номер страницы сам ужимается, если строк
 * стало меньше (поиск, фильтр); `reset()` — вернуться на первую.
 */
export function usePagination<T>(rows: T[], size = PAGE_SIZE) {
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
