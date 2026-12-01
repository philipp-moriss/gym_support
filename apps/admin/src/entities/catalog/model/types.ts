/** Копия ключей бэкенда (program/program.types.ts). Подписи — как в web. */
export const MUSCLES = [
  { id: 'chest', label: 'Грудь' },
  { id: 'back', label: 'Спина' },
  { id: 'shoulders', label: 'Плечи' },
  { id: 'arms', label: 'Руки' },
  { id: 'legs', label: 'Ноги' },
  { id: 'glutes', label: 'Ягодицы' },
  { id: 'core', label: 'Кор' },
  { id: 'posture', label: 'Осанка' },
  { id: 'mobility', label: 'Растяжка' },
  { id: 'cardio', label: 'Кардио' },
] as const
export type Muscle = (typeof MUSCLES)[number]['id']

export const UNITS = [
  { id: 'reps', label: 'Повторы' },
  { id: 'sec', label: 'Секунды' },
  { id: 'min', label: 'Минуты' },
] as const
export type Unit = (typeof UNITS)[number]['id']

export const muscleLabel = (m: string) =>
  MUSCLES.find((x) => x.id === m)?.label ?? m

export interface CatalogFields {
  name: string
  short: string
  aliases: string[]
  muscle: Muscle
  unit: Unit
  perSide: boolean
  weighted: boolean
  step: number
  targetSets: number
  repsMin: number
  repsMax: number
  tips: string[]
  howTo: string[]
  hidden: boolean
  position: number
}

/** Ответ `GET /api/admin/catalog`. */
export interface CatalogItem extends CatalogFields {
  id: string
  slug: string | null
  /** Только показываем: пути к фото из стартового каталога */
  images: string[]
  createdAt: string
  updatedAt: string
}
