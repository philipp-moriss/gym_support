import { ChevronRight, Flame, Pencil } from 'lucide-react'
import { Link } from 'react-router'
import type { DeficitStats, Macros, NutritionGoal } from '@/entities/food'
import { cn, plural } from '@/shared/lib'

const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU')

/** Перебор считаем с запасом 5%: пара грамм сверху — не повод краснеть. */
const isOver = (value: number, goal: number) => value > goal * 1.05

/**
 * Сводка дня: чернильная карточка с кольцом калорий, «осталось» крупно
 * и три плитки БЖУ в цветах палитры. Без цели — только съеденное.
 */
export function DaySummary({
  total,
  goal,
  onEditGoal,
  deficit,
  awardsTo,
}: {
  total: Macros
  goal: NutritionGoal | null
  /** Нет — цель менять нельзя (тренер смотрит клиента). */
  onEditGoal?: () => void
  /** Куда ведёт строка дефицита. */
  awardsTo: string
  /** Серия дефицита по анкете; нет анкеты — строки нет. */
  deficit?: DeficitStats | null
}) {
  const left = goal ? goal.kcal - Math.round(total.kcal) : null
  const over = goal != null && isOver(total.kcal, goal.kcal)

  return (
    <section className="flex flex-col gap-4 rounded-md bg-block p-[17px] text-bone-white">
      <div className="flex items-center gap-5">
        <KcalRing value={total.kcal} goal={goal?.kcal ?? null} over={over} />
        <div className="flex min-w-0 flex-col gap-1.5">
          {left == null ? (
            <>
              <span className="mono-label text-bone-white/75">цель</span>
              <span className="text-sm text-bone-white/80">
                {onEditGoal
                  ? 'Задай калории и БЖУ — покажем, сколько ещё можно съесть.'
                  : 'Цель по калориям и БЖУ ещё не задана.'}
              </span>
              {onEditGoal && (
                <button
                  type="button"
                  onClick={onEditGoal}
                  className="mt-1 h-9 cursor-pointer self-start rounded-full border-2 border-accent px-3.5 text-sm font-bold text-accent transition-colors hover:bg-accent/15"
                >
                  Задать цель
                </button>
              )}
            </>
          ) : (
            <>
              <span className="mono-label text-bone-white/75">
                {left >= 0 ? 'осталось' : 'сверх цели'}
              </span>
              <span
                className={cn(
                  'display text-5xl tabular-nums',
                  over ? 'text-bubblegum-pink' : 'text-accent',
                )}
              >
                {fmt(Math.abs(left))}
              </span>
              {onEditGoal ? (
                <button
                  type="button"
                  onClick={onEditGoal}
                  aria-label="Изменить цель"
                  className="inline-flex cursor-pointer items-center gap-1.5 self-start font-mono text-xs text-bone-white/75 tabular-nums transition-colors hover:text-bone-white"
                >
                  ккал из {fmt(goal!.kcal)}
                  <Pencil className="size-3.5" />
                </button>
              ) : (
                <span className="font-mono text-xs text-bone-white/75 tabular-nums">
                  ккал из {fmt(goal!.kcal)}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <MacroTile
          label="Белки"
          tint="bg-matcha-cream"
          value={total.protein}
          goal={goal?.protein ?? null}
        />
        <MacroTile
          label="Жиры"
          tint="bg-buttery-yellow"
          value={total.fat}
          goal={goal?.fat ?? null}
        />
        <MacroTile
          label="Углеводы"
          tint="bg-sky"
          value={total.carbs}
          goal={goal?.carbs ?? null}
        />
      </div>
      {deficit && (deficit.streak > 0 || deficit.fatKg >= 0.1) && (
        <Link
          to={awardsTo}
          className="flex items-center gap-2 rounded-full bg-bone-white/10 px-3 py-2 text-sm transition-colors hover:bg-bone-white/15"
        >
          <Flame className="size-4 shrink-0 text-accent" />
          <span className="min-w-0 flex-1">
            <b>
              {deficit.streak} {plural(deficit.streak, ['день', 'дня', 'дней'])}
            </b>{' '}
            в {deficit.mode === 'surplus' ? 'профиците' : 'дефиците'}
            {deficit.fatKg >= 0.1 && (
              <span className="text-bone-white/75">
                {' '}
                · ≈ {deficit.mode === 'surplus' ? '+' : '−'}
                {deficit.fatKg.toLocaleString('ru-RU', {
                  maximumFractionDigits: 1,
                })}{' '}
                кг {deficit.mode === 'surplus' ? '' : 'жира'}
              </span>
            )}
          </span>
          <ChevronRight className="size-4 shrink-0 text-bone-white/60" />
        </Link>
      )}
    </section>
  )
}

const R = 52
const C = 2 * Math.PI * R

/** Кольцо: съедено из цели, в центре — съеденные ккал. */
function KcalRing({
  value,
  goal,
  over,
}: {
  value: number
  goal: number | null
  over: boolean
}) {
  const share = goal ? Math.min(value / goal, 1) : 0
  return (
    <div className="relative grid size-32 shrink-0 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
        <circle
          cx="60"
          cy="60"
          r={R}
          fill="none"
          strokeWidth="10"
          className="stroke-dusk-violet"
        />
        {goal != null && (
          <circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - share)}
            className={cn(
              'transition-[stroke-dashoffset] duration-700',
              over ? 'stroke-bubblegum-pink' : 'stroke-accent',
            )}
          />
        )}
      </svg>
      <div className="flex flex-col items-center">
        <span className="display text-3xl tabular-nums">{fmt(value)}</span>
        <span className="mono-label text-bone-white/75">съедено</span>
      </div>
    </div>
  )
}

/** Плитка нутриента: «56 / 120 г», полоска и «ещё 64 г». */
function MacroTile({
  label,
  tint,
  value,
  goal,
}: {
  label: string
  tint: string
  value: number
  goal: number | null
}) {
  const eaten = Math.round(value)
  const left = goal != null ? goal - eaten : null
  const over = goal != null && isOver(value, goal)
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1.5 rounded-md p-3 text-ink',
        tint,
        over && 'ring-2 ring-bubblegum-pink ring-inset',
      )}
    >
      <span className="mono-label text-ink/60">{label}</span>
      {/* Узкая плитка: цель мельче и может уйти строкой ниже, но не за край. */}
      <span className="flex flex-wrap items-baseline gap-x-0.5 font-mono tabular-nums">
        <span className="text-[22px] leading-none font-bold">{eaten}</span>
        <span className="text-xs text-ink/60">
          {goal != null ? `/${goal}` : 'г'}
        </span>
      </span>
      {goal != null && (
        <>
          <span className="h-1.5 overflow-hidden rounded-full bg-ink/15">
            <span
              className="block h-full rounded-full bg-ink transition-[width] duration-500"
              style={{ width: `${Math.min(value / goal, 1) * 100}%` }}
            />
          </span>
          <span className="text-xs leading-tight font-bold">
            {left != null && left >= 0
              ? `ещё ${left} г`
              : `больше на ${-left!} г`}
          </span>
        </>
      )}
    </div>
  )
}
