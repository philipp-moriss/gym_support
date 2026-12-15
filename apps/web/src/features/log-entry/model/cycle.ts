import type { QueryClient } from '@tanstack/react-query'
import { programKey, type Program } from '@/entities/program'
import { mondayOf, todayIso } from '@/shared/lib'

/**
 * Первая тренировка начинает цикл: сервер ставит старт на её неделю, а мы —
 * сразу в кэше, чтобы неделя на экране не ждала перезагрузки. Сервер
 * запускает программу на сегодня (запись за сегодня — её и показывает
 * «Сегодня») или активную: неактивную в кэше за другой день не трогаем.
 */
export function markCycleStarted(queryClient: QueryClient, date: string) {
  queryClient.setQueryData<Program>(programKey, (p) =>
    p &&
    p.settings.cycleStarted === false &&
    (date === todayIso() || p.program?.active !== false)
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
