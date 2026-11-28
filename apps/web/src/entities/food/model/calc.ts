import type { FoodEntry, FoodOption, Foods, Macros, MealKind } from './types'

export const ZERO: Macros = { kcal: 0, protein: 0, fat: 0, carbs: 0 }

/** Сколько съедено по записи: состав на 100 г × граммы. */
export const eaten = (m: Macros, grams: number): Macros => ({
  kcal: (m.kcal * grams) / 100,
  protein: (m.protein * grams) / 100,
  fat: (m.fat * grams) / 100,
  carbs: (m.carbs * grams) / 100,
})

export const sumMacros = (list: Macros[]): Macros =>
  list.reduce(
    (a, m) => ({
      kcal: a.kcal + m.kcal,
      protein: a.protein + m.protein,
      fat: a.fat + m.fat,
      carbs: a.carbs + m.carbs,
    }),
    ZERO,
  )

export const entryTotal = (e: FoodEntry) => eaten(e, e.grams)

/** Б/Ж/У целыми: «35 / 8 / 40». */
export const bju = (m: Macros) =>
  [m.protein, m.fat, m.carbs].map((n) => Math.round(n)).join(' / ')

export const MEALS: { key: MealKind; label: string }[] = [
  { key: 'breakfast', label: 'Завтрак' },
  { key: 'lunch', label: 'Обед' },
  { key: 'dinner', label: 'Ужин' },
]

/** По часам: до 11 — завтрак, до 16 — обед, дальше (и ночью) — ужин. */
export function mealAt(date: Date): MealKind {
  const h = date.getHours()
  if (h >= 5 && h < 11) return 'breakfast'
  if (h >= 11 && h < 16) return 'lunch'
  return 'dinner'
}

/** Приём записи: выбранный при записи, у старых — по времени записи. */
export const mealOf = (e: FoodEntry): MealKind =>
  e.meal ?? mealAt(new Date(e.createdAt))

export interface MealGroup {
  key: MealKind
  label: string
  entries: FoodEntry[]
}

/** Записи дня по приёмам, всегда в порядке завтрак → обед → ужин. */
export const groupByMeal = (entries: FoodEntry[]): MealGroup[] =>
  MEALS.map((m) => ({
    ...m,
    entries: entries.filter((e) => mealOf(e) === m.key),
  }))

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim()

/**
 * Все варианты в порядке приоритета: недавние, свои, справочник.
 * Одно название — один вариант (недавний важнее: там твои граммы).
 */
export function foodOptions(foods: Foods): FoodOption[] {
  const seen = new Set<string>()
  const out: FoodOption[] = []
  const push = (o: FoodOption) => {
    const key = norm(o.name)
    if (seen.has(key)) return
    seen.add(key)
    out.push(o)
  }
  const portionOf = new Map(foods.base.map((b) => [norm(b.name), b.portion]))
  for (const r of foods.recent)
    push({
      ...r,
      source: 'recent',
      grams: r.grams,
      portion: portionOf.get(norm(r.name)) ?? null,
    })
  for (const p of foods.own)
    push({ ...p, source: 'own', grams: null, portion: null })
  for (const b of foods.base)
    push({ ...b, source: 'base', grams: b.portion, portion: b.portion })
  return out
}

/**
 * Поиск по началу слов: «греч отв» найдёт «Гречка отварная», «кур гр» —
 * «Куриная грудка». Порядок приоритета сохраняется, совпадение с начала
 * названия — выше.
 */
export function searchFoods(options: FoodOption[], query: string, limit = 12) {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const scored: { o: FoodOption; rank: number }[] = []
  options.forEach((o, i) => {
    const name = norm(o.name)
    const parts = name.split(/[\s,()-]+/)
    const hit = words.every((w) => parts.some((p) => p.startsWith(w)))
    if (!hit) return
    scored.push({ o, rank: (name.startsWith(words[0]) ? 0 : 1) * 10_000 + i })
  })
  return scored
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((s) => s.o)
}
