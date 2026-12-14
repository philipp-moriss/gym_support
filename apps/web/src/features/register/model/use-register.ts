import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ProgramTemplate } from '@/entities/program'
import { meQuery, rememberAccount, type AuthResult } from '@/entities/session'
import { api, session } from '@/shared/api'

/** Регистрация: сервер выдаёт логин и код, код показываем один раз. */
export function useRegister() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      template,
      name,
    }: {
      template: ProgramTemplate
      name: string
    }) =>
      api.post<AuthResult & { code: string }>('/auth/register', {
        template,
        acceptPrivacy: true,
        ...(name.trim() && { name: name.trim() }),
      }),
    onSuccess: (res) => {
      queryClient.clear()
      session.set(res)
      rememberAccount(res.user)
      queryClient.setQueryData(meQuery().queryKey, res.user)
    },
  })
}
