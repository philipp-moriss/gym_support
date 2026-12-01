import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  catalogQuery,
  type CatalogFields,
  type CatalogItem,
} from '@/entities/catalog'
import { api } from '@/shared/api'

function useRefresh() {
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({ queryKey: catalogQuery().queryKey })
}

export function useCreateCatalog() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (fields: CatalogFields) =>
      api.post<CatalogItem>('/catalog', fields),
    onSuccess: refresh,
  })
}

/** Правка и «скрыть/показать». */
export function useUpdateCatalog() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string
      patch: Partial<CatalogFields>
    }) => api.patch<CatalogItem>(`/catalog/${id}`, patch),
    onSuccess: refresh,
  })
}
