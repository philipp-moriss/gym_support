/** Копия бэкенда (journal, Swagger: тег journal, /journal/activities). */
export type ActivityKind = 'swim' | 'bike' | 'pilates' | 'dive'

export const ACTIVITY_KINDS: ActivityKind[] = [
  'swim',
  'bike',
  'pilates',
  'dive',
]

/** Виды без дистанции: записываем только время. */
export const TIMED_KINDS: ActivityKind[] = ['pilates', 'dive']

export interface Activity {
  id: string
  createdAt: string
  /** YYYY-MM-DD */
  date: string
  kind: ActivityKind
  /** Бассейн: длина дорожки, м */
  poolLength: number | null
  /** Бассейн: сколько раз проплыл дорожку */
  laps: number | null
  /** м; у бассейна — poolLength × laps; у пилатеса и дайвинга — null */
  distanceM: number | null
  /** Дайвинг: максимальная глубина, м; у остальных — null */
  maxDepthM: number | null
  durationSec: number
  notes: string
}

export interface ActivityInput {
  date: string
  kind: ActivityKind
  poolLength?: number
  laps?: number
  /** Только велик */
  distanceM?: number
  /** Только дайвинг; null в правке — стереть */
  maxDepthM?: number | null
  durationSec: number
  notes?: string
}

/** Правка: вид не меняется. */
export type ActivityPatch = Partial<Omit<ActivityInput, 'kind'>>

export const ACTIVITY_LABEL: Record<ActivityKind, string> = {
  swim: 'Бассейн',
  bike: 'Велосипед',
  pilates: 'Пилатес',
  dive: 'Дайвинг',
}
