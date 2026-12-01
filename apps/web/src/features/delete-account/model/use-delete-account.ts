import { useMutation, useQueryClient } from '@tanstack/react-query'
import { pendingEntries } from '@/entities/entry'
import { pendingFood } from '@/entities/food'
import { knownDevice } from '@/entities/session'
import { api, session } from '@/shared/api'

/**
 * Удаление аккаунта: сервер стирает всё каскадом. На телефоне забываем
 * сессию, кэш, очереди «без сети» и то, что здесь был аккаунт.
 */
export function useDeleteAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => api.delete('/auth/account', { code }),
    onSuccess: () => {
      for (const p of pendingEntries.list()) pendingEntries.remove(p.id)
      for (const p of pendingFood.list()) pendingFood.remove(p.id)
      session.clear()
      queryClient.clear()
      knownDevice.forget()
    },
  })
}
