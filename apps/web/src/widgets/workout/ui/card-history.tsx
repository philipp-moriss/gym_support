import clsx from 'clsx'
import { ChevronRight, Repeat2, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { PainDot, repsText, type Entry } from '@/entities/entry'
import { setsReps, weightText, type Exercise } from '@/entities/program'
import { formatDay } from '@/shared/lib'
import { Button, Collapse, NumberedList } from '@/shared/ui'
import type { Suggestion } from '../model/suggest'

/** Почему такая нагрузка, нюансы, замена и прошлые разы — свёрнуто, пока не нужно. */
export function CardHistory({
  ex,
  suggestion,
  history,
  swap,
}: {
  ex: Exercise
  suggestion: Suggestion
  /** Прошлые записи, новые сверху */
  history: Entry[]
  swap?: { label: string; onSwap: () => void }
}) {
  const [open, setOpen] = useState(false)

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex cursor-pointer items-center justify-between gap-2 text-left text-sm font-semibold"
      >
        История и техника
        <ChevronRight
          className={clsx(
            'size-4 text-muted-foreground transition-transform duration-300',
            open && 'rotate-90',
          )}
        />
      </button>

      <Collapse open={open}>
        {open && (
          <div className="flex flex-col gap-4 pt-1">
            <div className="flex items-start gap-2 rounded-md bg-muted p-3 text-sm">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-[var(--magenta-punch)]" />
              <span>
                <b>{suggestion.reason}.</b>{' '}
                {suggestion.label && (
                  <span className="text-muted-foreground">
                    {suggestion.label}.
                  </span>
                )}
              </span>
            </div>

            {(ex.tips.length > 0 || swap) && (
              <div className="flex flex-col gap-2">
                {ex.tips.length > 0 && (
                  <h3 className="mono-label text-muted-foreground">Нюансы</h3>
                )}
                <NumberedList items={ex.tips} />
                {swap && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-1 max-w-full self-start"
                    onClick={swap.onSwap}
                  >
                    <Repeat2 />
                    <span className="truncate">{swap.label}</span>
                  </Button>
                )}
              </div>
            )}

            {history.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="mono-label text-muted-foreground">
                  Прошлые разы
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {history.slice(0, 3).map((e) => (
                    <li
                      key={e.id}
                      className="flex items-center justify-between gap-3 font-mono text-sm"
                    >
                      <span className="text-muted-foreground">
                        {formatDay(e.date, {
                          weekday: undefined,
                          month: 'short',
                        })}
                      </span>
                      <span className="flex-1 truncate text-right">
                        {ex.step > 0 && `${weightText(e.weight)} · `}
                        {e.setReps?.length
                          ? repsText(e)
                          : setsReps(ex, e.sets, e.reps)}
                      </span>
                      <PainDot pain={e.pain} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Collapse>
    </section>
  )
}
