import { CloudOff, NotebookPen, Pencil, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ActivityLine, type Activity } from '@/entities/activity'
import {
  effortAnswer,
  hasSetWeights,
  repsText,
  setsWeightsText,
  sortEntries,
  volume,
  type DayNote,
  type Entry,
} from '@/entities/entry'
import { MuscleDot, setsReps, type Exercise } from '@/entities/program'
import { useDeleteEntry } from '@/features/delete-entry'
import { EntryEditForm } from '@/features/edit-entry'
import { ExportButton } from '@/features/export-xlsx'
import { ImportXlsx } from '@/features/import-xlsx'
import { ActivityForm, useDeleteActivity } from '@/features/log-activity'
import { cn, formatDay, num } from '@/shared/lib'
import { Button, Card, PageHeader } from '@/shared/ui'

/** «3 × 12», а если подходы разные — «12 · 12 · 10», а вес менялся — «40×12 · 45×10». */
function schemeOf(e: Entry, ex: Exercise | undefined) {
  if (hasSetWeights(e)) return setsWeightsText(e)
  const reps = e.setReps?.length ? e.setReps : null
  if (reps && reps.some((r) => r !== reps[0])) return repsText(e)
  const n = reps?.length ?? e.sets
  const r = reps?.[0] ?? e.reps
  return ex ? setsReps(ex, n, r) : `${n} × ${r}`
}

/**
 * «Дневник»: все записи и доп. тренировки по дням, итоги, выгрузка и загрузка Excel.
 * `readOnly` — тренер смотрит дневник клиента: без правки, удаления и загрузки.
 */
