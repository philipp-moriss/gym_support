/** Откуда запись: Open Food Facts или внёс пользователь (кто — не показываем). */
export type BarcodeSource = 'off' | 'user'

export interface BarcodeFields {
  name: string
  /** На 100 г */
  kcal: number
  protein: number
  fat: number
  carbs: number
  /** Вес порции или упаковки, г */
  portion: number | null
}

export interface BarcodeItem extends BarcodeFields {
  code: string
  source: BarcodeSource
  createdAt: string
  updatedAt: string
}

export interface BarcodePage {
  items: BarcodeItem[]
  total: number
  counts: { all: number; off: number; user: number }
}

export const SOURCE_LABEL: Record<BarcodeSource, string> = {
  off: 'Open Food Facts',
  user: 'от пользователя',
}
