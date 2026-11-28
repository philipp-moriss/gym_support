import { muscles, type Muscle } from '@/entities/program'
import { Chip, Field, Input, Stepper } from '@/shared/ui'
import type { ImportedExercise } from '../model/types'

/** Правка упражнения из разбора: название, мышцы, вес, подходы, повторы. */
export function ExerciseEditor({
  value,
  onChange,
}: {
  value: ImportedExercise
  onChange: (next: ImportedExercise) => void
}) {
  const set = (patch: Partial<ImportedExercise>) =>
    onChange({ ...value, ...patch })
  return (
    <div className="rise flex flex-col gap-4 rounded-md bg-muted p-3">
      <Field label="Название">
        <Input
          value={value.name}
          maxLength={120}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      <Field label="Мышцы">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(muscles) as Muscle[]).map((m) => (
            <Chip
              key={m}
              active={value.muscle === m}
              className="h-8 px-3 text-xs"
              onClick={() => set({ muscle: m })}
            >
              {muscles[m].label}
            </Chip>
          ))}
        </div>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Chip
          active={value.weight === null}
          onClick={() => set({ weight: value.weight === null ? 10 : null })}
        >
          Свой вес
        </Chip>
        <Chip
          active={value.perSide}
          onClick={() => set({ perSide: !value.perSide })}
        >
          На сторону
        </Chip>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {value.weight !== null && (
          <Stepper
            label="Вес"
            unit="кг"
            step={value.weight < 10 ? 1 : 2.5}
            value={value.weight}
            onChange={(weight) => set({ weight: Math.min(weight, 1000) })}
          />
        )}
        <Stepper
          label="Подходы"
          decimals={false}
          min={1}
          value={value.sets}
          onChange={(sets) => set({ sets: Math.min(sets, 10) })}
        />
        <Stepper
          label="Повторы от"
          decimals={false}
          min={1}
          value={value.repsMin}
          onChange={(repsMin) =>
            set({ repsMin, repsMax: Math.max(repsMin, value.repsMax) })
          }
        />
        <Stepper
          label="до"
          decimals={false}
          min={value.repsMin}
          value={value.repsMax}
          onChange={(repsMax) => set({ repsMax })}
        />
      </div>
    </div>
  )
}
