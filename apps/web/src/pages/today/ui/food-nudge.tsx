import { Apple, ChevronRight, Plus } from 'lucide-react'
import { Link } from 'react-router'
import {
  entryTotal,
  sumMacros,
  useFoodDay,
  useNutritionGoal,
} from '@/entities/food'
import { routes } from '@/shared/config'
import { cn, num, todayIso } from '@/shared/lib'

/**
 * «Сегодня» под доп. тренировками: напоминание трекнуть еду. Пусто —
 * пунктирная карточка-приглашение; что-то съедено — сколько из цели и
 * сколько осталось. Тап — в «Питание».
 */
export function FoodNudge() {
  const day = useFoodDay(todayIso())
  const { data: goal } = useNutritionGoal()
  const eaten = Math.round(sumMacros(day.entries.map(entryTotal)).kcal)
  const started = day.entries.length > 0
  const left = goal ? goal.kcal - eaten : null

  const hint = !goal
    ? 'Посчитаем калории и БЖУ под твою цель — минута'
    : started
      ? left! >= 0
        ? `${num(eaten)} из ${num(goal.kcal)} ккал · осталось ${num(left!)}`
        : `${num(eaten)} из ${num(goal.kcal)} ккал · сверх на ${num(-left!)}`
      : `Сегодня ещё ничего · цель ${num(goal.kcal)} ккал`

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3 pt-2">
        <h2 className="display text-2xl whitespace-nowrap">Питание</h2>
        <span className="mono-label shrink-0 text-right text-stage-muted">
          за сегодня
        </span>
      </div>
      <Link
        to={routes.food}
        className={cn(
          'flex items-center gap-3 rounded-md p-4 transition-[border-color,transform] active:scale-[0.98]',
          started
            ? 'bg-card text-card-foreground'
            : 'border-2 border-dashed border-stage-border hover:border-foreground',
        )}
      >
        <span
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-full text-ink',
            started ? 'bg-matcha-cream' : 'bg-accent',
          )}
        >
          {started ? <Apple className="size-5" /> : <Plus className="size-5" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-bold">
            {started ? 'Съедено сегодня' : 'Трекни еду'}
          </span>
          <span
            className={cn(
              'text-sm',
              started
                ? 'font-mono text-muted-foreground tabular-nums'
                : 'text-stage-muted',
            )}
          >
            {hint}
          </span>
          {started && goal && (
            <span className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/15">
              <span
                className={cn(
                  'block h-full rounded-full',
                  left! < 0 ? 'bg-bubblegum-pink' : 'bg-ink',
                )}
                style={{ width: `${Math.min(eaten / goal.kcal, 1) * 100}%` }}
              />
            </span>
          )}
        </span>
        <ChevronRight
          className={cn(
            'size-5 shrink-0',
            started ? 'text-muted-foreground' : 'text-stage-muted',
          )}
        />
      </Link>
    </section>
  )
}
