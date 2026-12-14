import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { Me } from '../model/types'

export const meQuery = () =>
  queryOptions({
    queryKey: ['me'],
    queryFn: () => api.get<Me>('/auth/me'),
    // Из кэша — сразу, но не дольше минуты: Pro и имя меняет админ или
    // тренер, и человек должен увидеть это, просто открыв приложение.
    staleTime: 60_000,
  })

export const useMe = () => useQuery(meQuery())
