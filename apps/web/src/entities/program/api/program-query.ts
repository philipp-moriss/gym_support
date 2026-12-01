import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api'
import { withTechnique } from '../model/technique'
import type { Program } from '../model/types'

export const programKey = ['program'] as const

export const programQuery = () =>
  queryOptions({
    queryKey: programKey,
    queryFn: () => api.get<Program>('/program'),
    select: (p) => ({ ...p, exercises: p.exercises.map(withTechnique) }),
  })

export const useProgram = () => useQuery(programQuery())
