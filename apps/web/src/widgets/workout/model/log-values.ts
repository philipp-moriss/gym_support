import type { Draft, EntryInput } from '@/entities/entry'
import type { Exercise } from '@/entities/program'

/** Что карточка отдаёт в запись дневника. */
export type LogValues = Pick<
  EntryInput,
  'weight' | 'sets' | 'reps' | 'setReps' | 'pain' | 'effort' | 'notes'
>

/**
 * «Как далось?» → сложность 0–10. Пороги — entities/program/model/progression.ts
 * (с рабочим весом) и HARD_MIN = 8 в entities/entry (план по неделям):
 * 4 ≤ EASY_EFFORT — добираем по 2 повтора; 7 — тяжело, но вес растёт на обоих
 * путях (< HARD_MIN, ≤ PROGRESS_MAX_EFFORT); 10 ≥ HARD_EFFORT — повторяем
 * нагрузку, дважды подряд без роста — разгрузка.
 */
export const EFFORT_ANSWERS = [
  { label: 'Легко', effort: 4 },
  { label: 'Норм', effort: 6 },
  { label: 'Тяжело', effort: 7 },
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
  // Иначе в API уйдёт reps: NaN.
  if (done.length === 0)
    throw new Error('entryFromSets: нет отмеченных подходов')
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
