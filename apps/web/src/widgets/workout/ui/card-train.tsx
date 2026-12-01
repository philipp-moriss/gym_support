import { Check, Pencil } from 'lucide-react'
import { useState } from 'react'
import type { Draft } from '@/entities/entry'
import {
  ExerciseTechnique,
  hasTechnique,
  TechniqueIcon,
  setsReps,
  weightText,
  type Exercise,
} from '@/entities/program'
import { restTimer } from '@/features/rest-timer'
import { haptic } from '@/shared/lib'
import { Button, HapticOverlay } from '@/shared/ui'
import { EffortQuestion } from './effort-question'
import { SetTracker } from './set-tracker'

/** Между подходами: нагрузка одной строкой, подходы, а после последнего — «Как далось?». */
export function CardTrain({
  ex,
  values,
  onChange,
  onEdit,
  onAnswer,
}: {
  ex: Exercise
  values: Draft
  onChange: (patch: Partial<Draft>) => void
  onEdit: () => void
  /** Ответ на «Как далось?» — сложность 0–10, сохраняет запись. */
  onAnswer: (effort: number) => void
}) {
  const [showTechnique, setShowTechnique] = useState(false)
  const { weight, sets, reps } = values
  const setsDone = values.setsDone ?? []
  const allSetsDone = setsDone.length > 0 && setsDone.length >= sets

  return (
    <div className="flex flex-col gap-4">
      {/* Не влезает «7,5 кг · 4 × 15 на сторону» — переносится, карандаш остаётся справа. */}
      <div className="flex items-center justify-between gap-2">
        <b className="font-mono">
          {ex.step > 0 && (
            <span className="whitespace-nowrap">{weightText(weight)} · </span>
          )}
          <span className="whitespace-nowrap">{setsReps(ex, sets, reps)}</span>
        </b>
        <span className="flex shrink-0 gap-1">
          {hasTechnique(ex) && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Как делать"
              className="size-9"
              onClick={() => setShowTechnique(true)}
            >
              <TechniqueIcon technique={ex} />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Изменить нагрузку и заметку"
            className="size-9"
            onClick={onEdit}
          >
            <Pencil />
          </Button>
        </span>
      </div>

      <SetTracker
        planned={sets}
        reps={reps}
        repsLabel={ex.unit === 'reps' ? 'Повторы' : 'Время'}
        done={setsDone}
        onChange={(next) => onChange({ setsDone: next })}
        onSetDone={() => restTimer.start()}
      />

      {allSetsDone ? (
        <EffortQuestion onAnswer={onAnswer} />
      ) : (
        <Button
          variant="ink"
          className="relative w-full"
          onClick={() => {
            haptic()
            onChange({ setsDone: [...setsDone, reps] })
            restTimer.start()
          }}
        >
          <Check strokeWidth={3} />
          Подход {setsDone.length + 1} из {sets} сделан
          <HapticOverlay />
        </Button>
      )}

      {showTechnique && (
        <ExerciseTechnique
          technique={ex}
          onClose={() => setShowTechnique(false)}
        />
      )}
    </div>
  )
}
