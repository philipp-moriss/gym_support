import type { Draft, EntryInput } from '@/entities/entry'
import type { Exercise } from '@/entities/program'

/** Что карточка отдаёт в запись дневника. */
export type LogValues = Pick<
  EntryInput,
  'weight' | 'sets' | 'reps' | 'setReps' | 'pain' | 'effort' | 'notes'
>

/**
 * «Как далось?» → сложность 0–10 для прогрессии
 * (entities/program/model/progression.ts):
 * 4 ≤ EASY_EFFORT — добираем по 2 повтора; 8 ≤ PROGRESS_MAX_EFFORT — вес ещё
 * растёт; 10 ≥ HARD_EFFORT — дважды подряд повторяем нагрузку.
 */
export const EFFORT_ANSWERS = [
  { label: 'Легко', effort: 4 },
  { label: 'Норм', effort: 6 },
  { label: 'Тяжело', effort: 8 },
  { label: 'До отказа', effort: 10 },
] as const

/**
 * Запись из отмеченных подходов (их должно быть больше нуля). Боль — 0:
 * её спрашивает «Завершить тренировку» сразу для всех записей дня.
 */
export function entryFromSets(
  ex: Pick<Exercise, 'step'>,
  values: Draft,
  effort: number | null,
): LogValues {
  const done = values.setsDone ?? []
  return {
    weight: ex.step > 0 ? values.weight : 0,
    sets: done.length,
    reps: Math.round(done.reduce((a, r) => a + r, 0) / done.length),
    setReps: done,
    pain: 0,
    effort,
    notes: values.notes.trim(),
  }
}
