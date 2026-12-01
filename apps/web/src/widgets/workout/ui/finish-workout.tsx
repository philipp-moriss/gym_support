import { useIsMutating, useQuery } from '@tanstack/react-query'
import { Check, Flag, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { dayNotesQuery, PAIN_LIMIT, type Entry } from '@/entities/entry'
import { muscles, type Exercise } from '@/entities/program'
import { useSaveDayNote } from '@/features/edit-day-note'
import { useDrafts } from '@/features/edit-draft'
import { useUpdateEntry } from '@/features/edit-entry'
import { logEntryMutationKey } from '@/features/log-entry'
import { Button, Chip, Textarea, Sheet } from '@/shared/ui'
import { entryFromSets, type LogValues } from '../model/log-values'

/** Боль у только что отмеченного упражнения: дальше двигает слайдер. */
const FIRST_PAIN = 3

/**
 * Итоги дня, боль в спине по упражнениям и заметка к тренировке. Начатые
 * упражнения записываются с фактическими подходами, нетронутые пропускаются.
 * Можно открыть ещё раз и поправить.
 */
export function FinishWorkout({
  date,
  items,
  todayEntries,
  onSave,
  onFinished,
}: {
  /** Сегодня, YYYY-MM-DD */
  date: string
  /** Упражнения тренировки дня */
  items: Exercise[]
  /** Все записи за сегодня */
  todayEntries: Entry[]
  /** Записать упражнение без побочных эффектов (таймер, раскрытие следующего) */
  onSave: (ex: Exercise, values: LogValues) => void
  onFinished: () => void
}) {
  const { drafts, clearMany } = useDrafts()
  const { data: dayNotes } = useQuery(dayNotesQuery())
  const updateEntry = useUpdateEntry()
  const saveDayNote = useSaveDayNote()
  const [open, setOpen] = useState(false)
  const [hurt, setHurt] = useState(false)
  /** exerciseId → боль 1–10; нет в списке — не болело. */
  const [pains, setPains] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  // Пока записи создаются, у них временные id — править боль рано.
  const creating = useIsMutating({ mutationKey: logEntryMutationKey }) > 0
  const busy = saving || creating

  const savedNote = dayNotes?.find((n) => n.date === date)?.text ?? ''
  const doneIds = new Set(todayEntries.map((e) => e.exerciseId))
  const done = items.filter((ex) => doneIds.has(ex.id))
  const started = items.filter(
    (ex) => !doneIds.has(ex.id) && (drafts[ex.id]?.setsDone?.length ?? 0) > 0,
  )
  const skipped = items.filter(
    (ex) => !doneIds.has(ex.id) && !started.includes(ex),
  )
  // Боль можно отметить на том, что делал сегодня.
  const trained = [...done, ...started]

  if (todayEntries.length === 0 && started.length === 0) return null

  const painFor = (exerciseId: string | null) =>
    hurt && exerciseId ? (pains[exerciseId] ?? 0) : 0

  const openSheet = () => {
    // Показываем то, что уже сохранено: боль из записей и заметку дня.
    const saved: Record<string, number> = {}
    for (const e of todayEntries)
      if (e.exerciseId && (e.pain ?? 0) > 0)
        saved[e.exerciseId] = Math.max(saved[e.exerciseId] ?? 0, e.pain ?? 0)
    setPains(saved)
    setHurt(Object.keys(saved).length > 0)
    setNote(savedNote)
    setFailed(false)
    setOpen(true)
  }

  const toggle = (id: string) =>
    setPains(({ [id]: was, ...rest }) =>
      was === undefined ? { ...rest, [id]: FIRST_PAIN } : rest,
    )

  const finish = async () => {
    setSaving(true)
    setFailed(false)
    for (const ex of started)
      // Черновик старого формата мог быть без заметки.
      onSave(ex, {
        ...entryFromSets(
          ex,
          { ...drafts[ex.id], notes: drafts[ex.id].notes ?? '' },
          null,
        ),
        pain: painFor(ex.id),
      })
    clearMany(started.map((ex) => ex.id))
    const results = await Promise.allSettled([
      // Временные записи не правим — их id ещё не настоящие.
      ...todayEntries
        .filter(
          (e) =>
            !e.id.startsWith('temp-') &&
            (e.pain ?? 0) !== painFor(e.exerciseId),
        )
        .map((e) =>
          updateEntry.mutateAsync({
            id: e.id,
            patch: { pain: painFor(e.exerciseId) },
          }),
        ),
      ...(note.trim() !== savedNote
        ? [saveDayNote.mutateAsync({ date, text: note })]
        : []),
    ])
    setSaving(false)
    if (results.some((r) => r.status === 'rejected')) {
      // Лист остаётся открытым: повтор отправит только то, что ещё не совпало.
      setFailed(true)
      return
    }
    setOpen(false)
    onFinished()
  }

  return (
    <>
      <Button variant="highlight" className="self-center" onClick={openSheet}>
        <Flag />
        Завершить тренировку
      </Button>

      {open && (
        <Sheet label="Завершить тренировку" onClose={() => setOpen(false)}>
          <div className="-mx-1 flex max-h-[68dvh] flex-col gap-5 overflow-y-auto px-1">
            <h2 className="display text-2xl">Завершить тренировку</h2>
            <div className="flex flex-col gap-1 text-[15px]">
              <p>
                Сделано <b>{done.length}</b> из {items.length}.
              </p>
              {started.length > 0 && (
                <p>
                  Начато: {started.map((ex) => ex.short).join(', ')} — запишем
                  сделанные подходы.
                </p>
              )}
              {skipped.length > 0 && (
                <p className="text-muted-foreground">
                  Пропущено: {skipped.map((ex) => ex.short).join(', ')}
                </p>
              )}
            </div>

            <section className="flex flex-col gap-3">
              <span className="mono-label text-muted-foreground">
                Болела спина?
              </span>
              <div className="flex gap-2">
                <Chip active={!hurt} onClick={() => setHurt(false)}>
                  Нет
                </Chip>
                <Chip active={hurt} onClick={() => setHurt(true)}>
                  Да
                </Chip>
              </div>

              {hurt && (
                <div className="fade-in flex flex-col gap-3">
                  <span className="text-sm text-muted-foreground">
                    На каких упражнениях?
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {trained.map((ex) => (
                      <Chip
                        key={ex.id}
                        active={pains[ex.id] !== undefined}
                        onClick={() => toggle(ex.id)}
                        className="h-9 px-3"
                      >
                        <span
                          className="mr-1.5 inline-block size-2.5 rounded-full"
                          style={{ background: muscles[ex.muscle].color }}
                        />
                        {ex.short}
                      </Chip>
                    ))}
                  </div>

                  {trained
                    .filter((ex) => pains[ex.id] !== undefined)
                    .map((ex) => (
                      <PainSlider
                        key={ex.id}
                        label={ex.short}
                        value={pains[ex.id]}
                        onChange={(v) =>
                          setPains((p) => ({ ...p, [ex.id]: v }))
                        }
                      />
                    ))}
                </div>
              )}
            </section>

            <label className="flex flex-col gap-2">
              <span className="mono-label text-muted-foreground">
                Заметка к тренировке
              </span>
              <Textarea
                value={note}
                maxLength={2000}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Плохо спал, спина ныла с утра…"
              />
            </label>
          </div>

          {failed && (
            <p className="text-sm font-semibold text-destructive">
              Не сохранилось — нет связи. Попробуй ещё раз.
            </p>
          )}
          <Button
            variant="ink"
            className="w-full"
            disabled={busy}
            onClick={finish}
          >
            {busy ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Check strokeWidth={3} />
            )}
            {busy ? 'Сохраняю…' : 'Готово'}
          </Button>
        </Sheet>
      )}
    </>
  )
}

function PainSlider({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="flex flex-col gap-2 rounded-md bg-muted p-3">
      <span className="flex items-baseline justify-between gap-2">
        <span className="truncate text-sm font-semibold">{label}</span>
        <span className="font-mono text-sm whitespace-nowrap">
          <b className="text-lg">{value}</b>/10
        </span>
      </span>
      <input
        type="range"
        min={1}
        max={10}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="pain-range"
      />
      {value >= PAIN_LIMIT && (
        <span className="text-sm text-destructive">
          Снизим нагрузку в следующий раз
        </span>
      )}
    </label>
  )
}
