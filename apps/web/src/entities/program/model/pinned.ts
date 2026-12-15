import {
  useQueryClient,
  type QueryClient,
  type Updater,
} from '@tanstack/react-query'
import { useMemo } from 'react'
import { api, programScope } from '@/shared/api'
import { programKey } from '../api/program-query'
import type { Program } from './types'

/**
 * Программа на экране: выбранная обёрткой ProgramScope, а для активной
 * (scope null) — id из кэша `['program']`. Пока кэша нет — null.
 */
const onScreen = (queryClient: QueryClient) =>
  programScope.get() ??
  queryClient.getQueryData<Program>(programKey)?.program?.id ??
  null

/**
 * Программа, для которой сделана мутация: та, что на экране при рендере
 * (обёртка ProgramScope не меняет её, пока страница смонтирована), и всегда
 * конкретным id — иначе запрос «в активную», отложенный без сети, ушёл бы
 * в другую программу, если активную успели сменить. Запросы уходят в неё же,
 * даже если отправятся позже, а кэш `['program']` правим, только пока он
 * про неё — иначе просто перезапрашиваем.
 */
export function usePinnedProgram() {
  const queryClient = useQueryClient()
  const programId = onScreen(queryClient)
  return useMemo(() => {
    const isCurrent = () => onScreen(queryClient) === programId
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
