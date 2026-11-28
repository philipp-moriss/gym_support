import { X } from 'lucide-react'
import { useState } from 'react'
import {
  bju,
  eaten,
  MEALS,
  type FoodOption,
  type MealKind,
} from '@/entities/food'
import { cn, haptic } from '@/shared/lib'
import { Button } from '@/shared/ui'
import { parseNum } from '../model/parse'

/**
 * Сколько съел: граммы уже подставлены (как в прошлый раз или порция с
 * упаковки), приём — текущий по времени, так что обычно хватает «Добавить».
 * Итог — прямо на кнопке.
 */
export function GramsPicker({
  food,
  meal: initialMeal,
  onAdd,
  onCancel,
}: {
  food: FoodOption
  /** Приём по умолчанию — текущий по времени. */
  meal: MealKind
  onAdd: (grams: number, meal: MealKind) => void
  onCancel: () => void
}) {
  const [meal, setMeal] = useState(initialMeal)
  const [value, setValue] = useState(() =>
    food.grams ? String(food.grams) : '',
  )
  const grams = Math.round(parseNum(value))
  const ok = Number.isFinite(grams) && grams > 0 && grams <= 5000
  const total = eaten(food, ok ? grams : 0)
  // Отдельной строкой под полем: 20 / 50 / 100 / 200 г и порция с упаковки.
  const quick = [
    ...[20, 50, 100, 200]
      .filter((g) => g !== food.portion)
      .map((g) => ({ grams: g, label: `${g}` })),
    ...(food.portion ? [{ grams: food.portion, label: 'порция' }] : []),
  ]
  const add = () => {
    if (!ok) return
    haptic()
    onAdd(grams, meal)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 text-lg leading-tight font-bold">
            {food.name}
          </span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {Math.round(food.kcal)} ккал · Б/Ж/У {bju(food)} на 100 г
          </span>
        </div>
        <button
          type="button"
          aria-label="Закрыть"
          onClick={onCancel}
          className="-mt-1 -mr-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <label className="flex h-12 w-28 shrink-0 items-center rounded-md border-2 border-input px-3 transition-[border-color,box-shadow] focus-within:border-ink focus-within:ring-4 focus-within:ring-ring/20">
            <input
              inputMode="numeric"
              enterKeyHint="done"
              aria-label="Граммы"
              value={value}
              maxLength={5}
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- граммы сразу под палец после выбора продукта
              autoFocus
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => e.key === 'Enter' && add()}
              onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
              className="w-full min-w-0 bg-transparent font-mono text-xl font-bold tabular-nums outline-none"
            />
            <span className="text-muted-foreground">г</span>
          </label>
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            Б/Ж/У {bju(total)}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {quick.map((q) => (
            <button
              key={q.label}
              type="button"
              aria-pressed={grams === q.grams}
              aria-label={`${q.grams} г`}
              onClick={() => {
                haptic()
                setValue(String(q.grams))
              }}
              className={cn(
                'h-9 min-w-12 cursor-pointer rounded-full border-2 px-3 font-mono text-sm font-bold whitespace-nowrap tabular-nums transition-colors',
                grams === q.grams
                  ? 'border-ink bg-ink text-ink-foreground'
                  : 'border-input hover:border-ink',
              )}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label="Приём пищи"
        className="grid grid-cols-3 rounded-full bg-muted p-1"
      >
        {MEALS.map((m) => (
          <button
            key={m.key}
            type="button"
            role="radio"
            aria-checked={meal === m.key}
            onClick={() => {
              haptic()
              setMeal(m.key)
            }}
            className={cn(
              'h-8 cursor-pointer rounded-full text-sm font-bold transition-colors',
              meal === m.key
                ? 'bg-card text-card-foreground'
                : 'text-muted-foreground',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <Button variant="ink" disabled={!ok} onClick={add}>
        Добавить
        {ok && (
          <span className="font-mono font-normal opacity-80 tabular-nums">
            · {Math.round(total.kcal)} ккал
          </span>
        )}
      </Button>
    </div>
  )
}
