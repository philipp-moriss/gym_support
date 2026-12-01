import { Check, Plus, Trash2, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { EFFORT_ANSWERS, effortAnswer, type Entry } from '@/entities/entry'
import { unitShort, type Exercise } from '@/entities/program'
import { Button, Chip, Confirm, Input, Stepper } from '@/shared/ui'
import { useUpdateEntry, type EntryPatch } from '../model/use-update-entry'

/** Боль, с которой начинается слайдер после «Да». */
const FIRST_PAIN = 3

/**
 * Правка записи дневника в том же духе, что карточка на «Сегодня»: вес,
 * подходы таблетками, сложность кнопками «Как далось?», боль — только если
 * болело, заметка. Удаление — внизу, с подтверждением.
 */
export function EntryEditForm({
  entry,
  exercise,
  onDone,
  onDelete,
}: {
  entry: Entry
  exercise?: Exercise
  onDone: () => void
  /** Удалить запись; нет — кнопки удаления нет */
  onDelete?: () => void
}) {
  const update = useUpdateEntry()
  const weighted = (exercise ? exercise.step > 0 : true) || entry.weight > 0
  const unit =
    exercise && exercise.unit !== 'reps' ? unitShort[exercise.unit] : undefined
  const [weight, setWeight] = useState(entry.weight)
  // Подходы всегда списком: «3 × 12» без отметок раскладываем в [12, 12, 12].
  const [sets, setSets] = useState<number[]>(() =>
    entry.setReps?.length
      ? entry.setReps
      : Array.from({ length: Math.max(1, entry.sets) }, () => entry.reps),
  )
  // Сложность меняется только по нажатию: число старой записи не округляем зря.
  const [effort, setEffort] = useState(entry.effort)
  const [hurt, setHurt] = useState((entry.pain ?? 0) > 0)
  const [pain, setPain] = useState(entry.pain || FIRST_PAIN)
  const [notes, setNotes] = useState(entry.notes)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const valid = sets.length > 0 && sets.every((r) => r > 0)

  function save() {
    if (!valid) return
    const patch: EntryPatch = {
      weight: weighted ? weight : 0,
      setReps: sets,
      sets: sets.length,
      reps: Math.round(sets.reduce((a, r) => a + r, 0) / sets.length),
      effort,
      pain: hurt ? pain : 0,
      notes: notes.trim(),
    }
    update.mutate({ id: entry.id, patch }, { onSuccess: onDone })
  }

  return (
    <div className="fade-in flex flex-col gap-5 rounded-md bg-muted p-3">
      {weighted && (
        <Stepper
          label="Вес"
          unit="кг"
          value={weight}
          step={exercise?.step || 2.5}
          onChange={setWeight}
        />
      )}

      <Group label={unit ? `Подходы · ${unit}` : 'Подходы · повторы'}>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {sets.map((r, i) => (
            <span key={i} className="relative">
              <Input
                inputMode="numeric"
                aria-label={`Подход ${i + 1}`}
                value={r > 0 ? String(r) : ''}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/\D/g, '')) || 0
                  setSets((cur) => cur.map((x, j) => (j === i ? n : x)))
                }}
                className="h-11 w-16 rounded-full px-0 text-center font-mono text-lg font-bold"
              />
              {sets.length > 1 && (
                <button
                  type="button"
                  aria-label={`Убрать подход ${i + 1}`}
                  onClick={() =>
                    setSets((cur) => cur.filter((_, j) => j !== i))
                  }
                  className="absolute -top-1.5 -right-1.5 grid size-5 cursor-pointer place-items-center rounded-full bg-ink text-ink-foreground"
                >
                  <X className="size-3" strokeWidth={3} />
                </button>
              )}
            </span>
          ))}
          <button
            type="button"
            aria-label="Добавить подход"
            onClick={() => setSets((cur) => [...cur, cur.at(-1) || entry.reps])}
            className="grid size-11 cursor-pointer place-items-center rounded-full border-2 border-dashed border-input text-muted-foreground hover:border-ink hover:text-ink"
          >
            <Plus className="size-5" />
          </button>
        </div>
      </Group>

      <Group label="Как далось?">
        <div className="grid grid-cols-2 gap-2 pt-1">
          {EFFORT_ANSWERS.map((a) => (
            <Chip
              key={a.effort}
              active={
                effort !== null && effortAnswer(effort).effort === a.effort
              }
              onClick={() => setEffort(a.effort)}
            >
              {a.label}
            </Chip>
          ))}
        </div>
      </Group>

      <Group label="Болела спина?">
        <div className="flex flex-col gap-3 pt-1">
          <div className="flex gap-2">
            <Chip active={!hurt} onClick={() => setHurt(false)}>
              Нет
            </Chip>
            <Chip active={hurt} onClick={() => setHurt(true)}>
              Да
            </Chip>
          </div>
          {hurt && (
            <div className="fade-in flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={10}
                value={pain}
                aria-label="Насколько болело"
                onChange={(e) => setPain(Number(e.target.value))}
                className="pain-range flex-1"
              />
              <span className="font-mono text-sm whitespace-nowrap">
                <b className="text-lg">{pain}</b>/10
              </span>
            </div>
          )}
        </div>
      </Group>

      <Input
        placeholder="Заметка"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {update.isError && (
        <p className="text-sm font-semibold text-destructive">
          Не сохранилось — нет связи. Попробуй ещё раз.
        </p>
      )}

      {confirmDelete && onDelete ? (
        <Confirm
          danger
          text={`Удалить запись «${entry.exercise}»? Вернуть её не получится.`}
          onCancel={() => setConfirmDelete(false)}
        >
          <Button variant="destructive" size="sm" onClick={onDelete}>
            <Trash2 />
            Удалить
          </Button>
        </Confirm>
      ) : (
        <div className="flex items-center gap-2">
          <Button
            variant="ink"
            size="sm"
            onClick={save}
            disabled={update.isPending || !valid}
          >
            <Check strokeWidth={3} />
            Сохранить
          </Button>
          <Button variant="ghost" size="sm" onClick={onDone}>
            Отмена
          </Button>
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Удалить «${entry.exercise}»`}
              className="ml-auto size-9"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** Подпись над группой кнопок. Не `<label>`: клик мимо кнопок не должен нажимать первую. */
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <span className="mono-label text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}
