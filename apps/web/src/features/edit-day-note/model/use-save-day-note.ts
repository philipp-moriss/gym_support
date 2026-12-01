import { useMutation, useQueryClient } from '@tanstack/react-query'
import { dayNotesKey, type DayNote } from '@/entities/entry'
import { api } from '@/shared/api'

/** Записать заметку к тренировке дня; пустой текст удаляет её. */
export function useSaveDayNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ date, text }: { date: string; text: string }) =>
      api.put<{ note: DayNote | null }>('/journal/day-notes', { date, text }),
    onSuccess: ({ note }, { date }) => {
      queryClient.setQueryData<DayNote[]>(dayNotesKey, (old = []) => {
        const rest = old.filter((n) => n.date !== date)
        return note
          ? [note, ...rest].sort((a, b) => b.date.localeCompare(a.date))
          : rest
      })
    },
  })
}
