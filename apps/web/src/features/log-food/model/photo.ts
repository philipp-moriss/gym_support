import { useMutation } from '@tanstack/react-query'
import type { Macros } from '@/entities/food'
import { api } from '@/shared/api'
import type { PhotoInput } from '@/shared/lib'

/** Блюдо с фото: граммы на фото и состав на 100 г. */
export interface PhotoFood extends Macros {
  name: string
  grams: number
}

/** Ответ `POST /food-photo`. */
export interface FoodPhotoResult {
  title: string
  items: PhotoFood[]
  note: string
  /** Сколько фото ещё можно разобрать сегодня */
  left: number
}

/** Разбор фото еды: ничего не сохраняет, записи добавляет карточка после правки. */
export function useFoodPhoto() {
  return useMutation({
    mutationFn: (input: PhotoInput & { hint?: string }) =>
      api.post<FoodPhotoResult>('/food-photo', input),
  })
}
