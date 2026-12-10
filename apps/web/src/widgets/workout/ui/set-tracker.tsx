import clsx from 'clsx'
import { Check, Plus, Trash2, X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { SetDone } from '@/entities/entry'
import { haptic, num } from '@/shared/lib'
import { Button, HapticOverlay, Stepper } from '@/shared/ui'

/**
 * Подходы строками «№ · вес · повторы»: сделанные закрашены, следующий и
 * остальные — бледно, как по плану. Тап по сделанному — поправить его вес и
 * повторы или убрать; тап по следующему — задать вес и повторы до отметки.
 */
export function SetTracker({
  planned,
  done,
  next,
  plan,
  weighted,
  weightStep,
  repsLabel,
  repsUnit,
  editing,
  onEdit,
  onChangeDone,
  onChangeNext,
  onMarkNext,
  onAddSet,
}: {
  /** Сколько подходов по плану */
  planned: number
  /** Сделанные подходы, по порядку */
  done: SetDone[]
  /** Каким будет следующий подход */
  next: SetDone
  /** Подход по плану — для бледных строк после следующего */
  plan: SetDone
  /** Есть вес у упражнения */
  weighted: boolean
  weightStep: number
  /** «Повторы», «Повторы / сторона», «Время» */
  repsLabel: string
  /** «с», «мин» — у упражнений на время */
  repsUnit?: string
  /** Какая строка открыта на правку; null — никакая */
  editing: number | null
  onEdit: (row: number | null) => void
  onChangeDone: (done: SetDone[]) => void
  onChangeNext: (next: SetDone) => void
  /** Отметить следующий подход (и запустить отдых) */
  onMarkNext: () => void
  /** Ещё один подход сверх плана */
  onAddSet: () => void
}) {
  const rows = Array.from({ length: Math.max(planned, done.length) }, (_, i) =>
    i < done.length
      ? done[i]
      : i === done.length
        ? next
        : // Дальше по плану, но с весом следующего: поднял вес — остальные за ним.
          { ...plan, weight: next.weight },
  )
  const repsText = (r: number) => (repsUnit ? `${r} ${repsUnit}` : String(r))

  return (
    <div className="flex flex-col gap-2">
      <div
        className={clsx(
          'grid items-center gap-2 px-1',
          weighted ? 'grid-cols-[2.5rem_1fr_1fr]' : 'grid-cols-[2.5rem_1fr]',
        )}
      >
        <span className="mono-label text-center text-muted-foreground">№</span>
        {weighted && (
          <span className="mono-label text-muted-foreground">Вес</span>
        )}
        <span className="mono-label text-muted-foreground">{repsLabel}</span>
      </div>

      {rows.map((set, i) => {
        const isDone = i < done.length
        const isNext = i === done.length
        const open = editing === i
        return (
          <div key={i} className="flex flex-col gap-2">
            <button
              type="button"
              disabled={!isDone && !isNext}
              aria-expanded={open}
              aria-label={
                isDone
                  ? `Подход ${i + 1}: ${weighted ? `${num(set.weight)} кг, ` : ''}${repsText(set.reps)}, изменить`
                  : isNext
                    ? `Подход ${i + 1}: задать вес и повторы`
                    : `Подход ${i + 1} по плану`
              }
              onClick={() => onEdit(open ? null : i)}
              className={clsx(
                'grid items-center gap-2 rounded-full text-left transition-transform',
                weighted
                  ? 'grid-cols-[2.5rem_1fr_1fr]'
                  : 'grid-cols-[2.5rem_1fr]',
                (isDone || isNext) && 'cursor-pointer active:scale-[0.98]',
              )}
            >
              <span
                className={clsx(
                  'grid size-10 place-items-center rounded-full font-mono text-base font-bold',
                  isDone
                    ? 'pop-in bg-ink text-ink-foreground'
                    : isNext
                      ? 'border-2 border-dashed border-ink text-ink'
                      : 'border-2 border-dashed border-input text-muted-foreground',
                  open && 'ring-4 ring-accent',
                )}
              >
                {isDone ? <Check className="size-5" strokeWidth={3} /> : i + 1}
              </span>
              {weighted && (
                <Cell done={isDone} next={isNext} open={open}>
                  {set.weight > 0 ? `${num(set.weight)} кг` : 'без веса'}
                </Cell>
              )}
              <Cell done={isDone} next={isNext} open={open}>
                {repsText(set.reps)}
              </Cell>
            </button>

            {open && (
              <div className="fade-in flex flex-col gap-3 rounded-md bg-muted p-3">
                <div
                  className={clsx(
                    'grid gap-3',
                    weighted ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1',
                  )}
                >
                  {weighted && (
                    <Stepper
                      label={`Подход ${i + 1}: вес`}
                      unit="кг"
                      value={set.weight}
                      step={weightStep}
                      onChange={(weight) =>
                        isDone
                          ? onChangeDone(
                              done.map((s, j) =>
                                j === i ? { ...s, weight } : s,
                              ),
                            )
                          : onChangeNext({ ...set, weight })
                      }
                    />
                  )}
                  <Stepper
                    label={`Подход ${i + 1}: ${repsLabel.toLowerCase()}`}
                    unit={repsUnit}
                    value={set.reps}
                    min={0}
                    decimals={false}
                    onChange={(reps) =>
                      isDone
                        ? onChangeDone(
                            done.map((s, j) => (j === i ? { ...s, reps } : s)),
                          )
                        : onChangeNext({ ...set, reps })
                    }
                  />
                </div>
                {isDone ? (
                  <div className="flex gap-2">
                    <Button
                      variant="ink"
                      size="sm"
                      onClick={() => onEdit(null)}
                    >
                      <Check strokeWidth={3} />
                      Готово
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onChangeDone(done.filter((_, j) => j !== i))
                        onEdit(null)
                      }}
                    >
                      <Trash2 />
                      Убрать подход
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      variant="ink"
                      size="sm"
                      className="relative"
                      onClick={() => {
                        haptic()
                        onMarkNext()
                      }}
                    >
                      <Check strokeWidth={3} />
                      Подход сделан
                      <HapticOverlay />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(null)}
                    >
                      <X />
                      Закрыть
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}

      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => {
          haptic()
          onAddSet()
        }}
      >
        <Plus />
        Подход
      </Button>
    </div>
  )
}

function Cell({
  done,
  next,
  open,
  children,
}: {
  done: boolean
  next: boolean
  open: boolean
  children: ReactNode
}) {
  return (
    <span
      className={clsx(
        'flex h-10 items-center rounded-full px-4 font-mono text-base tabular-nums',
        done
          ? 'bg-[color-mix(in_srgb,var(--matcha-cream)_55%,transparent)] font-bold text-ink'
          : next
            ? 'border-2 border-ink font-semibold text-ink'
            : 'border-2 border-dashed border-input text-muted-foreground',
        open && 'ring-4 ring-accent',
      )}
    >
      {children}
    </span>
  )
}
