import type { Entry } from './types'

/** Новые сверху: по дате, затем по порядку добавления. */
export function sortEntries<T extends Pick<Entry, 'date' | 'createdAt'>>(
  entries: T[],
) {
  return entries.toSorted(
    (a, b) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  )
}

/** Поднятый вес: подходы × повторы × кг (или сумма по подходам — повторы × их вес). */
export function volume(
  e: Pick<Entry, 'sets' | 'reps' | 'weight' | 'setReps' | 'setWeights'>,
) {
  if (e.setReps?.length && e.setWeights?.length)
    return e.setReps.reduce(
      (s, r, i) => s + r * (e.setWeights![i] ?? e.weight),
      0,
    )
  const reps = e.setReps?.length
    ? e.setReps.reduce((s, r) => s + r, 0)
    : e.sets * e.reps
  return reps * e.weight
}

/** «12 · 12 · 10» или «3 × 12» — как записаны подходы. */
export const repsText = (e: Pick<Entry, 'sets' | 'reps' | 'setReps'>) =>
  e.setReps?.length ? e.setReps.join(' · ') : `${e.sets} × ${e.reps}`

/** Вес менялся по подходам — у каждого подхода свой вес. */
export const hasSetWeights = (e: Pick<Entry, 'setReps' | 'setWeights'>) =>
  !!e.setReps?.length && !!e.setWeights?.length

/** «40×12 · 45×10 · 47,5×8» — подходы с весом каждого (если вес менялся). */
export const setsWeightsText = (
  e: Pick<Entry, 'setReps' | 'setWeights' | 'weight'>,
) =>
  (e.setReps ?? [])
    .map(
      (r, i) =>
        `${String(e.setWeights?.[i] ?? e.weight).replace('.', ',')}×${r}`,
    )
    .join(' · ')

/** Записи, которые учитывает автоподстройка: всё после последнего сброса. */
export function adaptiveEntries(entries: Entry[], resetAt: string | null) {
  return resetAt ? entries.filter((e) => e.date >= resetAt) : entries
}

/** Подход: вес (кг, 0 — без веса) и повторы. */
export interface SetDone {
  weight: number
  reps: number
}

/**
 * Поля записи из подходов — как их считает сервер: число подходов, средние
 * повторы, weight — самый тяжёлый подход; одинаковый вес — без разбивки.
 */
export function entrySets(sets: SetDone[]) {
  if (sets.length === 0) throw new Error('entrySets: нет подходов')
  const weights = sets.map((s) => Math.round(s.weight * 100) / 100)
  const top = Math.max(...weights)
  return {
    weight: top,
    sets: sets.length,
    reps: Math.round(sets.reduce((a, s) => a + s.reps, 0) / sets.length),
    setReps: sets.map((s) => s.reps),
    setWeights: weights.every((w) => w === top) ? null : weights,
  }
}

/** Подходы записи списком: «3 × 12 · 40 кг» → три подхода по 40 × 12. */
export const setsOfEntry = (
  e: Pick<Entry, 'sets' | 'reps' | 'weight' | 'setReps' | 'setWeights'>,
): SetDone[] =>
  (e.setReps?.length
    ? e.setReps
    : Array.from({ length: Math.max(1, e.sets) }, () => e.reps)
  ).map((reps, i) => ({ reps, weight: e.setWeights?.[i] ?? e.weight }))
