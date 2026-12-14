import { useMutation } from '@tanstack/react-query'
import type { Macros } from '@/entities/food'
import { api } from '@/shared/api'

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

export interface PhotoInput {
  /** base64 без префикса data: */
  image: string
  mimeType: 'image/jpeg'
}

/** Длинная сторона: Gemini хватает, а запрос — ~150 КБ вместо 5 МБ с камеры. */
const MAX_SIDE = 1024

/** Фото с камеры → JPEG до 1024 px в base64. Поворот по EXIF браузер учитывает сам. */
export async function compressPhoto(file: Blob): Promise<PhotoInput> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const url = canvas.toDataURL('image/jpeg', 0.82)
  return { image: url.slice(url.indexOf(',') + 1), mimeType: 'image/jpeg' }
}

/** Разбор фото еды: ничего не сохраняет, записи добавляет карточка после правки. */
export function useFoodPhoto() {
  return useMutation({
    mutationFn: (input: PhotoInput & { hint?: string }) =>
      api.post<FoodPhotoResult>('/food-photo', input),
  })
}
