import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  programKey,
  programsKey,
  viewedProgram,
  type Program,
  type ProgramRef,
  type ProgramSummary,
  type ProgramTemplate,
  type ProgramsList,
} from '@/entities/program'
import { api } from '@/shared/api'
import { todayIso } from '@/shared/lib'

/** Список программ и открытая программа — после любой правки списка. */
function useRefresh() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: programsKey }),
      queryClient.invalidateQueries({ queryKey: programKey }),
    ])
}

/** Новая неактивная программа из шаблона. */
export function useCreateProgram() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (input: { title: string; template: ProgramTemplate }) =>
      api.post<ProgramSummary>('/programs', input),
    onSuccess: () => refresh(),
  })
}

/** Сделать активной: «План» возвращается к активной (теперь это она). */
export function useActivateProgram() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: string) => api.post<Program>(`/programs/${id}/activate`),
    onSuccess: () => {
      viewedProgram.set(null)
      return refresh()
    },
  })
}

export function useRenameProgram() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      api.patch<ProgramRef>(`/programs/${id}`, { title }),
    onSuccess: () => refresh(),
  })
}

/** Удалить неактивную; открытая в «Плане» — «План» возвращается к активной. */
export function useDeleteProgram() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/programs/${id}`),
    onSuccess: (_r, id) => {
      if (viewedProgram.get() === id) viewedProgram.set(null)
      return refresh()
    },
  })
}

/** «Сегодня по этой программе»; null — по активной. Только сам клиент. */
export function useSetTodayProgram() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (programId: string | null) =>
      api.put<Pick<ProgramsList, 'today'>>('/programs/today', {
        date: todayIso(),
        programId,
      }),
    onSuccess: (res) =>
      queryClient.setQueryData<ProgramsList>(programsKey, (old) =>
        old ? { ...old, today: res.today } : old,
      ),
  })
}
