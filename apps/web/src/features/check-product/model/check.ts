import { useMutation } from '@tanstack/react-query'
import type { Macros } from '@/entities/food'
import { api } from '@/shared/api'
import type { PhotoInput } from '@/shared/lib'

/** Продукт с фото: оценка 1–5, главное, плюсы и минусы. */
export interface CheckedProduct {
  name: string
  /** 5 — отличный выбор, 3 — нормально иногда, 1 — лучше не брать */
  score: number
  verdict: string
  pros: string[]
  cons: string[]
  /** Состав на 100 г, если его видно или можно оценить */
  per100: Macros | null
}

/** Ответ `POST /food-photo/check`. */
export interface ProductCheck {
  title: string
  products: CheckedProduct[]
  /** Индекс лучшего, если продуктов несколько */
  best: number | null
  /** Ответ на заметку-вопрос */
  answer: string
  note: string
  /** Сколько фото ещё можно разобрать сегодня (общий лимит с едой по фото) */
  left: number
}

/** Разбор продукта по фото: ничего не сохраняет. */
export function useProductCheck() {
  return useMutation({
    mutationFn: (input: PhotoInput & { note?: string }) =>
      api.post<ProductCheck>('/food-photo/check', input),
  })
}
