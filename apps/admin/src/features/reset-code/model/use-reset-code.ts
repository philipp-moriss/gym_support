import { useMutation, useQueryClient } from '@tanstack/react-query'
import { clientsQuery } from '@/entities/client'
import { coachesQuery } from '@/entities/coach'
import { api } from '@/shared/api'

export type CodeOwner = 'coach' | 'client'

/** Новый код тренеру или клиенту: старый перестаёт работать, сессии закрываются. */
export function useResetCode(kind: CodeOwner, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      api.post<{ code: string }>(
        `/${kind === 'coach' ? 'coaches' : 'clients'}/${id}/code`,
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: (kind === 'coach' ? coachesQuery() : clientsQuery()).queryKey,
      }),
  })
}
