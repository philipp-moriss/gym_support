import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { CatalogExercise } from '../model/catalog'
import { withTechnique } from '../model/technique'

/** Каталог общий и меняется редко: держим час. */
export const catalogQuery = () =>
  queryOptions({
    // Версия в ключе: сохранённый на телефоне каталог без фото и шагов не берём.
    queryKey: ['exercise-catalog', 2],
    queryFn: () => api.get<CatalogExercise[]>('/exercise-catalog'),
    staleTime: 60 * 60 * 1000,
    select: (list) => list.map(withTechnique),
  })
