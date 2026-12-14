import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { bju, useFoodDays, useNutritionGoal } from '@/entities/food'
import { useMe } from '@/entities/session'
import { WeekReviewCard } from '@/features/review-food-week'
import { useScopedRoutes } from '@/shared/config'
import { cn, formatDay } from '@/shared/lib'
import { Card, PageHeader, PageState } from '@/shared/ui'

/** История питания: ИИ-разбор недели (Pro), итоги по дням, тап — открыть день. */
export function NutritionHistoryPage() {
  const { data, isPending, isError } = useFoodDays()
  const { data: goal } = useNutritionGoal()
  const scoped = useScopedRoutes()
  // Тренер смотрит клиента: pro у тренера не важен — видит готовый разбор.
  const pro = useMe().data?.pro === true

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ to: scoped.food, label: 'Питание' }}
        label="последние 60 дней"
        title="История"
      />
      {data && data.length > 0 && (
        <WeekReviewCard pro={pro} readOnly={scoped.readOnly} />
      )}
      {isPending && <PageState />}
      {isError && (
        <p className="text-stage-muted">Не удалось загрузить историю.</p>
      )}
      {data && !data.length && (
        <p className="text-stage-muted">Записей пока нет.</p>
      )}
      {data && data.length > 0 && (
        <Card className="gap-0 py-1">
          <div className="flex justify-end gap-4 pt-3 pb-1">
            <span className="mono-label text-muted-foreground">
              Б/Ж/У · ккал
            </span>
          </div>
          {data.map((d) => {
            const over = goal && d.kcal > goal.kcal * 1.05
            return (
              <Link
                key={d.date}
                to={scoped.foodDay(d.date)}
                className="flex items-center gap-3 border-b border-border py-3 last:border-b-0"
              >
                <span className="min-w-0 flex-1 first-letter:uppercase">
                  {formatDay(d.date)}
                </span>
                <span className="font-mono text-sm text-muted-foreground tabular-nums">
                  {bju(d)}
                </span>
                <span
                  className={cn(
                    'w-14 text-right font-mono font-bold tabular-nums',
                    over && 'text-destructive',
                  )}
                >
                  {d.kcal}
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            )
          })}
        </Card>
      )}
    </div>
  )
}
