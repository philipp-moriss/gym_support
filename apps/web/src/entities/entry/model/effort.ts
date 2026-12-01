/** Старый формат «как пошло» — встречается в ранних записях и Excel-файлах. */
export type Feel = 'easy' | 'ok' | 'hard'

/** «Легко / норм / тяжело» из ранних версий → сложность 0–10. */
export const legacyEffort: Record<Feel, number> = { easy: 3, ok: 5, hard: 9 }

/** Пороги сложности: до 4 — легко, от 8 — тяжело. */
export const EASY_MAX = 4
export const HARD_MIN = 8

/** Порог боли в спине: 4 и выше — снижаем нагрузку. */
export const PAIN_LIMIT = 4

export function effortLabel(n: number) {
  if (n <= 2) return 'очень легко'
  if (n <= EASY_MAX) return 'легко'
  if (n < HARD_MIN) return 'норм'
  if (n < 10) return 'тяжело'
  return 'на пределе'
}

/**
 * «Как далось?» → сложность 0–10. Пороги — entities/program/model/progression.ts
 * (с рабочим весом) и HARD_MIN = 8 выше (план по неделям):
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

export type EffortAnswer = (typeof EFFORT_ANSWERS)[number]

/** Ответ, ближайший к сложности: у старых записей она числом со слайдера. */
export function effortAnswer(effort: number): EffortAnswer {
  return EFFORT_ANSWERS.reduce((best, a) =>
    Math.abs(a.effort - effort) < Math.abs(best.effort - effort) ? a : best,
  )
}
