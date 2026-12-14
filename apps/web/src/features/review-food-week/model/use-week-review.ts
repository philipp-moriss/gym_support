import { useMutation, useQueryClient } from '@tanstack/react-query'
import { weekReviewKey, type WeekReviewState } from '@/entities/food'
import { api } from '@/shared/api'

/** Запустить ИИ-разбор 7 дней по `to` включительно; ответ сразу в кэш. */
export function useRunWeekReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (to: string) =>
      api.post<WeekReviewState & { left: number }>('/nutrition/review', {
        to,
      }),
    onSuccess: ({ review, stale }) =>
      queryClient.setQueryData<WeekReviewState>(weekReviewKey, {
        review,
        stale,
      }),
  })
}
