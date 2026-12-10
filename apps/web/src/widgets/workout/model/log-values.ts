import { entrySets, type Draft, type EntryInput } from '@/entities/entry'
import type { Exercise } from '@/entities/program'

/** Что карточка отдаёт в запись дневника. */
export type LogValues = Pick<
  EntryInput,
  | 'weight'
  | 'sets'
  | 'reps'
  | 'setReps'
  | 'setWeights'
  | 'pain'
  | 'effort'
  | 'notes'
>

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
  const weights = values.setsDoneWeights ?? []
  return {
    ...entrySets(
      done.map((reps, i) => ({
        reps,
        // Подход без своего веса (старый черновик) — с весом карточки.
        weight: ex.step > 0 ? (weights[i] ?? values.weight) : 0,
      })),
    ),
    pain: 0,
    effort,
    notes: values.notes.trim(),
  }
}
