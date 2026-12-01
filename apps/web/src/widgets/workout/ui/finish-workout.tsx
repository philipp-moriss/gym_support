import { useIsMutating } from '@tanstack/react-query'
import { Check, Flag, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { PAIN_LIMIT, type Entry } from '@/entities/entry'
import type { Exercise } from '@/entities/program'
import { useDrafts } from '@/features/edit-draft'
import { useUpdateEntry } from '@/features/edit-entry'
import { logEntryMutationKey } from '@/features/log-entry'
import { Button, Sheet } from '@/shared/ui'
import { entryFromSets, type LogValues } from '../model/log-values'

/**
 * Итоги дня и боль в спине — одна на все сегодняшние записи. Начатые
 * упражнения записываются с фактическими подходами, нетронутые пропускаются.
 * Можно открыть ещё раз и поправить боль.
 */
export function FinishWorkout({
  items,
  todayEntries,
  onSave,
  onFinished,
}: {
  /** Упражнения тренировки дня */
  items: Exercise[]
  /** Все записи за сегодня */
  todayEntries: Entry[]
  /** Записать упражнение без побочных эффектов (таймер, раскрытие следующего) */
  onSave: (ex: Exercise, values: LogValues) => void
  onFinished: () => void
}) {
  const { drafts, clearMany } = useDrafts()
  const updateEntry = useUpdateEntry()
  const [open, setOpen] = useState(false)
  const [pain, setPain] = useState(0)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  // Пока записи создаются, у них временные id — править боль рано.
  const creating = useIsMutating({ mutationKey: logEntryMutationKey }) > 0
  const busy = saving || creating

  const doneIds = new Set(todayEntries.map((e) => e.exerciseId))
  const done = items.filter((ex) => doneIds.has(ex.id))
  const started = items.filter(
    (ex) => !doneIds.has(ex.id) && (drafts[ex.id]?.setsDone?.length ?? 0) > 0,
  )
  const skipped = items.filter(
    (ex) => !doneIds.has(ex.id) && !started.includes(ex),
  )

  if (todayEntries.length === 0 && started.length === 0) return null

  const openSheet = () => {
    setPain(Math.max(0, ...todayEntries.map((e) => e.pain ?? 0)))
    setFailed(false)
    setOpen(true)
  }

  const finish = async () => {
    setSaving(true)
    setFailed(false)
    for (const ex of started)
      // Черновик старого формата мог быть без заметки.
      onSave(ex, {
        ...entryFromSets(ex, { ...drafts[ex.id], notes: drafts[ex.id].notes ?? '' }, null),
        pain,
      })
    clearMany(started.map((ex) => ex.id))
    // Временные записи не правим — их id ещё не настоящие.
    const results = await Promise.allSettled(
      todayEntries
        .filter((e) => !e.id.startsWith('temp-') && (e.pain ?? 0) !== pain)
        .map((e) => updateEntry.mutateAsync({ id: e.id, patch: { pain } })),
    )
    setSaving(false)
    if (results.some((r) => r.status === 'rejected')) {
      // Лист остаётся открытым: повтор поправит только записи с другой болью.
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

          <label className="flex flex-col gap-3">
            <span className="flex items-baseline justify-between gap-2">
              <span className="mono-label text-muted-foreground">
                Боль в спине
              </span>
              <span className="font-mono text-sm whitespace-nowrap">
                <b className="text-lg">{pain}</b>/10
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={10}
              value={pain}
              onChange={(e) => setPain(Number(e.target.value))}
              className="pain-range"
            />
            <span className="h-5 truncate text-sm text-destructive">
              {pain >= PAIN_LIMIT ? 'Снизим нагрузку в следующий раз' : ''}
            </span>
          </label>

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
