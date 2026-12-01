import clsx from 'clsx'
import { Check, RotateCcw } from 'lucide-react'
import type { Draft } from '@/entities/entry'
import {
  setsReps,
  unitShort,
  weightText,
  type Exercise,
} from '@/entities/program'
import { Button, Input, Stepper } from '@/shared/ui'

/** Режим правки: нагрузка на сегодня, возврат к предложенной и заметка. Подходы в это время скрыты. */
export function CardEdit({
  ex,
  values,
  defaults,
  modified,
  onChange,
  onReset,
  onDone,
}: {
  ex: Exercise
  values: Draft
  defaults: Draft
  modified: boolean
  onChange: (patch: Partial<Draft>) => void
  onReset: () => void
  onDone: () => void
}) {
  const repsStep = ex.unit === 'sec' ? 5 : 1

  return (
    <div className="flex flex-col gap-4">
      <div
        className={clsx(
          'grid gap-3',
          ex.step > 0 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2',
        )}
      >
        {ex.step > 0 && (
          <Stepper
            label="Вес"
            unit="кг"
            value={values.weight}
            step={ex.step}
            onChange={(v) => onChange({ weight: v })}
          />
        )}
        <Stepper
          label="Подходы"
          value={values.sets}
          min={1}
          decimals={false}
          onChange={(v) => onChange({ sets: v })}
        />
        <Stepper
          label={
            ex.unit === 'reps'
              ? ex.perSide
                ? 'Повторы / сторона'
                : 'Повторы'
              : 'Время'
          }
          unit={ex.unit === 'reps' ? undefined : unitShort[ex.unit]}
          value={values.reps}
          min={1}
          step={repsStep}
          decimals={false}
          onChange={(v) => onChange({ reps: v })}
        />
      </div>

      {modified && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted p-2 pl-3">
          <span className="text-sm">
            По умолчанию:{' '}
            <b className="font-mono whitespace-nowrap">
              {ex.step > 0 && `${weightText(defaults.weight)} · `}
              {setsReps(ex, defaults.sets, defaults.reps)}
            </b>
          </span>
          <Button variant="outline" size="sm" onClick={onReset}>
            <RotateCcw />
            Вернуть по умолчанию
          </Button>
        </div>
      )}

      <Input
        placeholder="Заметка: техника, самочувствие…"
        value={values.notes}
        onChange={(e) => onChange({ notes: e.target.value })}
      />

      <Button variant="ink" className="w-full" onClick={onDone}>
        <Check strokeWidth={3} />
        Готово
      </Button>
    </div>
  )
}
