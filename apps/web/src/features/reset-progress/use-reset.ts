import { useMutation, useQueryClient } from '@tanstack/react-query'
import { activitiesKey } from '@/entities/activity'
import { draftsKey, entriesKey } from '@/entities/entry'
import { programKey, programsKey, usePinnedProgram } from '@/entities/program'
import { api } from '@/shared/api'
import { addDays, mondayOf, todayIso } from '@/shared/lib'

/**
 * Переход на неделю n со сбросом подстройки: сегодняшний понедельник
 * становится понедельником n-й недели, старые отметки перестают влиять на веса.
 */
export function useGoToWeek() {
  const pinned = usePinnedProgram()
  return useMutation({
    mutationFn: (week: number) => {
      const date = todayIso()
      return pinned.api.patch('/program/settings', {
        startDate: addDays(mondayOf(date), -(week - 1) * 7),
        resetAt: date,
        swaps: {},
      })
    },
    onSuccess: () => pinned.refetch(),
  })
}

/**
 * Полный сброс: записи, доп. тренировки, черновики и цикл всех программ
 * (его сбрасывает сервер: активная — с этой недели по поясу клиента).
 * Упражнения и расписание остаются.
 */
export function useResetAll() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.delete('/journal', { date: todayIso() }),
    onSettled: () =>
      Promise.all(
        [entriesKey, activitiesKey, draftsKey, programKey, programsKey].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  })
}
