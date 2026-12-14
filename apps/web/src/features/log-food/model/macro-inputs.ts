import { useState } from 'react'
import type { Macros } from '@/entities/food'
import { parseNum } from './parse'

/** Ккал по БЖУ: 4 / 9 / 4 ккал на грамм. */
export const kcalFromMacros = (protein: number, fat: number, carbs: number) =>
  protein * 4 + fat * 9 + carbs * 4

const show = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

/**
 * Поля БЖУ и ккал. Ккал считаются сами из БЖУ, пока их не поправили руками;
 * `resetKcal` возвращает автоподсчёт. Стартовые ккал, которые не сходятся
 * с БЖУ, считаются своими.
 */
export function useMacroInputs(initial?: Macros | null) {
  const [v, setV] = useState({
    protein: initial ? show(initial.protein) : '',
    fat: initial ? show(initial.fat) : '',
    carbs: initial ? show(initial.carbs) : '',
  })
  const [manualKcal, setManualKcal] = useState<string | null>(() => {
    if (!initial) return null
    const auto = kcalFromMacros(initial.protein, initial.fat, initial.carbs)
    // Пара ккал разницы — это округление граммов, а не своё значение.
    return Math.abs(auto - initial.kcal) <= 10 ? null : show(initial.kcal)
  })

  const protein = parseNum(v.protein || '0')
  const fat = parseNum(v.fat || '0')
  const carbs = parseNum(v.carbs || '0')
  const auto = kcalFromMacros(protein, fat, carbs)
  const kcal = manualKcal != null ? parseNum(manualKcal) : auto
  const anyMacro = Boolean(v.protein || v.fat || v.carbs)

  return {
    text: {
      ...v,
      kcal: manualKcal ?? (anyMacro ? String(Math.round(auto)) : ''),
    },
    values: { kcal, protein, fat, carbs },
    autoKcal: manualKcal == null,
    set: (key: 'protein' | 'fat' | 'carbs', value: string) =>
      setV((cur) => ({ ...cur, [key]: value })),
    /** Заполнить всё разом (с этикетки); ккал — как со стартовыми. */
    fill: (m: Macros) => {
      setV({ protein: show(m.protein), fat: show(m.fat), carbs: show(m.carbs) })
      const auto = kcalFromMacros(m.protein, m.fat, m.carbs)
      setManualKcal(Math.abs(auto - m.kcal) <= 10 ? null : show(m.kcal))
    },
    /** Пустое поле ккал — снова автоподсчёт. */
    setKcal: (value: string) => setManualKcal(value === '' ? null : value),
    resetKcal: () => setManualKcal(null),
  }
}
