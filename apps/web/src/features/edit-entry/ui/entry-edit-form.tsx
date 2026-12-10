import { Check, Plus, Trash2, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  EFFORT_ANSWERS,
  effortAnswer,
  entrySets,
  setsOfEntry,
  type Entry,
  type SetDone,
} from '@/entities/entry'
import { unitShort, type Exercise } from '@/entities/program'
import { Button, Chip, Confirm, Input } from '@/shared/ui'
import { useUpdateEntry, type EntryPatch } from '../model/use-update-entry'

/** Боль, с которой начинается слайдер после «Да». */
const FIRST_PAIN = 3

/**
 * Правка записи дневника в том же духе, что карточка на «Сегодня»: подходы
 * строками «вес · повторы», сложность кнопками «Как далось?», боль — только если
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
  // Подходы всегда списком: «3 × 12 · 40 кг» раскладываем в три подхода 40 × 12.
  const [sets, setSets] = useState<SetDone[]>(() => setsOfEntry(entry))
  // Что набирают в поле веса: «47,» — ещё не число, держим строкой.
  const [typing, setTyping] = useState<Record<number, string>>({})
  const patchSet = (i: number, patch: Partial<SetDone>) =>
    setSets((cur) => cur.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  // Сложность меняется только по нажатию: число старой записи не округляем зря.
  const [effort, setEffort] = useState(entry.effort)
  const [hurt, setHurt] = useState((entry.pain ?? 0) > 0)
  const [pain, setPain] = useState(entry.pain || FIRST_PAIN)
  const [notes, setNotes] = useState(entry.notes)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const valid = sets.length > 0 && sets.every((s) => s.reps > 0)

  function save() {
    if (!valid) return
    const patch: EntryPatch = {
      ...entrySets(
        sets.map((s) => ({ ...s, weight: weighted ? s.weight : 0 })),
      ),
      effort,
      pain: hurt ? pain : 0,
      notes: notes.trim(),
    }
    update.mutate({ id: entry.id, patch }, { onSuccess: onDone })
  }

  return (
    <div className="fade-in flex flex-col gap-5 rounded-md bg-muted p-3">
      <Group
        label={
          weighted
            ? `Подходы · вес и ${unit ?? 'повторы'}`
            : unit
              ? `Подходы · ${unit}`
              : 'Подходы · повторы'
        }
      >
        <div className="flex flex-col gap-2 pt-1">
          {sets.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-6 text-center font-mono text-sm font-bold text-muted-foreground">
                {i + 1}
              </span>
              {weighted && (
                <span className="relative flex-1">
                  <Input
                    inputMode="decimal"
                    aria-label={`Подход ${i + 1}: вес, кг`}
                    value={typing[i] ?? String(s.weight).replace('.', ',')}
                    onChange={(e) => {
                      const text = e.target.value.replace(/[^\d.,]/g, '')
                      setTyping((t) => ({ ...t, [i]: text }))
                      const n = Number(text.replace(',', '.'))
                      if (Number.isFinite(n))
                        patchSet(i, { weight: Math.min(2000, n) })
                    }}
                    onBlur={() =>
                      setTyping((t) => {
                        const rest = { ...t }
                        delete rest[i]
                        return rest
                      })
                    }
                    className="h-11 rounded-full pr-10 pl-4 font-mono text-lg font-bold"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-muted-foreground">
                    кг
                  </span>
                </span>
              )}
              <Input
                inputMode="numeric"
                aria-label={`Подход ${i + 1}: ${unit ?? 'повторы'}`}
                value={s.reps > 0 ? String(s.reps) : ''}
                onChange={(e) =>
                  patchSet(i, {
                    reps: Number(e.target.value.replace(/\D/g, '')) || 0,
                  })
                }
                className={
                  weighted
                    ? 'h-11 w-20 rounded-full px-0 text-center font-mono text-lg font-bold'
                    : 'h-11 flex-1 rounded-full px-4 font-mono text-lg font-bold'
                }
              />
              <button
                type="button"
                aria-label={`Убрать подход ${i + 1}`}
                disabled={sets.length < 2}
                onClick={() => {
                  setTyping({})
                  setSets((cur) => cur.filter((_, j) => j !== i))
                }}
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-background hover:text-ink disabled:invisible"
              >
                <X className="size-4" strokeWidth={3} />
              </button>
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="self-start"
            onClick={() =>
              setSets((cur) => [
                ...cur,
                cur.at(-1) ?? { weight: entry.weight, reps: entry.reps },
              ])
            }
          >
            <Plus />
            Подход
          </Button>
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
