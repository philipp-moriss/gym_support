import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { BarcodeFields, BarcodeItem } from '@/entities/barcode'
import { api } from '@/shared/api'

function useRefresh() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['barcodes'] })
}

/** Исправить название, состав или порцию. */
export function useUpdateBarcode() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({
      code,
      patch,
    }: {
      code: string
      patch: Partial<BarcodeFields>
    }) => api.patch<BarcodeItem>(`/barcodes/${code}`, patch),
    onSuccess: refresh,
  })
}

/** Удалить: следующий скан снова спросит Open Food Facts. */
export function useRemoveBarcode() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (code: string) => api.delete<void>(`/barcodes/${code}`),
    onSuccess: refresh,
  })
}
