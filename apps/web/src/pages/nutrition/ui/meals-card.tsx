import { ChevronDown, Moon, Sun, Sunrise } from 'lucide-react'
import {
  bju,
  entryTotal,
  sumMacros,
  type FoodEntry,
  type MealGroup,
  type MealKind,
} from '@/entities/food'
import { FoodRow, RepeatMeal } from '@/features/log-food'
import { cn, haptic } from '@/shared/lib'
import { Card, Collapse } from '@/shared/ui'

const LOOK: Record<MealKind, { icon: typeof Sun; tint: string }> = {
  breakfast: { icon: Sunrise, tint: 'bg-buttery-yellow' },
  lunch: { icon: Sun, tint: 'bg-matcha-cream' },
  dinner: { icon: Moon, tint: 'bg-lilac' },
}

/**
 * Завтрак, обед, ужин — одной карточкой-списком. Строка приёма: иконка,
 * сколько съедено; тап раскрывает записи. Пустой приём — тихая строка без
 * раскрытия: раскрывать нечего, но если в этот приём ели вчера — «как вчера».
 */
export function MealsCard({
  meals,
  opened,
  now,
  onToggle,
  date,
  yesterday,
  readOnly,
}: {
  meals: MealGroup[]
  opened: MealKind[]
  /** Текущий приём по часам (только сегодня). */
  now: MealKind | null
  onToggle: (key: MealKind) => void
  date: string
  /** Приёмы прошлого дня — для «как вчера» в пустых. */
  yesterday?: Partial<Record<MealKind, FoodEntry[]>>
  /** Тренер смотрит клиента: без правок и повторов. */
  readOnly?: boolean
}) {
  return (
    <Card className="gap-0 p-0">
      {meals.map((meal, i) => {
        const { icon: Icon, tint } = LOOK[meal.key]
        const total = sumMacros(meal.entries.map(entryTotal))
        const empty = meal.entries.length === 0
        const open = !empty && opened.includes(meal.key)
        const repeat = !readOnly && empty ? yesterday?.[meal.key] : undefined
        return (
          <section
            key={meal.key}
            className={cn('relative', i > 0 && 'border-t border-border')}
          >
            <button
              type="button"
              aria-expanded={empty ? undefined : open}
              disabled={empty}
              onClick={() => {
                haptic()
                onToggle(meal.key)
              }}
              className="flex w-full items-center gap-3 px-[17px] py-3.5 text-left enabled:cursor-pointer"
            >
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full text-ink',
                  tint,
                  empty && 'opacity-50',
                )}
              >
                <Icon className="size-[18px]" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      'font-bold',
                      empty && 'text-muted-foreground',
                    )}
                  >
                    {meal.label}
                  </span>
                  {meal.key === now && (
                    <span
                      className="size-2 rounded-full bg-accent ring-2 ring-ink/80"
                      title="Сейчас"
                    />
                  )}
                </span>
                {!empty && (
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    Б/Ж/У {bju(total)}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'shrink-0 font-mono tabular-nums',
                  empty ? 'text-sm text-muted-foreground' : 'font-bold',
                )}
              >
                {empty
                  ? repeat?.length
                    ? null
                    : '—'
                  : `${Math.round(total.kcal)} ккал`}
              </span>
              {!empty && (
                <ChevronDown
                  className={cn(
                    'size-4 shrink-0 text-muted-foreground transition-transform duration-300',
                    open && 'rotate-180',
                  )}
                />
              )}
            </button>
            {repeat?.length ? (
              <span className="absolute top-1/2 right-[17px] -translate-y-1/2">
                <RepeatMeal
                  date={date}
                  meal={meal.key}
                  from={repeat}
                  // Сразу раскрываем: видно, что добавилось.
                  onDone={() => onToggle(meal.key)}
                />
              </span>
            ) : null}
            {!empty && (
              <Collapse open={open}>
                {/* Записи — с отступом под иконку: видно, к какому приёму относятся. */}
                <div className="pr-[17px] pb-2 pl-[65px]">
                  {meal.entries.map((e) => (
                    <FoodRow key={e.id} entry={e} readOnly={readOnly} />
                  ))}
                </div>
              </Collapse>
            )}
          </section>
        )
      })}
    </Card>
  )
}
