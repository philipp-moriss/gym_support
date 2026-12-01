import {
  FileSpreadsheet,
  MessageSquareText,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { EntryInput } from '@/entities/entry'
import {
  muscles,
  setsReps,
  type Exercise,
  type ExerciseInput,
} from '@/entities/program'
import { formatDay, num, plural } from '@/shared/lib'
import { Button, Textarea, type ButtonProps } from '@/shared/ui'
import {
  ImportError,
  matchExercises,
  parseJournal,
  readWorkbook,
  type ParsedRow,
} from '../model/parse-journal'
import { exerciseFromRows } from '../model/new-exercises'
import { useImportEntries } from '../model/use-import-entries'
import { parseTextError, useParseText } from '../model/use-parse-text'

type Preview = {
  /** Имя файла или «Из текста». */
  file: string
  /** Из текста: показываем каждую запись — ИИ мог ошибиться. */
  fromText?: { unparsed: string[]; dropped: number }
  entries: EntryInput[]
  /** Нет в программе: черновики, которые можно добавить. */
  unmatched: { source: string; input: ExerciseInput }[]
  from: string
  to: string
}

/**
 * Загрузка прошлых тренировок: .xlsx разбирается в браузере, текст (с
 * `withText`) — ИИ на сервере. Дальше одно превью: что нашли, какие
 * упражнения добавить в программу, — и только потом отправляем. Повторы
 * пропускаются.
 */
export function ImportXlsx({
  exercises,
  buttonVariant = 'highlight',
  withText,
  onDone,
}: {
  exercises: Exercise[]
  buttonVariant?: ButtonProps['variant']
  /** Кнопка «Вставить текстом» (разбор через ИИ). */
  withText?: boolean
  onDone?: (added: number) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  /** Какие ненайденные упражнения добавить в программу (по названию в файле). */
  const [skipNew, setSkipNew] = useState<Set<string>>(new Set())
  const importEntries = useImportEntries()
  const parseText = useParseText()
  const [textMode, setTextMode] = useState(false)
  const [text, setText] = useState('')

  /** Строки (из файла или от ИИ) → превью с привязкой к программе. */
  function show(
    rows: ParsedRow[],
    file: string,
    fromText?: Preview['fromText'],
  ) {
    const { entries, unmatched } = matchExercises(rows, exercises)
    const dates = entries.map((e) => e.date).sort()
    setSkipNew(new Set())
    setPreview({
      file,
      fromText,
      entries,
      unmatched: unmatched.map((source) => ({
        source,
        input: exerciseFromRows(
          source,
          rows.filter((r) => r.exercise === source),
        ),
      })),
      from: dates[0],
      to: dates[dates.length - 1],
    })
  }

  async function onFile(file: File) {
    setError(null)
    setResult(null)
    setReading(true)
    try {
      const rows = parseJournal(await readWorkbook(file))
      if (!rows.length)
        throw new ImportError(
          'В файле нет записей: строки без даты или упражнения пропускаются.',
        )
      show(rows, file.name)
    } catch (e) {
      setError(
        e instanceof ImportError ? e.message : 'Не получилось прочитать файл.',
      )
    } finally {
      setReading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={input}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        data-testid="xlsx-input"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void onFile(file)
        }}
      />
      {!preview && !textMode && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant={buttonVariant}
            onClick={() => input.current?.click()}
            disabled={reading}
          >
            <Upload />
            {reading ? 'Читаю файл…' : 'Загрузить Excel'}
          </Button>
          {withText && (
            <Button
              variant={buttonVariant}
              onClick={() => {
                setError(null)
                setResult(null)
                setTextMode(true)
              }}
            >
              <MessageSquareText />
              Вставить текстом
            </Button>
          )}
        </div>
      )}

      {!preview && textMode && (
        <div className="rise flex flex-col gap-3 rounded-md bg-card p-4 text-card-foreground">
          <span className="text-sm text-muted-foreground">
            Напиши или вставь из заметок, что делал: дата (или «вчера»),
            упражнения, вес, подходы и повторы. Можно сразу несколько дней.
          </span>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={10_000}
            placeholder={`27.11\nЖим лёжа 40кг 12, 10, 8 — тяжело\nПланка 3 по 45 сек\n\nВчера\nПрисед 60кг 3х8`}
            className="min-h-48 font-mono text-sm"
          />
          {parseText.isError && (
            <p className="text-sm text-destructive">
              {parseTextError(parseText.error)}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ink"
              disabled={text.trim().length < 5 || parseText.isPending}
              onClick={() =>
                parseText.mutate(text.trim(), {
                  onSuccess: (r) => {
                    setTextMode(false)
                    show(r.entries, 'Из текста', {
                      unparsed: r.unparsed,
                      dropped: r.dropped,
                    })
                  },
                })
              }
            >
              <Sparkles />
              {parseText.isPending ? 'Разбираю… 10–20 сек' : 'Разобрать'}
            </Button>
            <Button variant="ghost" onClick={() => setTextMode(false)}>
              Отмена
            </Button>
          </div>
        </div>
      )}

      {preview && (
        <div className="rise flex flex-col gap-3 rounded-md bg-card p-4 text-card-foreground">
          <div className="flex items-start gap-3">
            {preview.fromText ? (
              <MessageSquareText className="mt-0.5 size-6 shrink-0" />
            ) : (
              <FileSpreadsheet className="mt-0.5 size-6 shrink-0" />
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <span className="truncate font-bold">{preview.file}</span>
              <span className="text-[15px]">
                <b>
                  {preview.entries.length}{' '}
                  {plural(preview.entries.length, [
                    'запись',
                    'записи',
                    'записей',
                  ])}
                </b>{' '}
                · {formatDay(preview.from, { weekday: undefined })}
                {preview.from !== preview.to &&
                  ` — ${formatDay(preview.to, { weekday: undefined })}`}
              </span>
            </div>
          </div>
          {preview.fromText &&
            (preview.fromText.unparsed.length > 0 ||
              preview.fromText.dropped > 0) && (
              <div className="flex flex-col gap-1 rounded-md bg-buttery-yellow/60 p-3 text-sm">
                <b>Разобрали не всё — проверь и добавь вручную, если нужно:</b>
                {preview.fromText.unparsed.map((u) => (
                  <span key={u}>«{u}»</span>
                ))}
                {preview.fromText.dropped > 0 && (
                  <span>
                    Отброшено записей с ошибками (дата в будущем, нет
                    упражнения): {preview.fromText.dropped}.
                  </span>
                )}
              </div>
            )}
          {preview.fromText && (
            <ul className="flex flex-col divide-y divide-border">
              {preview.entries.map((e, i) => (
                <li
                  key={i}
                  className="flex items-baseline justify-between gap-3 py-2 text-sm"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{e.exercise}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDay(e.date, { weekday: undefined })}
                      {e.effort !== null && ` · сложность ${e.effort}/10`}
                      {e.pain !== null && ` · боль ${e.pain}/10`}
                      {e.notes && ` · ${e.notes}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-mono tabular-nums">
                    {e.weight > 0 ? `${num(e.weight)} кг · ` : ''}
                    {e.setReps?.length
                      ? e.setReps.join(', ')
                      : `${e.sets} × ${e.reps}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {preview.unmatched.length > 0 && (
            <div className="flex flex-col gap-2 rounded-md bg-buttery-yellow/60 p-3">
              <p className="text-sm">
                <b>Нет в программе.</b> Отмеченные добавим как новые упражнения
                — записи сразу к ним привяжутся и попадут в подстройку весов.
                Мышцы, подходы и дни потом поправишь в «Плане».
              </p>
              <ul className="flex flex-col gap-1.5">
                {preview.unmatched.map(({ source, input }) => (
                  <li key={source}>
                    <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 shrink-0 accent-[var(--ink-black)]"
                        checked={!skipNew.has(source)}
                        onChange={(e) => {
                          const next = new Set(skipNew)
                          if (e.target.checked) next.delete(source)
                          else next.add(source)
                          setSkipNew(next)
                        }}
                      />
                      <span className="flex min-w-0 flex-col">
                        <span className="font-semibold">{source}</span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {muscles[input.muscle].label} ·{' '}
                          {input.base !== null
                            ? `рабочий вес ${num(input.base)} кг`
                            : setsReps(
                                input,
                                input.weeks![0].sets,
                                input.weeks![0].reps,
                              )}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ink"
              disabled={importEntries.isPending}
              onClick={() =>
                importEntries.mutate(
                  {
                    entries: preview.entries,
                    newExercises: preview.unmatched.filter(
                      (u) => !skipNew.has(u.source),
                    ),
                  },
                  {
                    onSuccess: ({ added, skipped }) => {
                      setPreview(null)
                      const created =
                        preview.unmatched.length -
                        [...skipNew].filter((n) =>
                          preview.unmatched.some((u) => u.source === n),
                        ).length
                      setResult(
                        `Добавлено ${added} ${plural(added, ['запись', 'записи', 'записей'])}` +
                          (created
                            ? `, в программе ${created} ${plural(created, ['новое упражнение', 'новых упражнения', 'новых упражнений'])}`
                            : '') +
                          (skipped
                            ? `, ${skipped} уже ${plural(skipped, ['была', 'были', 'были'])} в дневнике`
                            : '') +
                          '.',
                      )
                      onDone?.(added)
                    },
                    onError: () =>
                      setError('Сервер не принял файл. Попробуй ещё раз.'),
                  },
                )
              }
            >
              <Upload />
              {importEntries.isPending ? 'Загружаю…' : 'Загрузить в дневник'}
            </Button>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              Отмена
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-md bg-bubblegum-pink px-3 py-2 text-sm font-semibold text-ink"
        >
          {error}
        </p>
      )}
      {result && (
        <p className="fade-in rounded-md bg-matcha-cream px-3 py-2 text-sm font-semibold text-ink">
          {result}
        </p>
      )}
    </div>
  )
}
