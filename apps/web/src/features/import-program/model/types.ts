import type { Muscle, Unit } from '@/entities/program'

/** Упражнение из разбора — в формате сервера (`/program/import/parse`). */
export interface ImportedExercise {
  name: string
  short: string
  muscle: Muscle
  unit: Unit
  perSide: boolean
  /** null — свой вес или противовес: растут повторы */
  weight: number | null
  sets: number
  repsMin: number
  repsMax: number
  tips: string[]
  alternative?: ImportedExercise | null
}

export interface ImportedWorkout {
  title: string
  exercises: ImportedExercise[]
}

export interface ImportDraft {
  workouts: ImportedWorkout[]
  unparsed: string[]
  dropped: number
  /** Сколько разборов ещё можно сегодня */
  left: number
}
