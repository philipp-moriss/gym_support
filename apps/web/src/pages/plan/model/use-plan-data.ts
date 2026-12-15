import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useEntries } from '@/entities/entry'
import { programsKey, useProgram, viewedProgram } from '@/entities/program'
import { ApiError } from '@/shared/api'

/** Программа и дневник для страниц «Плана»; ready — оба загружены. */
export function usePlanData() {
  const queryClient = useQueryClient()
  const program = useProgram()
  const journal = useEntries()

  // Открытой программы больше нет (удалили в другом месте) — к активной.
  const gone = program.error instanceof ApiError && program.error.status === 404
  useEffect(() => {
    if (!gone || !viewedProgram.get()) return
    viewedProgram.set(null)
    void queryClient.invalidateQueries({ queryKey: programsKey })
  }, [gone, queryClient])

  return {
    program: program.data,
    entries: journal.entries,
    ready: !!program.data && !!journal.data,
    // Ошибка — только если показать нечего: сохранённые данные лучше пустого экрана.
    error:
      (program.isError && !program.data) || (journal.isError && !journal.data),
    retry: () => void Promise.all([program.refetch(), journal.refetch()]),
  }
}
