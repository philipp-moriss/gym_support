import type { ExerciseInput, Muscle, Unit } from './types'

/** Упражнение каталога (`GET /exercise-catalog`), копия ответа бэкенда. */
export interface CatalogExercise {
  id: string
  slug: string | null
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
  images: string[]
  howTo: string[]
}

/**
 * Заготовка для формы упражнения. С весом — режим рабочего веса с base 0:
 * в форме base === null значит «план по неделям», а вес впишет пользователь.
 * Без веса — 4 одинаковые недели.
 */
export function catalogToInput(c: CatalogExercise): ExerciseInput {
  const common = {
    name: c.name,
    short: c.short,
    muscle: c.muscle,
    group: 'main' as const,
    unit: c.unit,
    perSide: c.perSide,
    targetSets: c.targetSets,
    repsMin: c.repsMin,
    repsMax: c.repsMax,
    alternativeOf: null,
    tips: [...c.tips],
    images: [...c.images],
    howTo: [...c.howTo],
    workouts: [],
    days: [],
  }
  if (c.weighted) return { ...common, base: 0, step: c.step, weeks: null }
  return {
    ...common,
    base: null,
    step: 0,
    weeks: Array.from({ length: 4 }, () => ({
      sets: c.targetSets,
      reps: c.repsMin,
      ...(c.repsMax > c.repsMin ? { repsMax: c.repsMax } : {}),
    })),
  }
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')

/** Поиск по названию, короткому названию и синонимам; все слова запроса должны найтись. */
export function searchCatalog(
  list: CatalogExercise[],
  query: string,
  muscle: Muscle | null,
): CatalogExercise[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  return list.filter((c) => {
    if (muscle && c.muscle !== muscle) return false
    const hay = norm([c.name, c.short, ...c.aliases].join(' '))
    return words.every((w) => hay.includes(w))
  })
}
