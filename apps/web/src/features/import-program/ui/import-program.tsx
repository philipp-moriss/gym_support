import { AlertTriangle, Check, Pencil, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { MuscleDot, muscles } from '@/entities/program'
import { cn, haptic } from '@/shared/lib'
import { Button, Textarea } from '@/shared/ui'
import { exerciseCount, loadText } from '../model/format'
import { importError, useApplyImport, useParseImport } from '../model/mutations'
import type { ImportDraft, ImportedExercise } from '../model/types'
import { ExerciseEditor } from './exercise-editor'

const EXAMPLE = `Тренировка 1
1. Румынская тяга 20кг 2х15; 30кг 2х12, отдых 2–3 мин
2. Сгибания ног лёжа 9кг 3х15
Тренировка 2
1. Болгарские выпады 3кг в каждой 3х8 на каждую ногу`

const key = (w: number, e: number) => `${w}:${e}`

/**
 * Тренировки текстом (от тренера, из заметок) → ИИ разбирает → превью:
 * галочки и правка → «Добавить в программу». Ничего не сохраняется до
 * последней кнопки; к программе только добавляем.
 */
export function ImportProgram({
  onDone,
  onCancel,
}: {
  onDone: () => void
  onCancel: () => void
}) {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<ImportDraft | null>(null)
  const [off, setOff] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<string | null>(null)
  const parse = useParseImport()
  const apply = useApplyImport()

  if (!draft)
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-lg font-bold">Тренировки текстом</span>
          <span className="text-sm text-muted-foreground">
            Вставь программу, как прислал тренер или как записано в заметках:
            упражнения, вес, подходы, повторы, отдых. ИИ разберёт, а ты
            проверишь перед добавлением.
          </span>
        </div>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          maxLength={10_000}
          className="min-h-56 font-mono text-sm"
        />
        {parse.isError && (
          <p className="text-sm text-destructive">{importError(parse.error)}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ink"
            disabled={text.trim().length < 10 || parse.isPending}
            onClick={() => {
              haptic()
              parse.mutate(text.trim(), {
                onSuccess: (d) => {
                  setDraft(d)
                  setOff(new Set())
                },
              })
            }}
          >
            <Sparkles />
            {parse.isPending ? 'Разбираю… 10–20 сек' : 'Разобрать'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Отмена
          </Button>
        </div>
      </div>
    )

  const chosen = draft.workouts
    .map((w, wi) => ({
      ...w,
      exercises: w.exercises.filter((_, ei) => !off.has(key(wi, ei))),
    }))
    .filter((w) => w.exercises.length)
  const total = exerciseCount(chosen)

  const update = (wi: number, ei: number, next: ImportedExercise) =>
    setDraft({
      ...draft,
      workouts: draft.workouts.map((w, i) =>
        i === wi
          ? {
              ...w,
              exercises: w.exercises.map((e, j) => (j === ei ? next : e)),
            }
          : w,
      ),
    })

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <span className="text-lg font-bold">Проверь, что получилось</span>
        <span className="text-sm text-muted-foreground">
          Сними галочку с лишнего, карандаш — поправить. Вес дальше растёт сам
          по твоим отметкам.
          {draft.workouts.length > 1 &&
            ' Тренировки будут идти по кругу в дни зала.'}
        </span>
      </div>

      {(draft.unparsed.length > 0 || draft.dropped > 0) && (
        <div className="flex items-start gap-2 rounded-md bg-buttery-yellow p-3 text-sm text-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div className="flex flex-col gap-1">
            <b>Разобрали не всё — проверь и добавь вручную, если нужно:</b>
            {draft.unparsed.map((u) => (
              <span key={u}>«{u}»</span>
            ))}
            {draft.dropped > 0 && (
              <span>Отброшено упражнений с ошибками: {draft.dropped}.</span>
            )}
          </div>
        </div>
      )}

      {draft.workouts.map((w, wi) => (
        <section key={wi} className="flex flex-col gap-2">
          {draft.workouts.length > 1 && (
            <span className="mono-label text-muted-foreground">{w.title}</span>
          )}
          {w.exercises.map((e, ei) => {
            const k = key(wi, ei)
            const on = !off.has(k)
            return (
              <div
                key={k}
                className={cn(
                  'flex flex-col gap-2 rounded-md border-2 p-3 transition-opacity',
                  on
                    ? 'border-input'
                    : 'border-transparent bg-muted opacity-55',
                )}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`Добавить «${e.short}»`}
                    onClick={() => {
                      haptic()
                      const next = new Set(off)
                      if (on) next.add(k)
                      else next.delete(k)
                      setOff(next)
                    }}
                    className={cn(
                      'mt-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-sm border-2',
                      on
                        ? 'border-ink bg-ink text-ink-foreground'
                        : 'border-input',
                    )}
                  >
                    {on && <Check className="size-4" />}
                  </button>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 font-bold leading-tight">
                      <MuscleDot muscle={e.muscle} />
                      {e.name}
                    </span>
                    <span className="font-mono text-sm tabular-nums">
                      {loadText(e)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {muscles[e.muscle].label}
                      {e.tips.length > 0 && ` · ${e.tips.join(' · ')}`}
                    </span>
                    {e.alternative && (
                      <span className="text-xs">
                        <b>Замена:</b> {e.alternative.name} ·{' '}
                        {loadText(e.alternative)}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Поправить «${e.short}»`}
                    aria-expanded={editing === k}
                    className="size-8"
                    onClick={() => setEditing(editing === k ? null : k)}
                  >
                    <Pencil />
                  </Button>
                </div>
                {editing === k && (
                  <ExerciseEditor
                    value={e}
                    onChange={(next) => update(wi, ei, next)}
                  />
                )}
              </div>
            )
          })}
        </section>
      ))}

      {apply.isError && (
        <p className="text-sm text-destructive">{importError(apply.error)}</p>
      )}
      <div className="flex flex-col gap-2">
        <Button
          variant="ink"
          disabled={!total || apply.isPending}
          onClick={() => {
            haptic('success')
            apply.mutate(chosen, { onSuccess: onDone })
          }}
        >
          {apply.isPending ? 'Добавляю…' : `Добавить в программу: ${total}`}
        </Button>
        <Button variant="ghost" onClick={() => setDraft(null)}>
          Назад к тексту
        </Button>
        {draft.left <= 3 && (
          <span className="text-center text-xs text-muted-foreground">
            Разборов сегодня осталось: {draft.left}
          </span>
        )}
      </div>
    </div>
  )
}
