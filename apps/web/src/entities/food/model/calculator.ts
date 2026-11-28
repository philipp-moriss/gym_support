import type { Activity, Aim, Macros, NutritionProfile } from './types'

/** Коэффициенты активности к обмену в покое (стандартная шкала 1,2–1,9). */
export const ACTIVITIES: {
  key: Activity
  label: string
  hint: string
  factor: number
}[] = [
  {
    key: 'sedentary',
    label: 'Почти не двигаюсь',
    hint: 'Сидячая работа, тренировок нет',
    factor: 1.2,
  },
  {
    key: 'light',
    label: '1–3 тренировки в неделю',
    hint: 'Или много хожу пешком',
    factor: 1.375,
  },
  {
    key: 'moderate',
    label: '3–5 тренировок в неделю',
    hint: 'Самый частый вариант',
    factor: 1.55,
  },
  {
    key: 'high',
    label: '6–7 тренировок в неделю',
    hint: 'Или физическая работа',
    factor: 1.725,
  },
  {
    key: 'extreme',
    label: 'Два раза в день',
    hint: 'Или тяжёлый труд плюс тренировки',
    factor: 1.9,
  },
]

/** Похудение — дефицит 20%, набор — профицит 10%: темп без потери мышц. */
export const AIMS: {
  key: Aim
  label: string
  hint: string
  factor: number
  /** Белок, г на кг: на дефиците больше, чтобы сохранить мышцы. */
  proteinPerKg: number
}[] = [
  {
    key: 'lose',
    label: 'Похудеть',
    hint: '−20% калорий, около 0,5–0,8 кг в неделю',
    factor: 0.8,
    proteinPerKg: 2,
  },
  {
    key: 'keep',
    label: 'Держать вес',
    hint: 'Есть столько, сколько тратишь',
    factor: 1,
    proteinPerKg: 1.6,
  },
  {
    key: 'gain',
    label: 'Набрать массу',
    hint: '+10% калорий, рост без лишнего жира',
    factor: 1.1,
    proteinPerKg: 1.8,
  },
]

/**
 * Обмен в покое по Миффлину — Сан Жеору: из простых формул самая точная
 * для обычных людей (обзор Frankenfield, 2005).
 */
export const bmr = (p: NutritionProfile) =>
  10 * p.weightKg +
  6.25 * p.heightCm -
  5 * p.age +
  (p.sex === 'male' ? 5 : -161)

const round10 = (n: number) => Math.round(n / 10) * 10

export interface GoalCalculation extends Macros {
  bmr: number
  tdee: number
}

/**
 * Норма на день: обмен × активность × цель, но не ниже обмена в покое.
 * Белок — на кг веса (при ИМТ > 30 — на вес при ИМТ 25, иначе выходит
 * лишнее), жиры — 25% калорий, но не меньше 0,7 г/кг, углеводы — остальное.
 */
export function calcGoal(p: NutritionProfile): GoalCalculation {
  const base = bmr(p)
  const activity = ACTIVITIES.find((a) => a.key === p.activity)!
  const aim = AIMS.find((a) => a.key === p.aim)!
  const tdee = base * activity.factor
  const kcal = round10(Math.max(tdee * aim.factor, base))
  const m = p.heightCm / 100
  const proteinWeight = Math.min(p.weightKg, 25 * m * m)
  const protein = Math.round(proteinWeight * aim.proteinPerKg)
  const fat = Math.round(Math.max((kcal * 0.25) / 9, p.weightKg * 0.7))
  const carbs = Math.max(Math.round((kcal - protein * 4 - fat * 9) / 4), 0)
  return {
    kcal,
    protein,
    fat,
    carbs,
    bmr: Math.round(base),
    tdee: Math.round(tdee),
  }
}
