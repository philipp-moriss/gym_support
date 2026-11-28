import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { DayTotal, FoodEntry, Foods, NutritionGoal } from '../model/types'

export const nutritionKey = ['nutrition'] as const
export const foodDayKey = (date: string) =>
  [...nutritionKey, 'day', date] as const
export const foodDaysKey = [...nutritionKey, 'days'] as const
export const foodsKey = [...nutritionKey, 'foods'] as const
export const nutritionGoalKey = [...nutritionKey, 'goal'] as const

export const foodDayQuery = (date: string) =>
  queryOptions({
    queryKey: foodDayKey(date),
    queryFn: () => api.get<FoodEntry[]>(`/nutrition/entries?date=${date}`),
  })

export const foodDaysQuery = () =>
  queryOptions({
    queryKey: foodDaysKey,
    queryFn: () => api.get<DayTotal[]>('/nutrition/days'),
  })

/** Справочник меняется редко — держим подольше. */
export const foodsQuery = () =>
  queryOptions({
    queryKey: foodsKey,
    queryFn: () => api.get<Foods>('/nutrition/foods'),
    staleTime: 5 * 60_000,
  })

export const nutritionGoalQuery = () =>
  queryOptions({
    queryKey: nutritionGoalKey,
    queryFn: () => api.get<{ goal: NutritionGoal | null }>('/nutrition/goal'),
    select: (r) => r.goal,
  })

export const useFoodDay = (date: string) => useQuery(foodDayQuery(date))
export const useFoodDays = () => useQuery(foodDaysQuery())
export const useFoods = () => useQuery(foodsQuery())
export const useNutritionGoal = () => useQuery(nutritionGoalQuery())
