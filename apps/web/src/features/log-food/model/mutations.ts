import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  foodDayKey,
  foodDaysKey,
  foodsKey,
  nutritionGoalKey,
  type FoodEntry,
  type FoodEntryInput,
  type Macros,
  type NutritionGoal,
  type OwnProduct,
} from '@/entities/food'
import { api } from '@/shared/api'

/** После записи меняются история по дням и «недавние». */
function useRefreshAround() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: foodDaysKey })
    void queryClient.invalidateQueries({ queryKey: foodsKey })
  }
}

/** Запись видна сразу с временным id, пока сервер не ответил. */
export function useAddFood() {
  const queryClient = useQueryClient()
  const refresh = useRefreshAround()
  return useMutation({
    mutationFn: (input: FoodEntryInput) =>
      api.post<FoodEntry>('/nutrition/entries', input),
    onMutate: async (input) => {
      const key = foodDayKey(input.date)
      await queryClient.cancelQueries({ queryKey: key })
      const tempId = `temp-${crypto.randomUUID()}`
      queryClient.setQueryData<FoodEntry[]>(key, (old = []) => [
        ...old,
        { ...input, id: tempId, createdAt: new Date().toISOString() },
      ])
      return { tempId }
    },
    onSuccess: (saved, input, ctx) =>
      queryClient.setQueryData<FoodEntry[]>(
        foodDayKey(input.date),
        (old = []) => old.map((e) => (e.id === ctx?.tempId ? saved : e)),
      ),
    onError: (_error, input, ctx) =>
      queryClient.setQueryData<FoodEntry[]>(
        foodDayKey(input.date),
        (old = []) => old.filter((e) => e.id !== ctx?.tempId),
      ),
    onSettled: refresh,
  })
}

export function useSetGrams(date: string) {
  const queryClient = useQueryClient()
  const refresh = useRefreshAround()
  const key = foodDayKey(date)
  return useMutation({
    mutationFn: ({ id, grams }: { id: string; grams: number }) =>
      api.patch<FoodEntry>(`/nutrition/entries/${id}`, { grams }),
    onMutate: async ({ id, grams }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const prev = queryClient.getQueryData<FoodEntry[]>(key)
      queryClient.setQueryData<FoodEntry[]>(key, (old = []) =>
        old.map((e) => (e.id === id ? { ...e, grams } : e)),
      )
      return { prev }
    },
    onError: (_error, _vars, ctx) => queryClient.setQueryData(key, ctx?.prev),
    onSettled: refresh,
  })
}

export function useDeleteFood(date: string) {
  const queryClient = useQueryClient()
  const refresh = useRefreshAround()
  const key = foodDayKey(date)
  return useMutation({
    mutationFn: (id: string) => api.delete(`/nutrition/entries/${id}`),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: key })
      const prev = queryClient.getQueryData<FoodEntry[]>(key)
      queryClient.setQueryData<FoodEntry[]>(key, (old = []) =>
        old.filter((e) => e.id !== id),
      )
      return { prev }
    },
    onError: (_error, _id, ctx) => queryClient.setQueryData(key, ctx?.prev),
    onSettled: refresh,
  })
}

export function useAddProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (p: Macros & { name: string }) =>
      api.post<OwnProduct>('/nutrition/foods', p),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: foodsKey }),
  })
}

export function useSetGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (goal: NutritionGoal) =>
      api.put<{ goal: NutritionGoal }>('/nutrition/goal', goal),
    onSuccess: (r) => queryClient.setQueryData(nutritionGoalKey, r),
  })
}
