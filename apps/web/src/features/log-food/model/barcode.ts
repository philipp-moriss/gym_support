import { useMutation } from '@tanstack/react-query'
import type { FoodOption, Macros } from '@/entities/food'
import { api } from '@/shared/api'

/** Продукт по штрихкоду, состав на 100 г. */
export interface BarcodeProduct extends Macros {
  code: string
  name: string
  portion: number | null
  source: 'off' | 'user'
}

export interface BarcodeLookup {
  product: BarcodeProduct | null
  /** Нашли только название — подставим в форму состава. */
  name: string | null
}

export const barcodeOption = (p: BarcodeProduct): FoodOption => ({
  name: p.name,
  kcal: p.kcal,
  protein: p.protein,
  fat: p.fat,
  carbs: p.carbs,
  source: 'barcode',
  grams: p.portion,
  portion: p.portion,
})

/** Штрихкод → продукт: своя база, затем Open Food Facts (на сервере). */
export function useBarcodeLookup() {
  return useMutation({
    mutationFn: (code: string) =>
      api.get<BarcodeLookup>(`/nutrition/barcode/${code}`),
  })
}

/** Состав с этикетки для неизвестного кода: пополняет общую базу. */
export function useAddBarcode() {
  return useMutation({
    mutationFn: (
      p: Macros & { code: string; name: string; portion?: number },
    ) => api.post<{ product: BarcodeProduct }>('/nutrition/barcode', p),
  })
}
