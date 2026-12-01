import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { CatalogItem } from '../model/types'

export const catalogQuery = () =>
  queryOptions({
    queryKey: ['catalog'],
    queryFn: () => api.get<CatalogItem[]>('/catalog'),
  })
