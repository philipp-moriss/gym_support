import { useMutation, useQueryClient } from '@tanstack/react-query'
import { meQuery, type Me } from '@/entities/session'
import { api } from '@/shared/api'

/** Своё имя или псевдоним; пустое — убрать, останется логин. */
export function useRename() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (name: string) =>
      api.patch<Me>('/auth/me', { name: name.trim() || null }),
    onSuccess: (me) => queryClient.setQueryData(meQuery().queryKey, me),
  })
}
