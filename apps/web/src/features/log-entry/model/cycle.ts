import type { QueryClient } from '@tanstack/react-query'
import { programKey, type Program } from '@/entities/program'
import { mondayOf } from '@/shared/lib'

/**
 * Первая тренировка начинает цикл: сервер ставит старт на её неделю, а мы —
 * сразу в кэше, чтобы неделя на экране не ждала перезагрузки.
 */
export function markCycleStarted(queryClient: QueryClient, date: string) {
  queryClient.setQueryData<Program>(programKey, (p) =>
    p && p.settings.cycleStarted === false
      ? {
          ...p,
          settings: {
            ...p.settings,
            startDate: mondayOf(date),
            cycleStarted: true,
          },
        }
      : p,
  )
}
