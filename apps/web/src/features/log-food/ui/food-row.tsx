import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  bju,
  entryTotal,
  isPendingFood,
  mealOf,
  useMealTimes,
  MEALS,
  type FoodEntry,
} from '@/entities/food'
import { cn, haptic } from '@/shared/lib'
import { Button, Chip } from '@/shared/ui'
import { useDeleteFood, useUpdateFood } from '../model/mutations'
import { parseNum } from '../model/parse'
import { NumberField } from './number-field'

/**
 * Строка приёма пищи: название, граммы, Б/Ж/У и ккал. Тап — поправить граммы
 * или удалить. `readOnly` — для тренера.
 */
export function FoodRow({
  entry,
  readOnly,
}: {
  entry: FoodEntry
  readOnly?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const total = entryTotal(entry)
  const temp = entry.id.startsWith('temp-')
  const queued = isPendingFood(entry.id)

  return (
    <div className="flex flex-col border-b border-border last:border-b-0">
      <button
        type="button"
        disabled={readOnly || temp}
        aria-expanded={editing}
        onClick={() => {
          haptic()
          setEditing(!editing)
        }}
        className={cn(
          'flex items-center gap-3 py-3 text-left',
          !readOnly && 'cursor-pointer',
          temp && 'opacity-60',
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="leading-tight">{entry.name}</span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {entry.grams} г · {bju(total)}
            {queued && ' · ждёт сети'}
          </span>
        </span>
        <span className="shrink-0 font-mono font-bold tabular-nums">
          {Math.round(total.kcal)}
        </span>
      </button>
      {editing && (
        <GramsEditor entry={entry} onDone={() => setEditing(false)} />
      )}
    </div>
  )
}

function GramsEditor({
  entry,
  onDone,
}: {
  entry: FoodEntry
  onDone: () => void
}) {
  const updateFood = useUpdateFood(entry.date).mutate
  const remove = useDeleteFood(entry.date).mutate
  const [value, setValue] = useState(String(entry.grams))
  const times = useMealTimes()
  const [meal, setMeal] = useState(() => mealOf(entry, times))
  const grams = Math.round(parseNum(value))
  const ok = Number.isFinite(grams) && grams > 0 && grams <= 5000
  const save = () => {
    if (!ok) return
    const patch = {
      ...(grams !== entry.grams && { grams }),
      ...(meal !== mealOf(entry, times) && { meal }),
    }
    if (Object.keys(patch).length) updateFood({ id: entry.id, ...patch })
    onDone()
  }

  return (
    <div className="rise flex flex-col gap-3 pb-4">
      <div className="flex items-start gap-2">
        <NumberField
          label="грамм"
          value={value}
          onChange={setValue}
          onEnter={save}
          className="w-24"
        />
        <div className="flex flex-wrap gap-1.5">
          {[0.5, 2].map((k) => (
            <Chip
              key={k}
              onClick={() => setValue(String(Math.round(entry.grams * k)))}
            >
              {k === 0.5 ? '½' : '×2'}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex gap-1.5" role="radiogroup" aria-label="Приём пищи">
        {MEALS.map((m) => (
          <Chip
            key={m.key}
            role="radio"
            aria-checked={meal === m.key}
            active={meal === m.key}
            className="h-8 flex-1 px-2 text-xs"
            onClick={() => setMeal(m.key)}
          >
            {m.label}
          </Chip>
        ))}
      </div>
      <div className="flex gap-2">
        <Button variant="ink" size="sm" disabled={!ok} onClick={save}>
          Сохранить
        </Button>
        <Button variant="ghost" size="sm" onClick={onDone}>
          Отмена
        </Button>
        {/* Только иконка: с подписью три кнопки не влезают в узкую строку. */}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Удалить"
          className="-mr-2 ml-auto shrink-0 text-destructive"
          onClick={() => {
            haptic()
            remove(entry.id)
          }}
        >
          <Trash2 className="size-5" />
        </Button>
      </div>
    </div>
  )
}
