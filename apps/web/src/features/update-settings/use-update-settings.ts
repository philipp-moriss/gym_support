import { useMutation } from '@tanstack/react-query'
import { usePinnedProgram, type Settings } from '@/entities/program'

/** Настройки цикла, расписание, правила. Применяются сразу, сервер подтверждает. */
export function useUpdateSettings() {
  const pinned = usePinnedProgram()
  return useMutation({
    mutationFn: (patch: Partial<Settings>) =>
      pinned.api.patch<Settings>('/program/settings', patch),
    onMutate: async (patch) => {
      const prev = await pinned.snapshot()
      if (prev)
        pinned.write({ ...prev, settings: { ...prev.settings, ...patch } })
      return { prev }
    },
    onError: (_e, _patch, ctx) => pinned.write(ctx?.prev),
    onSuccess: (settings) =>
      pinned.write((old) => (old ? { ...old, settings } : old)),
  })
}
