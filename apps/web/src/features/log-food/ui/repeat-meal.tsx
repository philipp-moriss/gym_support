import { Repeat2 } from 'lucide-react'
import { useState } from 'react'
import {
  entryTotal,
  sumMacros,
  type FoodEntry,
  type MealKind,
} from '@/entities/food'
import { haptic } from '@/shared/lib'
import { useAddFood } from '../model/mutations'

/**
 * «Как вчера»: пустой приём одним тапом заполняется тем, что было в этот
 * приём накануне, — те же продукты и граммы. Без сети уходит в очередь.
 */
export function RepeatMeal({
  date,
  meal,
  from,
  onDone,
}: {
  date: string
  meal: MealKind
  /** Записи этого приёма за прошлый день. */
  from: FoodEntry[]
  onDone?: () => void
}) {
  const add = useAddFood().mutate
  const [sent, setSent] = useState(false)
  const kcal = Math.round(sumMacros(from.map(entryTotal)).kcal)
  const names = from.map((e) => e.name).join(', ')

  return (
    <button
      type="button"
      disabled={sent}
      title={names}
      aria-label={`Как вчера: ${names}, ${kcal} ккал`}
      onClick={() => {
        haptic('success')
        setSent(true)
        for (const e of from)
          add({
            date,
            meal,
            name: e.name,
            grams: e.grams,
            kcal: e.kcal,
            protein: e.protein,
            fat: e.fat,
            carbs: e.carbs,
          })
        onDone?.()
      }}
      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 border-accent px-3 text-xs font-bold transition-colors hover:bg-accent/25 disabled:opacity-50"
    >
      <Repeat2 className="size-3.5" />
      как вчера · {kcal}
    </button>
  )
}