export function JournalList({
  entries,
  activities,
  dayNotes,
  exercises,
  back,
  readOnly,
}: {
  entries: Entry[]
  activities: Activity[]
  /** Заметки к тренировкам из «Завершить тренировку» */
  dayNotes: DayNote[]
  exercises: Exercise[]
  back?: { to: string; label: string }
  readOnly?: boolean
}) {
  const remove = useDeleteEntry().mutate
  const removeActivity = useDeleteActivity().mutate
  const [editing, setEditing] = useState<string | null>(null) // id записи или кардио
  const exerciseById = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises],
  )

  /** Дни новые сверху: записи зала и кардио одного дня — в одной карточке. */
  const groups = useMemo(() => {
    const map = new Map<string, { entries: Entry[]; activities: Activity[] }>()
    const day = (date: string) => {
      let g = map.get(date)
      if (!g) map.set(date, (g = { entries: [], activities: [] }))
      return g
    }
    for (const e of sortEntries(entries)) day(e.date).entries.push(e)
    for (const a of activities) day(a.date).activities.push(a)
    return [...map.entries()].sort(([a], [b]) => b.localeCompare(a))
  }, [entries, activities])

  const noteByDate = useMemo(
    () => new Map(dayNotes.map((n) => [n.date, n.text])),
    [dayNotes],
  )

  const gymDays = groups.filter(([, g]) => g.entries.length).length

  const totalVolume = entries.reduce((s, e) => s + volume(e), 0)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader label="Всё, что записано" title="Дневник" back={back} />
      <ExportButton
        variant="highlight"
        className="self-start"
        entries={entries}
        exercises={exercises}
      />

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Тренировок" value={gymDays.toString()} />
        <Stat
          label="Подходов"
          value={num(entries.reduce((s, e) => s + e.sets, 0))}
        />
        <Stat label="Объём, кг" value={num(totalVolume)} />
      </div>

      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-md border-2 border-dashed border-stage-border p-8 text-center text-stage-muted">
          <NotebookPen className="size-8" />
          {readOnly ? (
            <p>Клиент ещё ничего не записал.</p>
          ) : (
            <>
              <p>
                Пока пусто. Отметь упражнения на вкладке «Сегодня» — они
                появятся здесь.
              </p>
              <p className="text-sm">
                Есть прошлые тренировки в Excel или в заметках? Загрузи их ниже.
              </p>
            </>
          )}
        </div>
      ) : (
        <section className="flex flex-col gap-4">
          {groups.map(([date, { entries: items, activities: cardio }]) => (
            <Card key={date} className="gap-3">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="display min-w-0 text-2xl first-letter:uppercase">
                  {formatDay(date)}
                </h2>
                <span className="mono-label shrink-0 text-muted-foreground">
                  {items.length > 0 &&
                    `${items[0].week ? `Нед. ${items[0].week} · ` : ''}${num(
                      items.reduce((s, e) => s + volume(e), 0),
                    )} кг`}
                </span>
              </div>
              {noteByDate.has(date) && (
                <p className="flex items-start gap-2 rounded-md bg-muted p-3 text-sm whitespace-pre-line">
                  <NotebookPen className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  {noteByDate.get(date)}
                </p>
              )}
              {items.length > 0 && (
                <ul className="flex flex-col">
                  {items.map((e) => {
                    const ex = e.exerciseId
                      ? exerciseById.get(e.exerciseId)
                      : undefined
                    return (
                      <li
                        key={e.id}
                        className="flex flex-col gap-3 border-t border-border py-3 first:border-t-0"
                      >
                        <button
                          type="button"
                          className="flex w-full cursor-pointer items-start gap-3 text-left disabled:cursor-default"
                          aria-expanded={editing === e.id}
                          disabled={readOnly || e.id.startsWith('temp-')}
                          onClick={() =>
                            setEditing(editing === e.id ? null : e.id)
                          }
                        >
                          <MuscleDot muscle={ex?.muscle} className="mt-1.5" />
                          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="truncate font-semibold">
                                {ex?.short ?? e.exercise}
                              </span>
                              {e.weight > 0 && (
                                <span className="display shrink-0 text-lg tabular-nums">
                                  {num(e.weight)}
                                  <span className="ml-0.5 text-sm">кг</span>
                                </span>
                              )}
                            </span>
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-sm text-muted-foreground">
                                {schemeOf(e, ex)}
                              </span>
                              {(e.pain ?? 0) > 0 && (
                                <span className="mono-label rounded-full bg-bubblegum-pink px-2 py-0.5 text-ink">
                                  спина {e.pain}
                                </span>
                              )}
                              {e.effort !== null && (
                                <span className="mono-label rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                                  {effortAnswer(e.effort).label}
                                </span>
                              )}
                            </span>
                            {e.notes && (
                              <span className="text-sm text-muted-foreground">
                                {e.notes}
                              </span>
                            )}
                            {e.pending && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-magenta-punch">
                                <CloudOff className="size-3.5" />
                                Ещё не отправлено — уйдёт, когда появится сеть
                              </span>
                            )}
                          </span>
                        </button>
                        {editing === e.id && (
                          <EntryEditForm
                            entry={e}
                            exercise={ex}
                            onDone={() => setEditing(null)}
                            onDelete={() => {
                              remove(e.id)
                              setEditing(null)
                            }}
                          />
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
              {cardio.length > 0 && (
                <ul
                  className={cn(
                    'flex flex-col',
                    items.length > 0 && 'border-t border-border',
                  )}
                >
                  {cardio.map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-col gap-3 border-t border-border py-3 first:border-t-0"
                    >
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"
                          aria-expanded={editing === a.id}
                          disabled={readOnly || a.id.startsWith('temp-')}
                          onClick={() =>
                            setEditing(editing === a.id ? null : a.id)
                          }
                        >
                          <ActivityLine activity={a} />
                          {!readOnly && (
                            <Pencil className="size-3.5 shrink-0 text-muted-foreground" />
                          )}
                        </button>
                        {!readOnly && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Удалить доп. тренировку"
                            disabled={a.id.startsWith('temp-')}
                            onClick={() => removeActivity(a.id)}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                      {editing === a.id && (
                        <ActivityForm
                          activity={a}
                          date={a.date}
                          onDone={() => setEditing(null)}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </section>
      )}

      {!readOnly && (
        <section className="flex flex-col gap-3 rounded-md bg-block p-4">
          <div className="flex flex-col gap-1">
            <h2 className="display text-2xl">Загрузить тренировки</h2>
            <p className="text-sm text-stage-muted">
              Из Excel — лист «Дневник» из нашей выгрузки или «План
              тренировок.xlsx». Или текстом из заметок: ИИ разберёт даты, вес,
              подходы и повторы. Упражнения сопоставим с программой по названию,
              повторы пропустим.
            </p>
          </div>
          <ImportXlsx exercises={exercises} withText />
        </section>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-md bg-block p-3 sm:p-4">
      <span className="mono-label text-stage-muted">{label}</span>
      <span className="display truncate text-2xl sm:text-3xl">{value}</span>
    </div>
  )
}
