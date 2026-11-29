import { Check, Repeat2 } from 'lucide-react'
import { useState } from 'react'
import {
  bju,
  entryTotal,
  MEALS,
  sumMacros,
  type FoodEntry,
  type MealKind,
} from '@/entities/food'
import { cn, haptic } from '@/shared/lib'
import { Button, Sheet } from '@/shared/ui'
import { useAddFood } from '../model/mutations'

/**
 * «Как вчера»: кнопка в пустом приёме открывает окно со всем, что было в
 * этот приём накануне, — всё уже отмечено. Сними лишнее (гречка была, а
 * котлеты сегодня нет) и добавь. Без сети уходит в очередь.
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
  const [open, setOpen] = useState(false)
  const kcal = Math.round(sumMacros(from.map(entryTotal)).kcal)

  return (
    <>
      <button
        type="button"
        aria-label={`Как вчера: ${from.map((e) => e.name).join(', ')}, ${kcal} ккал`}
        onClick={() => {
          haptic()
          setOpen(true)
        }}
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 border-accent px-3 text-xs font-bold transition-colors hover:bg-accent/25"
      >
        <Repeat2 className="size-3.5" />
        как вчера · {kcal}
      </button>
      {open && (
        <RepeatSheet
          date={date}
          meal={meal}
          from={from}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false)
            onDone?.()
          }}
        />
      )}
    </>
  )
}

function RepeatSheet({
  date,
  meal,
  from,
  onClose,
  onDone,
}: {
  date: string
  meal: MealKind
  from: FoodEntry[]
  onClose: () => void
  onDone: () => void
}) {
  const add = useAddFood().mutate
  // Всё отмечено сразу: чаще едят то же самое, снимают только лишнее.
  const [picked, setPicked] = useState(() => new Set(from.map((e) => e.id)))
  const chosen = from.filter((e) => picked.has(e.id))
  const kcal = Math.round(sumMacros(chosen.map(entryTotal)).kcal)
  const label = MEALS.find((m) => m.key === meal)!.label
  const toggle = (id: string) => {
    haptic()
    setPicked((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Sheet label={`${label} как вчера`} onClose={onClose}>
      <div className="flex flex-col gap-1">
        <span className="text-lg font-bold">{label} как вчера</span>
        <span className="text-sm text-muted-foreground">
          Сними то, чего сегодня не было, — остальное добавим. Граммы поправишь
          потом в записи.
        </span>
      </div>

      <ul className="-mx-1 flex max-h-[50vh] flex-col overflow-y-auto">
        {from.map((e) => {
          const on = picked.has(e.id)
          return (
            <li key={e.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(e.id)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-md px-1 py-2.5 text-left transition-colors hover:bg-muted"
              >
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors',
                    on ? 'border-ink bg-ink text-accent' : 'border-input',
                  )}
                >
                  {on && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span
                  className={cn(
                    'flex min-w-0 flex-1 flex-col',
                    !on && 'opacity-50',
                  )}
                >
                  <span className="leading-tight">{e.name}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {e.grams} г · {bju(entryTotal(e))}
                  </span>
                </span>
                <span
                  className={cn(
                    'shrink-0 font-mono font-bold tabular-nums',
                    !on && 'opacity-50',
                  )}
                >
                  {Math.round(entryTotal(e).kcal)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <Button
        variant="ink"
        disabled={!chosen.length}
        onClick={() => {
          haptic('success')
          for (const e of chosen)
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
          onDone()
        }}
      >
        {chosen.length
          ? `Добавить ${chosen.length} · ${kcal} ккал`
          : 'Ничего не выбрано'}
      </Button>
      <Button variant="ghost" onClick={onClose}>
        Отмена
      </Button>
    </Sheet>
  )
}
