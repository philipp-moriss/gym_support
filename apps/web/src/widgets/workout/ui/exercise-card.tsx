import clsx from 'clsx'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Equal,
  Pencil,
  Plus,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { repsText, type Draft, type Entry } from '@/entities/entry'
import {
  ExerciseIcon,
  muscles,
  setsReps,
  type Exercise,
} from '@/entities/program'
import { useDraft } from '@/features/edit-draft'
import { num } from '@/shared/lib'
import { Button, Collapse } from '@/shared/ui'
import { entryFromSets, type LogValues } from '../model/log-values'
import type { Suggestion, Tone } from '../model/suggest'
import { CardEdit } from './card-edit'
import { CardHistory } from './card-history'
import { CardTrain } from './card-train'
import { Confetti } from './confetti'
import { ProgressOffer } from './progress-offer'

const toneBadge: Record<
  Exclude<Tone, 'plan'>,
  { text: string; icon: typeof ArrowDown; className: string }
> = {
  down: { text: 'легче', icon: ArrowDown, className: 'bg-bubblegum-pink' },
  hold: { text: 'повтор', icon: Equal, className: 'bg-buttery-yellow' },
  up: { text: 'больше', icon: ArrowUp, className: 'bg-matcha-cream' },
}

export function ExerciseCard({
  ex,
  suggestion,
  open,
  onToggle,
  today,
  history,
  swap,
  onLog,
  index,
}: {
  ex: Exercise
  suggestion: Suggestion
  open: boolean
  onToggle: () => void
  /** Записи этого упражнения за сегодня */
  today: Entry[]
  /** Прошлые записи, новые сверху */
  history: Entry[]
  swap?: { label: string; onSwap: () => void }
  onLog: (values: LogValues) => void
  index: number
}) {
  const done = today.length > 0
  const muscle = muscles[ex.muscle]
  const [burst, setBurst] = useState(0)
  const ref = useRef<HTMLElement>(null)

  // Правки формы хранятся в черновике: переживают переход к другому упражнению и перезагрузку
  const { draft, save, clear } = useDraft(ex.id)
  const defaults: Draft = {
    weight: suggestion.weight,
    sets: suggestion.sets,
    reps: suggestion.reps,
    // Боль спрашивает «Завершить тренировку» — одна на все записи дня.
    pain: 0,
    effort: 5,
    notes: '',
  }
  // Слияние с defaults: черновик старого формата (без effort) не ломает форму
  const values: Draft = { ...defaults, ...draft }
  // Прогресс предлагаем, а не применяем: пока не ответил — спрашиваем при открытии.
  const offer = suggestion.offer
  const kept = !!offer && values.progress === 'keep'
  const asking = open && !!offer && !done && !values.progress
  const badge =
    suggestion.tone !== 'plan' && !kept ? toneBadge[suggestion.tone] : null
  // «Изменено» — только нагрузка: сложность, боль и заметка — отметки за сегодня, а не правка плана.
  const modified =
    !!draft &&
    (['weight', 'sets', 'reps'] as const).some((k) => values[k] !== defaults[k])

  // Раскрытую карточку подтягиваем в кадр, когда она открылась сама после «Сделано»
  useEffect(() => {
    if (open)
      setTimeout(
        () =>
          ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }),
        340,
      )
  }, [open])

  return (
    <article
      ref={ref}
      className={clsx(
        'rise relative rounded-md text-card-foreground transition-colors duration-300',
        done
          ? 'bg-[color-mix(in_srgb,var(--matcha-cream)_45%,var(--bone-white))]'
          : 'bg-card',
      )}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      {burst > 0 && <Confetti key={burst} />}

      {asking && (
        <ProgressOffer
          ex={ex}
          suggestion={suggestion}
          onUp={() => save({ ...values, progress: 'up' })}
          onKeep={() =>
            save({
              ...values,
              weight: offer.keep.weight,
              reps: offer.keep.reps,
              progress: 'keep',
            })
          }
        />
      )}

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-3 p-4 text-left"
      >
        <span
          className="relative grid size-11 shrink-0 place-items-center rounded-full text-ink"
          style={{ background: muscle.color }}
        >
          {done ? (
            <Check className="pop-in size-6" strokeWidth={3} />
          ) : (
            <ExerciseIcon ex={ex} className="size-5" />
          )}
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span
            className={clsx(
              'line-clamp-2 text-[17px] font-bold leading-tight',
              done && 'line-through decoration-2 opacity-70',
            )}
          >
            {ex.short}
          </span>
          <span className="flex items-center gap-2">
            <span className="mono-label text-muted-foreground">
              {muscle.label}
            </span>
            {badge && (
              <span
                className={clsx(
                  'mono-label inline-flex items-center gap-1 rounded-full px-2 py-1 text-ink',
                  badge.className,
                )}
              >
                <badge.icon className="size-3" strokeWidth={3} />
                {badge.text}
              </span>
            )}
            {!done && (values.setsDone?.length ?? 0) > 0 && (
              <span className="mono-label rounded-full bg-hi-vis-yellow px-2 py-1 text-ink">
                {values.setsDone!.length}/{values.sets}
              </span>
            )}
            {modified && (
              <span className="mono-label inline-flex items-center gap-1 rounded-full bg-[var(--lilac)] px-2 py-1 text-ink">
                <Pencil className="size-3" strokeWidth={3} />
                изменено
              </span>
            )}
          </span>
        </span>

        {/* «на сторону» — отдельной строкой: схема не съедает название. */}
        <span className="flex shrink-0 flex-col items-end gap-1 text-right">
          {ex.step > 0 && (
            <span className="display text-2xl tabular-nums">
              {values.weight > 0 ? (
                <>
                  {num(values.weight)}
                  <span className="ml-0.5 text-base">кг</span>
                </>
              ) : (
                <span className="text-lg">без веса</span>
              )}
            </span>
          )}
          <span
            className={clsx(
              'font-mono text-sm text-muted-foreground',
              ex.step === 0 && 'text-base font-bold text-ink',
            )}
          >
            {setsReps({ ...ex, perSide: false }, values.sets, values.reps)}
          </span>
          {ex.perSide && ex.unit === 'reps' && (
            <span className="mono-label text-muted-foreground">на сторону</span>
          )}
        </span>

        <ChevronDown
          className={clsx(
            'size-5 shrink-0 text-muted-foreground transition-transform duration-300',
            open && 'rotate-180',
          )}
        />
      </button>

      <Collapse open={open}>
        {open && (
          <Details
            ex={ex}
            suggestion={
              kept
                ? {
                    ...suggestion,
                    reason: 'Решил закрепить прошлую нагрузку',
                    label: undefined,
                  }
                : suggestion
            }
            today={today}
            history={history}
            swap={swap}
            values={values}
            defaults={defaults}
            modified={modified}
            onChange={(patch) => save({ ...values, ...patch })}
            onReset={() =>
              save({
                ...values,
                weight: defaults.weight,
                sets: defaults.sets,
                reps: defaults.reps,
                // Вернул предложенное — значит, берёт прогресс.
                ...(offer && { progress: 'up' as const }),
              })
            }
            onLog={(v) => {
              onLog(v)
              clear()
              setBurst((b) => b + 1)
            }}
          />
        )}
      </Collapse>
    </article>
  )
}

