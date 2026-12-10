import { Check, Pencil } from 'lucide-react'
import { useState } from 'react'
import type { Draft, SetDone } from '@/entities/entry'
import {
  ExerciseTechnique,
  hasTechnique,
  TechniqueIcon,
  setsReps,
  unitShort,
  weightText,
  type Exercise,
} from '@/entities/program'
import { restTimer } from '@/features/rest-timer'
import { haptic } from '@/shared/lib'
import { Button, HapticOverlay } from '@/shared/ui'
import { EffortQuestion } from './effort-question'
import { SetTracker } from './set-tracker'

/** Между подходами: план одной строкой, подходы строками со своим весом, а после последнего — «Как далось?». */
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
  // Открытая строка подходов и правка следующего подхода до отметки.
  const [editing, setEditing] = useState<number | null>(null)
  const [nextEdit, setNextEdit] = useState<SetDone | null>(null)
  const { weight, sets, reps } = values
  const weighted = ex.step > 0
  const doneReps = values.setsDone ?? []
  const doneWeights = values.setsDoneWeights ?? []
  const done: SetDone[] = doneReps.map((r, i) => ({
    reps: r,
    weight: weighted ? (doneWeights[i] ?? weight) : 0,
  }))
  const plan: SetDone = { weight: weighted ? weight : 0, reps }
  // Следующий подход — с весом предыдущего: поменял вес раз — дальше так же.
  const next: SetDone = nextEdit ?? {
    weight: done.at(-1)?.weight ?? plan.weight,
    reps,
  }
  const allSetsDone = done.length > 0 && done.length >= sets

  const saveDone = (list: SetDone[]) =>
    onChange({
      setsDone: list.map((s) => s.reps),
      setsDoneWeights: list.map((s) => s.weight),
    })
  const markNext = () => {
    saveDone([...done, next])
    setNextEdit(null)
    setEditing(null)
    restTimer.start()
  }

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
        done={done}
        next={next}
        plan={plan}
        weighted={weighted}
        weightStep={ex.step || 2.5}
        repsLabel={
          ex.unit === 'reps'
            ? ex.perSide
              ? 'Повторы / сторона'
              : 'Повторы'
            : 'Время'
        }
        repsUnit={ex.unit === 'reps' ? undefined : unitShort[ex.unit]}
        editing={editing}
        onEdit={setEditing}
        onChangeDone={saveDone}
        onChangeNext={setNextEdit}
        onMarkNext={markNext}
        onAddSet={() => {
          setEditing(null)
          onChange({ sets: Math.max(sets, done.length) + 1 })
        }}
      />

      {allSetsDone ? (
        <EffortQuestion onAnswer={onAnswer} />
      ) : (
        <Button
          variant="ink"
          className="relative w-full"
          onClick={() => {
            haptic()
            markNext()
          }}
        >
          <Check strokeWidth={3} />
          Подход {done.length + 1} из {sets} сделан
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
