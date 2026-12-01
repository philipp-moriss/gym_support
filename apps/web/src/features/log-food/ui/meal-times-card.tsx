import { Clock } from 'lucide-react'
import { useState } from 'react'
import {
  DEFAULT_MEAL_TIMES,
  useMealTimes,
  type MealTimes,
} from '@/entities/food'
import { Button, Card } from '@/shared/ui'
import { useSetMealTimes } from '../model/mutations'
import { mealTimesOk } from '../model/meal-times'
import { MealTimesFields } from './meal-times-fields'

const same = (a: MealTimes, b: MealTimes) =>
  a.breakfast === b.breakfast && a.lunch === b.lunch && a.dinner === b.dinner

/** Профиль: время завтрака, обеда и ужина — для приёма по умолчанию. */
export function MealTimesCard() {
  const saved = useMealTimes()
  const save = useSetMealTimes()
  const [draft, setDraft] = useState<MealTimes | null>(null)
  const value = draft ?? saved
  const dirty = draft != null && !same(draft, saved)
  return (
    <Card className="gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-buttery-yellow text-ink">
          <Clock className="size-[18px]" />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="font-bold">Время приёмов пищи</span>
          <span className="text-sm text-muted-foreground">
            Куда по умолчанию попадёт еда и какой приём открыт сейчас
          </span>
        </div>
      </div>
      <MealTimesFields value={value} onChange={setDraft} />
      {save.isError && (
        <span className="text-sm text-bubblegum-pink">
          Не удалось сохранить. Попробуй ещё раз.
        </span>
      )}
      <div className="flex gap-2">
        {dirty && (
          <Button
            className="flex-1"
            disabled={!mealTimesOk(value) || save.isPending}
            onClick={() =>
              save.mutate(value, { onSuccess: () => setDraft(null) })
            }
          >
            Сохранить
          </Button>
        )}
        {!dirty && !same(saved, DEFAULT_MEAL_TIMES) && (
          <button
            type="button"
            className="cursor-pointer text-sm font-bold text-muted-foreground underline decoration-2 underline-offset-4 hover:text-card-foreground"
            onClick={() => save.mutate(DEFAULT_MEAL_TIMES)}
          >
            Вернуть как было: 5:00 · 11:00 · 16:00
          </button>
        )}
      </div>
    </Card>
  )
}
