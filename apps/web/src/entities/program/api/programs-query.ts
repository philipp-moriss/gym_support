import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { ProgramsList } from '../model/types'

export const programsKey = ['programs'] as const

export const programsQuery = () =>
  queryOptions({
    queryKey: programsKey,
    queryFn: () => api.get<ProgramsList>('/programs'),
  })

export const usePrograms = () => useQuery(programsQuery())

/** Программа на сегодня (не активная) или null. */
export const todayProgramId = (list: ProgramsList, today: string) =>
  list.today?.date === today ? list.today.programId : null
