import type { NutritionProfile, Sex } from '@/entities/food'
import { parseNum } from './parse'

/** Анкета калькулятора, пока её заполняют: числа — строками из полей. */
export type Draft = {
  sex: Sex | null
  age: string
  heightCm: string
  weightKg: string
  activity: NutritionProfile['activity'] | null
  aim: NutritionProfile['aim'] | null
}

/** Вес — последнее взвешивание, если есть: оно свежее анкеты. */
export const draftFrom = (
  p: NutritionProfile | null | undefined,
  lastKg?: number,
): Draft => ({
  sex: p?.sex ?? null,
  age: p ? String(p.age) : '',
  heightCm: p ? String(p.heightCm) : '',
  weightKg:
    (lastKg ?? p?.weightKg) !== undefined
      ? String(lastKg ?? p!.weightKg).replace('.', ',')
      : '',
  activity: p?.activity ?? null,
  aim: p?.aim ?? null,
})

/** Анкета целиком или `null`, если чего-то не хватает / вне границ. */
export function toProfile(d: Draft): NutritionProfile | null {
  const age = Math.round(parseNum(d.age))
  const heightCm = Math.round(parseNum(d.heightCm))
  const weightKg = Math.round(parseNum(d.weightKg) * 10) / 10
  if (!d.sex || !d.activity || !d.aim) return null
  if (!(age >= 14 && age <= 100)) return null
  if (!(heightCm >= 120 && heightCm <= 230)) return null
  if (!(weightKg >= 30 && weightKg <= 300)) return null
  return {
    sex: d.sex,
    age,
    heightCm,
    weightKg,
    activity: d.activity,
    aim: d.aim,
  }
}
