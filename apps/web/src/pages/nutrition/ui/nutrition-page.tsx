import { ChevronLeft, ChevronRight, History } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  bju,
  entryTotal,
  groupMeals,
  sumMacros,
  useFoodDay,
  useNutritionGoal,
} from '@/entities/food'
import { FoodAdder, FoodRow, GoalWizard } from '@/features/log-food'
import { routes } from '@/shared/config'
import { addDays, formatDay, haptic, todayIso } from '@/shared/lib'
import { Button, Card, PageState } from '@/shared/ui'
import { DaySummary } from './day-summary'

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

function dayLabel(date: string) {
  const today = todayIso()
  const day = formatDay(date, { weekday: undefined })
  if (date === today) return `Сегодня, ${day}`
  if (date === addDays(today, -1)) return `Вчера, ${day}`
  return formatDay(date)
}

/**
 * «Питание»: сводка дня (съедено и сколько ещё), строка «Что съел?» и
 * приёмы пищи по времени. Без цели — сначала анкета-калькулятор.
 * День — `?date=`, по умолчанию сегодня.
 */
export function NutritionPage() {
  const [params, setParams] = useSearchParams()
  const today = todayIso()
  const raw = params.get('date')
  const date = raw && ISO_DAY.test(raw) && raw <= today ? raw : today
  const day = useFoodDay(date)
  const goalQuery = useNutritionGoal()
  const goal = goalQuery.data
  const [editingGoal, setEditingGoal] = useState(false)

  const entries = day.data ?? []
  const meals = groupMeals(entries)
  const total = sumMacros(entries.map(entryTotal))

  const go = (d: string) => {
    haptic()
    setParams(d === today ? {} : { date: d }, { replace: true })
  }

  // Первый заход: цели ещё нет — сначала короткая анкета, потом трекер.
  if (goalQuery.isPending) return <PageState />
  if (editingGoal || goal === null)
    return (
      <GoalWizard
        goal={goal ?? null}
        onDone={() => setEditingGoal(false)}
        onCancel={goal ? () => setEditingGoal(false) : undefined}
      />
    )

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <span className="mono-label text-stage-muted">Питание</span>
          <Link
            to={routes.foodHistory}
            aria-label="История"
            className="-mr-2 grid size-10 place-items-center rounded-full text-bone-white transition-colors hover:bg-bone-white/10"
          >
            <History className="size-5" />
          </Link>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Предыдущий день"
            onClick={() => go(addDays(date, -1))}
          >
            <ChevronLeft className="size-6!" />
          </Button>
          <span className="font-bold first-letter:uppercase">
            {dayLabel(date)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Следующий день"
            disabled={date >= today}
            onClick={() => go(addDays(date, 1))}
          >
            <ChevronRight className="size-6!" />
          </Button>
        </div>

        <DaySummary
          total={total}
          goal={goal ?? null}
          onEditGoal={() => setEditingGoal(true)}
        />
      </header>

      <FoodAdder date={date} />

      {day.isPending && <PageState />}
      {day.isError && !day.data && (
        <div className="flex items-center gap-3 text-sm text-stage-muted">
          Не удалось загрузить день.
          <Button variant="ghost" size="sm" onClick={() => void day.refetch()}>
            Повторить
          </Button>
        </div>
      )}
      {day.data && !entries.length && (
        <p className="text-center text-stage-muted">
          {date === today
            ? 'Пока ничего не записано. Начни писать, что съел, — подскажем.'
            : 'В этот день записей нет.'}
        </p>
      )}

      {meals.map((meal, i) => {
        const sub = sumMacros(meal.entries.map(entryTotal))
        return (
          <Card key={meal.entries[0].id} className="gap-0">
            <div className="flex items-baseline justify-between gap-3 pb-1">
              <span className="text-lg font-bold">{meal.time}</span>
              {i === 0 && (
                <span className="mono-label text-muted-foreground">
                  г · Б/Ж/У · ккал
                </span>
              )}
            </div>
            {meal.entries.map((e) => (
              <FoodRow key={e.id} entry={e} />
            ))}
            {meal.entries.length > 1 && (
              <div className="flex items-center justify-end gap-4 border-t-2 border-ink pt-3 font-mono font-bold tabular-nums">
                <span>{bju(sub)}</span>
                <span>{Math.round(sub.kcal)}</span>
              </div>
            )}
          </Card>
        )
      })}
    </div>
  )
}
