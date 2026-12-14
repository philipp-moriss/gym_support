import { queryOptions, useQuery } from '@tanstack/react-query'
import { useMemo, useSyncExternalStore } from 'react'
import { actingAs, api } from '@/shared/api'
import { DEFAULT_MEAL_TIMES } from '../model/calc'
import { pendingFood, pendingFoodAsEntry } from '../model/pending'
import type {
  BodyWeight,
  DayTotal,
  FoodEntry,
  Foods,
  FoodStats,
  NutritionGoal,
  NutritionSettings,
  WeekReviewState,
} from '../model/types'

export const nutritionKey = ['nutrition'] as const
export const foodDayKey = (date: string) =>
  [...nutritionKey, 'day', date] as const
export const foodDaysKey = [...nutritionKey, 'days'] as const
export const foodsKey = [...nutritionKey, 'foods'] as const
export const foodStatsKey = [...nutritionKey, 'stats'] as const
export const weightsKey = [...nutritionKey, 'weights'] as const
export const nutritionGoalKey = [...nutritionKey, 'goal'] as const
export const nutritionSettingsKey = [...nutritionKey, 'settings'] as const
export const weekReviewKey = [...nutritionKey, 'review'] as const

/** Последний ИИ-разбор недели (Pro); тренер видит разбор клиента. */
export const weekReviewQuery = () =>
  queryOptions({
    queryKey: weekReviewKey,
    queryFn: () => api.get<WeekReviewState>('/nutrition/review'),
  })
export const useWeekReview = () => useQuery(weekReviewQuery())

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

export const nutritionSettingsQuery = () =>
  queryOptions({
    queryKey: nutritionSettingsKey,
    queryFn: () => api.get<NutritionSettings>('/nutrition/settings'),
    staleTime: 10 * 60_000,
  })

/** Время приёмов: пока не загрузилось (или без сети) — дефолтное. */
export function useMealTimes() {
  const { data } = useQuery(nutritionSettingsQuery())
  return data?.mealTimes ?? DEFAULT_MEAL_TIMES
}

/**
 * День с записями из очереди «без сети». Без сети и без кэша — не крутим
 * загрузку вечно: показываем то, что есть на телефоне (`offline`).
 */
export function useFoodDay(date: string) {
  const query = useQuery(foodDayQuery(date))
  const pending = useSyncExternalStore(pendingFood.subscribe, pendingFood.list)
  const offline = query.fetchStatus === 'paused' && !query.data
  const entries = useMemo(() => {
    // Очередь — своя еда этого телефона; у тренера в чужом дне её нет.
    const queued = (actingAs.get() ? [] : pending)
      .filter((p) => p.input.date === date)
      .map(pendingFoodAsEntry)
    return [...(query.data ?? []), ...queued]
  }, [query.data, pending, date])
  return {
    ...query,
    entries,
    offline,
    /** Есть что показать: с сервера, из кэша или без сети. */
    ready: !!query.data || offline,
  }
}
export const useFoodDays = () => useQuery(foodDaysQuery())
export const useFoods = () => useQuery(foodsQuery())
export const useNutritionGoal = () => useQuery(nutritionGoalQuery())

/** Для наград за еду. */
export const foodStatsQuery = () =>
  queryOptions({
    queryKey: foodStatsKey,
    queryFn: () => api.get<FoodStats>('/nutrition/stats'),
  })

export const useFoodStats = () => useQuery(foodStatsQuery())

/** Вес тела по дням, старые сверху. */
export const weightsQuery = () =>
  queryOptions({
    queryKey: weightsKey,
    queryFn: () => api.get<BodyWeight[]>('/nutrition/weights'),
  })

export const useWeights = () => useQuery(weightsQuery())
