import { ArrowUpRight, Check, ChevronDown, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useFoodDays, useWeekReview, type WeekReview } from '@/entities/food'
import { ApiError } from '@/shared/api'
import { useScopedRoutes } from '@/shared/config'
import {
  addDays,
  cn,
  formatDay,
  haptic,
  num,
  plural,
  storage,
  todayIso,
} from '@/shared/lib'
import { Button, Card, Collapse, HapticOverlay, Spinner } from '@/shared/ui'
import { useRunWeekReview } from '../model/use-week-review'

/** Сколько дней с записями нужно (как на сервере). */
const MIN_DAYS = 4
/** Раскрыт ли разбор: по умолчанию свёрнут, чтобы не мешать истории. */
const OPEN_KEY = 'gym.weekReviewOpen'

const range = (from: string, to: string) =>
  `${formatDay(from, { weekday: undefined, month: 'short' })} – ${formatDay(to, { weekday: undefined, month: 'short' })}`

/**
 * ИИ-разбор недели питания (Pro): итог, что хорошо, что улучшить, какие дни
 * выбились. Неделя — 7 дней по вчера: сегодня ещё не доели. Аккордеоном:
 * свёрнут по умолчанию, состояние помнит. Тренер видит последний разбор
 * клиента, но не запускает.
 */
export function WeekReviewCard({
  pro,
  readOnly,
}: {
  pro: boolean
  readOnly?: boolean
}) {
  const { data } = useWeekReview()
  const days = useFoodDays().data
  const run = useRunWeekReview()
  const [open, setOpen] = useState(
    () => storage.get<boolean>(OPEN_KEY) ?? false,
  )
  const toggle = (next: boolean) => {
    setOpen(next)
    storage.set(OPEN_KEY, next)
  }
  const to = addDays(todayIso(), -1)
  const from = addDays(to, -6)
  const logged = (days ?? []).filter(
    (d) => d.date >= from && d.date <= to,
  ).length
  const review = data?.review ?? null
  const canRun = pro && !readOnly
  if (!review && !canRun) return null

  const enough = logged >= MIN_DAYS
  const newWeek = review && review.to < to
  const error =
    run.error instanceof ApiError
      ? run.error.message
      : run.error
        ? 'Не получилось разобрать неделю. Попробуй ещё раз.'
        : null

  const start = (
    <Button
      variant="ink"
      haptic
      className="w-full"
      disabled={!enough || run.isPending}
      onClick={() => {
        toggle(true)
        run.mutate(to)
      }}
    >
      <Sparkles />
      {review ? 'Разобрать заново' : 'Разобрать 7 дней'}
    </Button>
  )

  const fresh = canRun && review && (data?.stale || newWeek)

  return (
    <Card className="rise gap-0 p-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          haptic()
          toggle(!open)
        }}
        className="relative flex w-full cursor-pointer items-center gap-3 p-[17px] text-left"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
          <Sparkles className="size-[18px]" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">Разбор недели</span>
          <span className="truncate text-sm text-muted-foreground">
            {run.isPending
              ? 'Разбираю…'
              : review
                ? `${range(review.from, review.to)}${fresh ? ' · можно обновить' : ''}`
                : 'Что хорошо и что улучшить за 7 дней'}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'size-5 shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
        <HapticOverlay />
      </button>

      <Collapse open={open}>
        <div className="flex flex-col gap-4 px-[17px] pb-[17px]">
          {!review && !run.isPending && (
            <span className="text-[15px] leading-snug text-muted-foreground">
              Посмотрю последние 7 дней: что получается хорошо и что поправить,
              чтобы держать цель.
            </span>
          )}

          {run.isPending ? (
            <div className="flex items-center gap-3 py-2 text-[15px]">
              <Spinner />
              Разбираю неделю — это до минуты…
            </div>
          ) : (
            review && <ReviewBody review={review} />
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          {canRun && !run.isPending && (
            <>
              {!review && (
                <>
                  {start}
                  {!enough && (
                    <span className="-mt-2 text-center text-sm text-muted-foreground">
                      Записано {num(logged)} из 7 дней. Записывай еду хотя бы{' '}
                      {MIN_DAYS} дня — тогда разбор будет по делу.
                    </span>
                  )}
                </>
              )}
              {review && (data?.stale || newWeek) && (
                <div className="flex flex-col gap-2 border-t border-border pt-4">
                  <span className="text-sm text-muted-foreground">
                    {newWeek
                      ? `Есть новая неделя: ${range(from, to)}.`
                      : 'Записи этой недели изменились после разбора.'}
                  </span>
                  {start}
                </div>
              )}
            </>
          )}
        </div>
      </Collapse>
    </Card>
  )
}

function ReviewBody({ review }: { review: WeekReview }) {
  const scoped = useScopedRoutes()
  const { stats, result } = review
  const goal = stats.goal
  return (
    <>
      <p className="text-lg leading-snug font-bold">{result.summary}</p>

      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="ккал/день"
          value={`${num(stats.average.kcal)}`}
          unit={goal ? `из ${num(goal.kcal)}` : 'в среднем'}
        />
        <Stat
          label="белок, г"
          value={`${num(Math.round(stats.average.protein))}`}
          unit={goal ? `из ${num(goal.protein)}` : 'в среднем'}
        />
        <Stat
          label="записано"
          value={`${stats.loggedDays}`}
          unit={`${plural(stats.loggedDays, ['день', 'дня', 'дней'])} из 7`}
        />
      </div>

      {result.good.length > 0 && (
        <Section title="Что хорошо">
          {result.good.map((t) => (
            <Point key={t} tone="good">
              {t}
            </Point>
          ))}
        </Section>
      )}

      {result.improve.length > 0 && (
        <Section title="Что улучшить">
          {result.improve.map((t) => (
            <Point key={t} tone="improve">
              {t}
            </Point>
          ))}
        </Section>
      )}

      {result.days.length > 0 && (
        <Section title="Дни, которые выбились">
          {result.days.map((d) => (
            <li key={d.date}>
              <Link
                to={scoped.foodDay(d.date)}
                className="flex flex-col gap-0.5 rounded-md bg-muted px-3 py-2.5 transition-colors hover:bg-muted/70"
              >
                <span className="font-bold first-letter:uppercase">
                  {formatDay(d.date)}
                </span>
                <span className="text-[15px] leading-snug text-muted-foreground">
                  {d.note}
                </span>
              </Link>
            </li>
          ))}
        </Section>
      )}
    </>
  )
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string
  value: string
  unit: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-md bg-muted px-3 py-2.5">
      <span className="mono-label text-muted-foreground">{label}</span>
      <span className="font-mono text-xl font-bold tabular-nums">{value}</span>
      <span className="truncate text-xs text-muted-foreground">{unit}</span>
    </div>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2">
      <span className="mono-label text-muted-foreground">{title}</span>
      <ul className="flex flex-col gap-2">{children}</ul>
    </section>
  )
}

function Point({
  tone,
  children,
}: {
  tone: 'good' | 'improve'
  children: string
}) {
  const Icon = tone === 'good' ? Check : ArrowUpRight
  return (
    <li className="flex gap-2.5 text-[15px] leading-snug">
      <span
        className={cn(
          'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full',
          tone === 'good'
            ? 'bg-matcha-cream text-ink'
            : 'bg-accent text-accent-foreground',
        )}
      >
        <Icon className="size-3.5" strokeWidth={3} />
      </span>
      {children}
    </li>
  )
}
