import { Check } from 'lucide-react'
import {
  addDays,
  cn,
  num,
  plural,
  todayIso,
  weekday,
  weekdayShort,
} from '@/shared/lib'
import { Card } from '@/shared/ui'
import { AppleBuddy, type BuddyMood } from './apple-buddy'

/**
 * Серия записей еды: крупное число, неделя кружками и талисман, который
 * радуется серии. Подсказка — что сделать сегодня, чтобы её не потерять.
 */
export function StreakCard({
  dates,
  streak,
  best,
  readOnly,
}: {
  /** Дни с записями еды, YYYY-MM-DD */
  dates: ReadonlySet<string>
  streak: number
  best: number
  /** Тренер смотрит клиента: без призывов «запиши» */
  readOnly?: boolean
}) {
  const today = todayIso()
  const loggedToday = dates.has(today)
  // Последние 7 дней до сегодня: видно, как серия складывалась.
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6)
    return {
      label: weekdayShort[weekday(date)],
      date,
      state: dates.has(date)
        ? 'done'
        : date === today
          ? 'today'
          : date > today
            ? 'future'
            : 'missed',
    } as const
  })
  const mood: BuddyMood =
    streak === 0 ? 'sleepy' : streak >= 7 ? 'proud' : 'happy'
  const record = streak > 0 && streak >= best && best > 1

  const message = readOnly
    ? streak
      ? `Записывает еду ${num(streak)} ${plural(streak, ['день', 'дня', 'дней'])} подряд. Рекорд — ${num(best)}.`
      : 'Сейчас серии нет.'
    : !dates.size
      ? 'Запиши первую еду — начнём серию.'
      : streak === 0
        ? 'Серия прервалась. Запиши еду сегодня — начнём заново.'
        : !loggedToday
          ? 'Запиши еду сегодня, чтобы не прервать серию.'
          : record
            ? 'Это твой рекорд! Завтра — ещё на день больше.'
            : `Сегодня записано. Рекорд — ${num(best)} ${plural(best, ['день', 'дня', 'дней'])}.`

  return (
    <Card className="rise relative gap-4 overflow-hidden">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="mono-label text-muted-foreground">
            Серия записей
          </span>
          <span className="display text-7xl leading-none tabular-nums">
            {num(streak)}
          </span>
          <span className="text-lg leading-tight font-bold">
            {plural(streak, ['день', 'дня', 'дней'])} подряд
            {record && (
              <span className="mono-label ml-2 inline-block -rotate-3 rounded-full bg-accent px-2 py-0.5 align-middle">
                рекорд
              </span>
            )}
          </span>
        </div>
        <AppleBuddy
          mood={mood}
          flame={streak >= 3}
          className="-mt-1 -mr-2 size-32 shrink-0"
        />
      </div>

      <p className="text-[15px] leading-snug text-muted-foreground">
        {message}
      </p>

      <ol className="grid grid-cols-7 gap-1" aria-label="Последние 7 дней">
        {week.map((d, i) => (
          <li key={d.date} className="flex flex-col items-center gap-1.5">
            <span
              aria-label={`${d.label}: ${d.state === 'done' ? 'есть записи' : d.state === 'today' ? 'сегодня, пока нет' : d.state === 'future' ? 'впереди' : 'пропуск'}`}
              className={cn(
                'grid size-9 place-items-center rounded-full sm:size-10',
                d.state === 'done' && 'pop-in bg-ink text-bone-white',
                d.state === 'today' &&
                  'border-2 border-dashed border-ink bg-accent',
                d.state === 'missed' && 'bg-muted',
                d.state === 'future' && 'border-2 border-border',
              )}
              style={
                d.state === 'done'
                  ? { animationDelay: `${120 + i * 60}ms` }
                  : undefined
              }
            >
              {d.state === 'done' && (
                <Check className="size-5" strokeWidth={3} />
              )}
            </span>
            <span
              className={cn(
                'mono-label',
                d.date === today
                  ? 'text-card-foreground'
                  : 'text-muted-foreground',
              )}
            >
              {d.label}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  )
}
