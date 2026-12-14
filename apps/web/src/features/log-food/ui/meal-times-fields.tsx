import {
  fmtMinutes,
  MEALS,
  type MealKind,
  type MealTimes,
} from '@/entities/food'
import { mealTimesOk } from '../model/meal-times'

const NEXT: Record<MealKind, MealKind> = {
  breakfast: 'lunch',
  lunch: 'dinner',
  dinner: 'breakfast',
}

const toMinutes = (v: string) => {
  const [h, m] = v.split(':').map(Number)
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null
}

/**
 * Три приёма — с какого времени каждый. Конец приёма — начало следующего,
 * ужин тянется до завтрака. Время — системным колесом телефона.
 */
export function MealTimesFields({
  value,
  onChange,
}: {
  value: MealTimes
  onChange: (value: MealTimes) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {MEALS.map((m) => (
        <label
          key={m.key}
          className="flex items-center justify-between gap-3 border-b border-border pb-2 last:border-b-0 last:pb-0"
        >
          <span className="flex min-w-0 flex-col">
            <span className="font-bold">{m.label}</span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              до {fmtMinutes(value[NEXT[m.key]])}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">с</span>
            <input
              type="time"
              step={900}
              required
              aria-label={`${m.label}: начало`}
              value={fmtMinutes(value[m.key])}
              onChange={(e) => {
                const min = toMinutes(e.target.value)
                if (min != null) onChange({ ...value, [m.key]: min })
              }}
              className="h-11 w-28 rounded-md border-2 border-input bg-card text-card-foreground px-2 text-center font-mono text-lg font-bold tabular-nums outline-none focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-ring/20"
            />
          </span>
        </label>
      ))}
      {!mealTimesOk(value) && (
        <span className="text-sm text-bubblegum-pink">
          Завтрак должен начинаться раньше обеда, обед — раньше ужина.
        </span>
      )}
    </div>
  )
}