function Details({
  ex,
  suggestion,
  today,
  history,
  swap,
  values,
  defaults,
  modified,
  onChange,
  onReset,
  onLog,
}: {
  ex: Exercise
  suggestion: Suggestion
  today: Entry[]
  history: Entry[]
  swap?: { label: string; onSwap: () => void }
  values: Draft
  defaults: Draft
  modified: boolean
  onChange: (patch: Partial<Draft>) => void
  onReset: () => void
  onLog: (values: LogValues) => void
}) {
  // Карандаш переключает карточку в правку: подходы скрыты, случайный тап не сдвинет вес.
  const [editing, setEditing] = useState(false)
  // Упражнение уже записано: форма скрыта, пока не нажали «Записать ещё раз».
  const [again, setAgain] = useState(false)
  const showForm = today.length === 0 || again

  return (
    <div className="flex flex-col gap-4 px-[17px] pb-[17px]">
      {today.length > 0 && (
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Check className="size-4" strokeWidth={3} />
          Сегодня записано:{' '}
          {today
            .map(
              (e) =>
                `${ex.step > 0 ? `${num(e.weight)} кг · ` : ''}${repsText(e)}`,
            )
            .join(', ')}
        </p>
      )}

      {!showForm ? (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setAgain(true)}
        >
          <Plus />
          Записать ещё раз
        </Button>
      ) : editing ? (
        <CardEdit
          ex={ex}
          values={values}
          defaults={defaults}
          modified={modified}
          onChange={onChange}
          onReset={onReset}
          onDone={() => setEditing(false)}
        />
      ) : (
        <CardTrain
          ex={ex}
          values={values}
          onChange={onChange}
          onEdit={() => setEditing(true)}
          onAnswer={(effort) => {
            onLog(entryFromSets(ex, values, effort))
            setAgain(false)
          }}
        />
      )}

      <CardHistory
        ex={ex}
        suggestion={suggestion}
        history={history}
        swap={swap}
      />
    </div>
  )
}
