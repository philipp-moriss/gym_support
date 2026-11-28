import { unitShort } from '@/entities/program'
import { num } from '@/shared/lib'
import type { ImportedExercise } from './types'

/** «30 кг · 2 × 12 · на сторону», «свой вес · 4 × 12» */
export function loadText(e: ImportedExercise) {
  const reps =
    e.repsMin === e.repsMax ? `${e.repsMin}` : `${e.repsMin}–${e.repsMax}`
  const unit = e.unit === 'reps' ? '' : ` ${unitShort[e.unit]}`
  return [
    e.weight === null ? 'свой вес' : `${num(e.weight)} кг`,
    `${e.sets} × ${reps}${unit}`,
    e.perSide && 'на сторону',
  ]
    .filter(Boolean)
    .join(' · ')
}

export const exerciseCount = (workouts: { exercises: ImportedExercise[] }[]) =>
  workouts.reduce(
    (s, w) =>
      s + w.exercises.reduce((n, e) => n + 1 + (e.alternative ? 1 : 0), 0),
    0,
  )
