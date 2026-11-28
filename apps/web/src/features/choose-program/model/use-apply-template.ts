import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  programKey,
  type Program,
  type ProgramTemplate,
} from '@/entities/program'
import { api } from '@/shared/api'

/** Пустая программа → шаблон; ответ сервера сразу кладём в кэш программы. */
export function useApplyTemplate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (template: Exclude<ProgramTemplate, 'empty'>) =>
      api.post<Program>('/program/template', { template }),
    onSuccess: (program) => queryClient.setQueryData(programKey, program),
  })
}
