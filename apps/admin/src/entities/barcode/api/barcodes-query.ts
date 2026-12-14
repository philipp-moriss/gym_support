import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { BarcodePage, BarcodeSource } from '../model/types'

export interface BarcodeFilter {
  q: string
  source: BarcodeSource | ''
  offset: number
  limit: number
}

/** Страница общей базы штрихкодов: поиск и фильтр — на сервере. */
export const barcodesQuery = (f: BarcodeFilter) => {
  const params = new URLSearchParams({
    offset: String(f.offset),
    limit: String(f.limit),
  })
  if (f.q.trim()) params.set('q', f.q.trim())
  if (f.source) params.set('source', f.source)
  return queryOptions({
    queryKey: ['barcodes', f],
    queryFn: () => api.get<BarcodePage>(`/barcodes?${params}`),
    // Листаем и ищем без мигания пустым списком.
    placeholderData: keepPreviousData,
  })
}
