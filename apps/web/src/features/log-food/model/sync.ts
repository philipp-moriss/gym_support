import type { QueryClient } from '@tanstack/react-query'
import {
  foodDayKey,
  foodDaysKey,
  foodsKey,
  pendingFood,
  type FoodEntry,
} from '@/entities/food'
import { api, isRetryable } from '@/shared/api'

let running: Promise<void> | null = null

/**
 * Досылка еды, записанной без сети, по одной и по порядку. Сеть пропала —
 * остановились; запись, которую сервер не принимает (4xx), выбрасываем,
 * иначе очередь застрянет навсегда.
 */
export function syncPendingFood(queryClient: QueryClient) {
  running ??= (async () => {
    let sent = 0
    for (const item of pendingFood.list()) {
      try {
        const saved = await api.post<FoodEntry>(
          '/nutrition/entries',
          item.input,
        )
        pendingFood.remove(item.id)
        queryClient.setQueryData<FoodEntry[]>(foodDayKey(saved.date), (old) =>
          old ? [...old, saved] : old,
        )
        sent += 1
      } catch (error) {
        if (isRetryable(error)) break
        pendingFood.remove(item.id)
      }
    }
    if (sent) {
      void queryClient.invalidateQueries({ queryKey: foodDaysKey })
      void queryClient.invalidateQueries({ queryKey: foodsKey })
    }
  })().finally(() => {
    running = null
  })
  return running
}
