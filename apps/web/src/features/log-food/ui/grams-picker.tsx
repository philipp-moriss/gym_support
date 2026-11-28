import { useState } from 'react'
import { bju, eaten, type FoodOption } from '@/entities/food'
import { haptic } from '@/shared/lib'
import { Button, Chip } from '@/shared/ui'
import { parseNum } from '../model/parse'
import { NumberField } from './number-field'

const QUICK = [50, 100, 150, 200, 300]

/**
 * Сколько съел: граммы уже подставлены (как в прошлый раз или одна порция),
 * так что обычно хватает «Добавить». Итог считается на лету.
 */
export function GramsPicker({
  food,
  onAdd,
  onCancel,
}: {
  food: FoodOption
  onAdd: (grams: number) => void
  onCancel: () => void
}) {
  const [value, setValue] = useState(() =>
    food.grams ? String(food.grams) : '',
  )
  const grams = Math.round(parseNum(value))
  const ok = Number.isFinite(grams) && grams > 0 && grams <= 5000
  const total = eaten(food, ok ? grams : 0)
  const add = () => {
    if (!ok) return
    haptic()
    onAdd(grams)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-lg leading-tight font-bold">{food.name}</span>
        <span className="mono-label text-muted-foreground">
          на 100 г: {Math.round(food.kcal)} ккал · Б/Ж/У {bju(food)}
        </span>
      </div>

      <div className="flex items-start gap-3">
        <NumberField
          label="грамм"
          value={value}
          onChange={setValue}
          autoFocus
          onEnter={add}
          className="w-28"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1.5">
          <span className="font-mono text-2xl font-bold tabular-nums">
            {Math.round(total.kcal)}
            <span className="text-base font-normal text-muted-foreground">
              {' '}
              ккал
            </span>
          </span>
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            Б/Ж/У {bju(total)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {food.portion && (
          <Chip
            active={grams === food.portion}
            onClick={() => setValue(String(food.portion))}
          >
            порция · {food.portion} г
          </Chip>
        )}
        {QUICK.filter((g) => g !== food.portion).map((g) => (
          <Chip
            key={g}
            active={grams === g}
            onClick={() => setValue(String(g))}
          >
            {g} г
          </Chip>
        ))}
      </div>

      <div className="flex gap-2">
        <Button variant="ink" className="flex-1" disabled={!ok} onClick={add}>
          Добавить
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </div>
  )
}
