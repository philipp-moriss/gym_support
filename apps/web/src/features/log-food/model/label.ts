import { useMutation } from '@tanstack/react-query'
import type { Macros } from '@/entities/food'
import { api } from '@/shared/api'
import type { PhotoInput } from '@/shared/lib'

/** Ответ `POST /food-photo/label`: таблица с этикетки, пересчитанная на 100 г. */
export interface NutritionLabel {
  name: string
  /** null — таблицу не разглядели, причина в `note` */
  per100: Macros | null
  /** На сколько граммов были цифры на этикетке: 100 — уже на 100 г */
  basis: number | null
  /** Вес или объём упаковки, если указан */
  portion: number | null
  /** Что прочитано: «Chất đạm 3,2 g → белки 3,2 г» */
  read: string[]
  note: string
  /** Сколько фото ещё можно сегодня (общий лимит) */
  left: number
}

/** КБЖУ с фото этикетки на любом языке. Ничего не сохраняет. */
export function useNutritionLabel() {
  return useMutation({
    mutationFn: (input: PhotoInput & { name?: string }) =>
      api.post<NutritionLabel>('/food-photo/label', input),
  })
}
