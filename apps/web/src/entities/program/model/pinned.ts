import { useQueryClient, type Updater } from '@tanstack/react-query'
import { useMemo } from 'react'
import { api, programScope } from '@/shared/api'
import { programKey } from '../api/program-query'
import type { Program } from './types'

/**
 * Программа, для которой сделана мутация: та, что на экране при рендере
 * (обёртка ProgramScope не меняет её, пока страница смонтирована). Запросы
 * уходят в неё же, даже если отправятся позже (без сети), а кэш `['program']`
 * правим, только пока он про неё — иначе просто перезапрашиваем.
 */
export function usePinnedProgram() {
  const queryClient = useQueryClient()
  const programId = programScope.get()
  return useMemo(() => {
    const isCurrent = () => programScope.get() === programId
    return {
      programId,
      api: api.forProgram(programId),
      isCurrent,
      /** Отменить загрузку и прочитать кэш — для оптимистичной правки. */
      async snapshot() {
        if (!isCurrent()) return undefined
        await queryClient.cancelQueries({ queryKey: programKey })
        return queryClient.getQueryData<Program>(programKey)
      },
      /** Записать в кэш программы; программа на экране уже другая — перезапросить. */
      write(updater: Updater<Program | undefined, Program | undefined>) {
        if (isCurrent()) queryClient.setQueryData<Program>(programKey, updater)
        else void queryClient.invalidateQueries({ queryKey: programKey })
      },
      refetch: () => queryClient.invalidateQueries({ queryKey: programKey }),
    }
  }, [queryClient, programId])
}
