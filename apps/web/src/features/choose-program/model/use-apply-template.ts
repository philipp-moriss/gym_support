import { useMutation } from '@tanstack/react-query'
import {
  usePinnedProgram,
  type Program,
  type ProgramTemplate,
} from '@/entities/program'

/** Пустая программа → шаблон; ответ сервера сразу кладём в кэш программы. */
export function useApplyTemplate() {
  const pinned = usePinnedProgram()
  return useMutation({
    mutationFn: (template: Exclude<ProgramTemplate, 'empty'>) =>
      pinned.api.post<Program>('/program/template', { template }),
    onSuccess: (program) => pinned.write(program),
  })
}
