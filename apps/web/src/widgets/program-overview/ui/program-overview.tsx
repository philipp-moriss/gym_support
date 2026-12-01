import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { adaptiveEntries, type Entry } from '@/entities/entry'
import {
  CYCLE_WEEKS,
  ExerciseTitle,
  MuscleDot,
  hasBase,
  muscles,
  nextWorkout,
  programWeek,
  setsReps,
  weekPlanFor,
  type Exercise,
  type Program,
} from '@/entities/program'
import { useScopedRoutes } from '@/shared/config'
import { cn, num, todayIso, weekdayShort } from '@/shared/lib'
import { Card, Chip } from '@/shared/ui'

/** Упражнения программы только для чтения: что и с каким весом в следующий раз. */
export function ProgramOverview({
  program,
  entries,
}: {
  program: Program
  entries: Entry[]
}) {
  const { exercises, settings } = program
  const adaptive = adaptiveEntries(entries, settings.resetAt)
  const routes = useScopedRoutes()
  const week = Math.min(programWeek(settings, todayIso()), CYCLE_WEEKS)
  // Неделя для просмотра: что будет у упражнений с планом по неделям.
  const [shown, setShown] = useState(week)
  const weekly = exercises.some((e) => !hasBase(e))
  const previewing = weekly && shown !== week
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const warmup = exercises.filter((e) => e.group === 'warmup')
  const main = exercises.filter((e) => e.group === 'main')
  const extra = exercises.filter((e) => e.group === 'extra')

  return (
    <Card className="gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="display text-2xl">
            {routes.clientId ? 'Упражнения' : 'Мои упражнения'}
          </h2>
          <span className="mono-label text-muted-foreground">
            {previewing
              ? `Неделя ${shown} — что изменится`
              : 'На следующую тренировку'}
          </span>
        </div>
        <Link
          to={routes.planExercises}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border-2 border-ink px-3.5 text-sm font-bold"
        >
          {exercises.length ? (
            <Pencil className="size-4" />
          ) : (
            <Plus className="size-4" />
          )}
          {exercises.length ? 'Изменить' : 'Добавить'}
        </Link>
      </div>

      {weekly && (
        <div className="grid grid-cols-4 gap-1.5" aria-label="Неделя цикла">
          {Array.from({ length: CYCLE_WEEKS }, (_, i) => i + 1).map((n) => (
            <Chip
              key={n}
              active={n === shown}
              onClick={() => setShown(n)}
              className="h-9 px-0"
            >
              Нед {n}
              {n === week && <span className="sr-only"> (сейчас)</span>}
              {n === week && n !== shown && (
                <span className="absolute -top-1 right-2 size-2 rounded-full bg-accent" />
              )}
            </Chip>
          ))}
        </div>
      )}

      {exercises.length === 0 && (
        <p className="rounded-md bg-muted p-4 text-[15px]">
          Пока ни одного упражнения. Нажми «Добавить» — веса, подходы и дни
          настраиваются там же.
        </p>
      )}

      {[
        { title: 'Разминка', items: warmup },
        { title: 'Основная часть', items: main },
        { title: 'В конце', items: extra },
      ]
        .filter((g) => g.items.length)
        .map((g) => (
          <section key={g.title} className="flex flex-col">
            <h3 className="mono-label pb-1 text-muted-foreground">{g.title}</h3>
            {g.items.map((ex) => (
              <Row
                key={ex.id}
                ex={ex}
                week={shown}
                current={week}
                entries={adaptive}
                replaces={
                  ex.alternativeOf
                    ? byId.get(ex.alternativeOf)?.short
                    : undefined
                }
              />
            ))}
          </section>
        ))}
    </Card>
  )
}

function Row({
  ex,
  week,
  current,
  entries,
  replaces,
}: {
  ex: Exercise
  /** Показываемая неделя */
  week: number
  /** Текущая неделя цикла */
  current: number
  entries: Entry[]
  replaces?: string
}) {
  const p = hasBase(ex)
    ? nextWorkout(ex, entries, todayIso())
    : { ...weekPlanFor(ex, week), label: weekPlanFor(ex, week).label }
  const weight =
    hasBase(ex) || (p.weight ?? 0) > 0 ? `${num(p.weight ?? 0)} кг` : null
  const label = 'label' in p ? p.label : undefined
  // План этой недели отличается от текущей — подсвечиваем.
  const changed =
    !hasBase(ex) &&
    week !== current &&
    JSON.stringify(weekPlanFor(ex, week)) !==
      JSON.stringify(weekPlanFor(ex, current))
  return (
    <div className="flex items-center gap-3 border-t border-border py-3 first-of-type:border-t-0">
      <MuscleDot muscle={ex.muscle} />
      <ExerciseTitle
        ex={ex}
        title={ex.short}
        subtitle={
          <span className="truncate text-xs text-muted-foreground">
            {muscles[ex.muscle].label}
            {ex.days.length > 0 &&
              ` · ${ex.days.map((d) => weekdayShort[d]).join(', ')}`}
            {replaces && ` · замена для «${replaces}»`}
            {!weight && label && ` · ${label}`}
            {hasBase(ex) && week !== current && ' · растёт сам'}
          </span>
        }
      />
      <div
        className={cn(
          'flex shrink-0 flex-col items-end rounded-md transition-colors',
          changed && '-mr-1.5 bg-accent px-1.5 py-0.5',
        )}
      >
        {weight && <span className="font-mono font-bold">{weight}</span>}
        <span className="font-mono text-xs text-muted-foreground">
          {setsReps(
            ex,
            p.sets,
            p.reps,
            p.reps < (p.repsMax ?? 0) ? p.repsMax : undefined,
          )}
        </span>
      </div>
    </div>
  )
}
