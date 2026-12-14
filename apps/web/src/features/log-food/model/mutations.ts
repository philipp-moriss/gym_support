import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  foodDayKey,
  foodDaysKey,
  foodsKey,
  foodStatsKey,
  isPendingFood,
  nutritionGoalKey,
  nutritionSettingsKey,
  pendingFood,
  type DishIngredient,
  type FoodEntry,
  type FoodEntryInput,
  type Foods,
  type Macros,
  type MealKind,
  type MealTimes,
  type NutritionGoal,
  type NutritionSettings,
  type OwnProduct,
} from '@/entities/food'
import { api, isRetryable } from '@/shared/api'

/** После записи меняются история по дням и «недавние». */
function useRefreshAround() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: foodDaysKey })
    void queryClient.invalidateQueries({ queryKey: foodsKey })
    void queryClient.invalidateQueries({ queryKey: foodStatsKey })
  }
}

/**
 * Запись видна сразу с временным id, пока сервер не ответил. Нет сети —
 * ложится в очередь на телефоне (entities/food/pending) и уйдёт сама.
 */
export function useAddFood() {
  const queryClient = useQueryClient()
  const refresh = useRefreshAround()
  return useMutation({
    // Без сети не ждём: очередь сама решит, когда отправить.
    networkMode: 'always',
    mutationFn: async (input: FoodEntryInput) => {
      try {
        return await api.post<FoodEntry>('/nutrition/entries', input)
      } catch (error) {
        if (!isRetryable(error)) throw error
        pendingFood.add(input)
        return null
      }
    },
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
        (old = []) =>
          saved
            ? old.map((e) => (e.id === ctx?.tempId ? saved : e))
            : // Ушла в очередь: показываем её оттуда, временную убираем.
              old.filter((e) => e.id !== ctx?.tempId),
      ),
    onError: (_error, input, ctx) =>
      queryClient.setQueryData<FoodEntry[]>(
        foodDayKey(input.date),
        (old = []) => old.filter((e) => e.id !== ctx?.tempId),
      ),
    onSettled: refresh,
  })
}

/** Граммы и/или приём пищи. */
type FoodPatch = { id: string; grams?: number; meal?: MealKind }

export function useUpdateFood(date: string) {
  const queryClient = useQueryClient()
  const refresh = useRefreshAround()
  const key = foodDayKey(date)
  return useMutation({
    // Правка записи из очереди работает и без сети.
    networkMode: 'always',
    mutationFn: async ({ id, ...patch }: FoodPatch) => {
      // Запись ещё в очереди — правим её там, на сервер не ходим.
      if (isPendingFood(id)) return pendingFood.update(id, patch)
      await api.patch<FoodEntry>(`/nutrition/entries/${id}`, patch)
    },
    onMutate: async ({ id, ...patch }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const prev = queryClient.getQueryData<FoodEntry[]>(key)
      queryClient.setQueryData<FoodEntry[]>(key, (old = []) =>
        old.map((e) => (e.id === id ? { ...e, ...patch } : e)),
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
    networkMode: 'always',
    mutationFn: async (id: string) => {
      if (isPendingFood(id)) return pendingFood.remove(id)
      await api.delete(`/nutrition/entries/${id}`)
    },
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

/** Время приёмов: сразу в кэш, при ошибке — назад. */
export function useSetMealTimes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (mealTimes: MealTimes) =>
      api.put<NutritionSettings>('/nutrition/settings', { mealTimes }),
    onMutate: async (mealTimes) => {
      await queryClient.cancelQueries({ queryKey: nutritionSettingsKey })
      const prev =
        queryClient.getQueryData<NutritionSettings>(nutritionSettingsKey)
      queryClient.setQueryData<NutritionSettings>(nutritionSettingsKey, {
        ...prev,
        mealTimes,
      })
      return { prev }
    },
    onError: (_e, _v, ctx) =>
      queryClient.setQueryData(nutritionSettingsKey, ctx?.prev),
    onSuccess: (r) => queryClient.setQueryData(nutritionSettingsKey, r),
  })
}

/** Блюдо из ингредиентов: состав на 100 г считает сервер. */
export interface DishInput {
  name: string
  ingredients: DishIngredient[]
  cookedGrams: number | null
}

/** Создать блюдо или, с `id`, поправить его. */
export function useSaveDish() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...dish }: DishInput & { id?: string }) =>
      id
        ? api.put<OwnProduct>(`/nutrition/dishes/${id}`, dish)
        : api.post<OwnProduct>('/nutrition/dishes', dish),
    onSettled: () => queryClient.invalidateQueries({ queryKey: foodsKey }),
  })
}

/** Поправить свой продукт (не блюдо). Прошлые записи не меняются. */
export function useUpdateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...p }: Macros & { id: string; name: string }) =>
      api.put<OwnProduct>(`/nutrition/foods/${id}`, p),
    onSettled: () => queryClient.invalidateQueries({ queryKey: foodsKey }),
  })
}

/** Удалить свой продукт или блюдо: из списка сразу, при ошибке — назад. */
export function useDeleteOwnFood() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/nutrition/foods/${id}`),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: foodsKey })
      const prev = queryClient.getQueryData<Foods>(foodsKey)
      if (prev)
        queryClient.setQueryData<Foods>(foodsKey, {
          ...prev,
          own: prev.own.filter((p) => p.id !== id),
        })
      return { prev }
    },
    onError: (_e, _id, ctx) => queryClient.setQueryData(foodsKey, ctx?.prev),
    onSettled: () => queryClient.invalidateQueries({ queryKey: foodsKey }),
  })
}
