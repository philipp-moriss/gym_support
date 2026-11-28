import { useMutation, useQueryClient } from '@tanstack/react-query'
import { weightsKey, type BodyWeight } from '@/entities/food'
import { api } from '@/shared/api'
import { addDays, storage, todayIso } from '@/shared/lib'

/** Вес за день: сразу в кэше, повторно за тот же день — перезапись. */
export function useSetWeight() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ date, kg }: BodyWeight) =>
      api.put<BodyWeight>(`/nutrition/weights/${date}`, { kg }),
    onMutate: async (w) => {
      await queryClient.cancelQueries({ queryKey: weightsKey })
      const prev = queryClient.getQueryData<BodyWeight[]>(weightsKey)
      queryClient.setQueryData<BodyWeight[]>(weightsKey, (old = []) =>
        [...old.filter((x) => x.date !== w.date), w].sort((a, b) =>
          a.date.localeCompare(b.date),
        ),
      )
      return { prev }
    },
    onError: (_e, _w, ctx) => queryClient.setQueryData(weightsKey, ctx?.prev),
  })
}

/** Удалить взвешивание (ошиблась цифрой) — сразу из кэша. */
export function useDeleteWeight() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (date: string) => api.delete(`/nutrition/weights/${date}`),
    onMutate: async (date) => {
      await queryClient.cancelQueries({ queryKey: weightsKey })
      const prev = queryClient.getQueryData<BodyWeight[]>(weightsKey)
      queryClient.setQueryData<BodyWeight[]>(weightsKey, (old = []) =>
        old.filter((w) => w.date !== date),
      )
      return { prev }
    },
    onError: (_e, _d, ctx) => queryClient.setQueryData(weightsKey, ctx?.prev),
  })
}

/** Напоминаем раз в неделю: «Позже» прячет напоминание на 3 дня. */
const SNOOZE_KEY = 'gym.weigh-in-snooze'

export function weighInDue(weights: BodyWeight[], today = todayIso()) {
  const last = weights.at(-1)?.date
  const snoozedUntil = storage.get<string>(SNOOZE_KEY)
  if (snoozedUntil && snoozedUntil > today) return false
  return !last || last <= addDays(today, -7)
}

export const snoozeWeighIn = () =>
  storage.set(SNOOZE_KEY, addDays(todayIso(), 3))
