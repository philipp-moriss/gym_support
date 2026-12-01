import { useMutation, useQueryClient } from '@tanstack/react-query'
import { meQuery, type Me } from '@/entities/session'
import { api } from '@/shared/api'

/** Согласие с политикой конфиденциальности для уже созданного аккаунта. */
export function useAcceptPrivacy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<Me>('/auth/privacy'),
    onSuccess: (me) => queryClient.setQueryData(meQuery().queryKey, me),
  })
}
