import { Flame, Lock } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import {
  deficitStats,
  KCAL_PER_KG_FAT,
  type DayBalance,
  type BodyWeight,
  type DeficitStats,
  type FoodStats,
  type NutritionGoal,
} from '@/entities/food'
import { cn, fromIso, num, plural, weekdayShort, weekday } from '@/shared/lib'
import { WeightCard } from '@/features/log-food'
import { Card, PageHeader } from '@/shared/ui'
import { foodBadges, foodStats } from '../model/food-stats'
import { StreakCard } from './streak-card'

const days = (n: number) => `${num(n)} ${plural(n, ['день', 'дня', 'дней'])}`
/** «0,8 кг» — с десятыми, без минуса: знак говорит заголовок. */
const kg = (n: number) =>
  `${Math.abs(n).toLocaleString('ru-RU', { maximumFractionDigits: 1, minimumFractionDigits: n !== 0 && Math.abs(n) < 10 ? 1 : 0 })} кг`

/**
 * Прогресс по питанию: главное — дефицит (или профицит при наборе) по анкете,
 * сколько дней подряд и ≈ сколько жира; ниже — серии и значки.
 */
export function FoodAwards({
  stats: raw,
  goal,
  weights,
  setupTo,
  readOnly,
  back,
}: {
  stats: FoodStats
  goal: NutritionGoal | null
  weights: BodyWeight[]
  /** Куда отправить заполнить анкету, если её нет; null — некуда (тренер). */
  setupTo: string | null
  /** Тренер смотрит клиента: вес без записи и удаления. */
  readOnly?: boolean
  back?: { to: string; label: string }
}) {
  const s = useMemo(() => foodStats(raw, goal), [raw, goal])
  const d = useMemo(
    () => (goal?.profile ? deficitStats(raw, goal.profile, weights) : null),
    [raw, goal, weights],
  )
  const list = foodBadges(s, d)
  const dates = useMemo(() => new Set(raw.days.map((x) => x.date)), [raw])
  const unlocked = list.filter((b) => b.unlocked).length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        label="Прогресс по питанию"
        title={d?.mode === 'surplus' ? 'Профицит' : 'Дефицит'}
        back={back}
      />

      <StreakCard
        dates={dates}
        streak={s.streak}
        best={s.bestStreak}
        readOnly={readOnly}
      />

      {d ? (
        <DeficitHero d={d} />
      ) : (
        <Card className="rise gap-3">
          <span className="text-lg font-bold">Посчитаем дефицит и жир</span>
          {goal && !goal.profile ? (
            // Норма введена вручную: она есть, не хватает только расхода.
            <p className="text-[15px] text-muted-foreground">
              Норма {setupTo ? 'у тебя' : 'у клиента'} своя — {num(goal.kcal)}{' '}
              ккал. Для дефицита нужен ещё расход в день: он считается по полу,
              возрасту, росту, весу и активности.{' '}
              {setupTo
                ? 'Укажи их — норму не тронем.'
                : 'Клиент их пока не указал.'}
            </p>
          ) : (
            <p className="text-[15px] text-muted-foreground">
              Для этого нужен расход в день — он считается по полу, возрасту,
              росту, весу и активности.{' '}
              {setupTo
                ? 'Заполни параметры — это минута.'
                : 'Клиент ещё не заполнил параметры.'}
            </p>
          )}
          {setupTo && (
            <Link
              to={setupTo}
              className="inline-flex h-11 items-center self-start rounded-full bg-ink px-[17px] font-bold text-ink-foreground"
            >
              {goal && !goal.profile
                ? 'Указать параметры'
                : 'Заполнить параметры'}
            </Link>
          )}
        </Card>
      )}

      <WeightCard weights={weights} deficit={d} readOnly={readOnly} />

      {/* Серия записей — в карточке выше; здесь серия в сторону цели. */}
      <div className={cn('grid gap-2', d ? 'grid-cols-3' : 'grid-cols-2')}>
        <Stat label="Дней с едой" value={num(s.days)} />
        {d && (
          <Stat
            label="Лучшая серия"
            value={num(d.bestStreak)}
            hint="в сторону цели"
          />
        )}
        <Stat
          label={d?.mode === 'surplus' ? 'Профицит' : 'Дефицит'}
          value={d ? num(Math.max(0, Math.round(d.total))) : '—'}
          hint="ккал всего"
        />
      </div>

      <Card>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="display text-2xl">Значки</h2>
          <span className="mono-label text-muted-foreground">
            {unlocked} из {list.length}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {list.map((b) => (
            <div
              key={b.id}
              className={cn(
                'flex items-center gap-3 rounded-md p-3',
                b.unlocked
                  ? 'bg-matcha-cream'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              <span
                className={cn(
                  'text-2xl',
                  !b.unlocked && 'opacity-40 grayscale',
                )}
                aria-hidden
              >
                {b.unlocked ? b.emoji : <Lock className="size-6" />}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm leading-tight font-bold">
                  {b.title}
                </span>
                <span className="text-xs leading-tight">{b.text}</span>
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

/** Главный блок: серия, ≈ жир, прогресс до следующего кг и 14 дней полосками. */
function DeficitHero({ d }: { d: DeficitStats }) {
  const cut = d.mode === 'deficit'
  const fat = Math.max(0, d.fatKg)
  const nextKg = Math.floor(fat) + 1
  const toNext = Math.round(nextKg * KCAL_PER_KG_FAT - Math.max(0, d.total))
  const max = Math.max(500, ...d.last14.map((x) => Math.abs(x.balance)))
  const word = cut ? 'дефиците' : 'профиците'

  return (
    <>
      <Card className="rise gap-4 bg-accent">
        <div className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-ink text-accent">
            <Flame className="size-8" />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="mono-label">В {word} подряд</span>
            <span className="display text-5xl tabular-nums">
              {days(d.streak)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-md bg-card/60 p-3">
          <span className="text-[15px]">
            {cut ? 'Ушло жира' : 'Набрано'} за всё время:{' '}
            <b className="font-mono text-lg tabular-nums">
              {/* Ноль — без знака: «−0 кг» читается странно. */}≈{' '}
              {fat > 0 && (cut ? '−' : '+')}
              {kg(fat)}
            </b>
          </span>
          <div className="h-2.5 overflow-hidden rounded-full bg-ink/15">
            <div
              className="progress-fill h-full rounded-full bg-ink"
              style={{ width: `${((fat % 1) * 100).toFixed(1)}%` }}
            />
          </div>
          <span className="font-mono text-xs tabular-nums">
            до {cut ? '−' : '+'}
            {nextKg} кг ещё {num(toNext)} ккал {cut ? 'дефицита' : 'профицита'}
          </span>
        </div>
      </Card>

      <Card className="gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-bold">Последние 14 дней</span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            твой расход ≈ {num(d.burn)} ккал в день
          </span>
        </div>
        <div className="flex h-24 items-end gap-1" aria-label="Баланс по дням">
          {d.last14.map((x) => (
            <Bar key={x.date} day={x} max={max} />
          ))}
        </div>
        <div className="flex gap-1">
          {d.last14.map((x) => (
            <span
              key={x.date}
              className="flex-1 text-center font-mono text-[10px] text-muted-foreground"
            >
              {weekdayShort[weekday(x.date)].slice(0, 1)}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <Legend
            className="bg-matcha-cream"
            text={cut ? 'дефицит' : 'профицит'}
          />
          <Legend
            className="bg-bubblegum-pink"
            text={cut ? 'перебор' : 'недобор'}
          />
          <Legend className="bg-muted" text="не дописан / пусто" />
        </div>
        <p className="text-xs text-muted-foreground">
          Это оценка: расход — по твоей анкете, 7 700 ккал ≈ 1 кг жира. Дни, где
          записано меньше половины обмена, не считаем — похоже, записано не всё.
          Вес на весах гуляет из-за воды, смотри на тренд.
        </p>
      </Card>
    </>
  )
}

function Bar({ day, max }: { day: DayBalance; max: number }) {
  const known = day.status === 'on' || day.status === 'off'
  const h = known ? Math.max(8, (Math.abs(day.balance) / max) * 100) : 8
  const label = `${fromIso(day.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}: ${
    day.status === 'today'
      ? 'сегодня, ещё идёт'
      : known
        ? `${day.balance > 0 ? '−' : '+'}${num(Math.abs(Math.round(day.balance)))} ккал`
        : day.status === 'incomplete'
          ? 'записано не всё'
          : 'нет записей'
  }`
  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        'flex-1 rounded-sm transition-[height] duration-500',
        day.status === 'on' && 'bg-matcha-cream',
        day.status === 'off' && 'bg-bubblegum-pink',
        (day.status === 'incomplete' || day.status === 'empty') && 'bg-muted',
        day.status === 'today' && 'border-2 border-dashed border-input',
      )}
      style={{ height: `${h}%` }}
    />
  )
}

function Legend({ className, text }: { className: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('size-2.5 rounded-sm', className)} />
      {text}
    </span>
  )
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-md bg-block p-3 sm:p-4">
      <span className="mono-label text-stage-muted">{label}</span>
      <span className="display truncate text-2xl sm:text-3xl">{value}</span>
      {hint && <span className="text-xs text-stage-muted">{hint}</span>}
    </div>
  )
}
