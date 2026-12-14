import { Camera, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { bju, eaten, sumMacros, type MealKind } from '@/entities/food'
import { haptic, plural } from '@/shared/lib'
import { Button, Input } from '@/shared/ui'
import { useAddFood } from '../model/mutations'
import {
  compressPhoto,
  useFoodPhoto,
  type PhotoFood,
  type PhotoInput,
} from '../model/photo'
import { MealPicker } from './meal-picker'

/** Блюдо в карточке: граммы — строкой, пока их правят. */
type Row = PhotoFood & { gramsText: string }

/**
 * Еда по фото: ИИ называет блюда, граммы и состав, человек правит граммы,
 * убирает лишнее и добавляет всё разом. «Уточнить» — подсказка текстом и
 * повторный разбор того же фото.
 */
export function PhotoFoodCard({
  date,
  file,
  meal: initialMeal,
  onDone,
  onRetake,
}: {
  date: string
  file: Blob
  meal: MealKind
  onDone: () => void
  /** Снять другое фото */
  onRetake: () => void
}) {
  const photo = useFoodPhoto()
  const addFood = useAddFood()
  const [input, setInput] = useState<PhotoInput | null>(null)
  const [compressError, setCompressError] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [hint, setHint] = useState('')
  const [meal, setMeal] = useState(initialMeal)
  // Превью — из уже сжатого JPEG: без object URL, который надо отзывать.
  const preview = input ? `data:${input.mimeType};base64,${input.image}` : null

  const photoMutate = photo.mutate
  const run = useRef((i: PhotoInput, h?: string) =>
    photoMutate(
      { ...i, ...(h?.trim() && { hint: h.trim() }) },
      {
        onSuccess: (r) =>
          setRows(
            r.items.map((it) => ({ ...it, gramsText: String(it.grams) })),
          ),
      },
    ),
  )

  useEffect(() => {
    let alive = true
    compressPhoto(file)
      .then((i) => {
        if (!alive) return
        setInput(i)
        run.current(i)
      })
      .catch(() => alive && setCompressError(true))
    return () => {
      alive = false
    }
  }, [file])

  const valid = rows
    .map((r) => ({ ...r, grams: Math.round(Number(r.gramsText)) }))
    .filter((r) => Number.isFinite(r.grams) && r.grams > 0 && r.grams <= 5000)
  const total = sumMacros(valid.map((r) => eaten(r, r.grams)))
  const result = photo.data

  function addAll() {
    if (!valid.length) return
    haptic()
    for (const r of valid)
      addFood.mutate({
        date,
        meal,
        name: r.name,
        grams: r.grams,
        kcal: r.kcal,
        protein: r.protein,
        fat: r.fat,
        carbs: r.carbs,
      })
    onDone()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        {preview ? (
          <img
            src={preview}
            alt="Фото еды"
            className="size-16 shrink-0 rounded-md object-cover"
          />
        ) : (
          <span className="size-16 shrink-0 rounded-md bg-muted" />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="mono-label text-muted-foreground">
            Разбор фото · ИИ
          </span>
          <span className="line-clamp-2 text-lg leading-tight font-bold">
            {photo.isError || compressError
              ? 'Фото еды'
              : photo.isPending || !result
                ? 'Смотрю, что на тарелке…'
                : result.title || 'Что нашлось'}
          </span>
        </div>
        <button
          type="button"
          aria-label="Закрыть"
          onClick={onDone}
          className="-mt-1 -mr-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
        >
          <X className="size-5" />
        </button>
      </div>

      {(photo.isPending || (!input && !compressError)) && (
        <div className="flex flex-col gap-2" aria-live="polite">
          {[0, 1].map((i) => (
            <div key={i} className="h-11 animate-pulse rounded-full bg-muted" />
          ))}
          <span className="text-sm text-muted-foreground">
            Обычно 5–10 секунд.
          </span>
        </div>
      )}

      {(photo.isError || compressError) && (
        <div className="flex flex-col gap-3">
          <span className="text-sm font-semibold text-destructive">
            {compressError
              ? 'Не получилось открыть фото.'
              : photo.error?.message ||
                'Не получилось разобрать фото. Попробуй ещё раз.'}
          </span>
          <div className="flex gap-2">
            {input && (
              <Button
                variant="ink"
                size="sm"
                onClick={() => run.current(input, hint)}
              >
                Ещё раз
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onRetake}>
              <Camera />
              Другое фото
            </Button>
          </div>
        </div>
      )}

      {result && !photo.isPending && (
        <>
          {rows.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {rows.map((r, i) => {
                const g = Math.round(Number(r.gramsText))
                const kcal = Number.isFinite(g) ? eaten(r, g).kcal : 0
                return (
                  <li key={i} className="flex items-center gap-2">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold">{r.name}</span>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {Math.round(kcal)} ккал
                      </span>
                    </span>
                    <label className="flex h-11 w-24 shrink-0 items-center rounded-full border-2 border-input px-3 focus-within:border-ink">
                      <input
                        inputMode="numeric"
                        aria-label={`${r.name}: граммы`}
                        value={r.gramsText}
                        maxLength={4}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) =>
                          setRows((cur) =>
                            cur.map((x, j) =>
                              j === i
                                ? {
                                    ...x,
                                    gramsText: e.target.value.replace(
                                      /\D/g,
                                      '',
                                    ),
                                  }
                                : x,
                            ),
                          )
                        }
                        className="w-full min-w-0 bg-transparent font-mono text-lg font-bold tabular-nums outline-none"
                      />
                      <span className="text-muted-foreground">г</span>
                    </label>
                    <button
                      type="button"
                      aria-label={`Убрать «${r.name}»`}
                      onClick={() =>
                        setRows((cur) => cur.filter((_, j) => j !== i))
                      }
                      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-ink"
                    >
                      <X className="size-4" strokeWidth={3} />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <span className="text-sm">
              {result.items.length
                ? 'Всё убрано.'
                : 'Еды на фото не нашлось. Подскажи, что это, и разберу ещё раз.'}
            </span>
          )}

          {valid.length > 0 && (
            <div className="flex items-baseline justify-between gap-2 border-t border-border pt-3">
              <span className="display text-2xl tabular-nums">
                ≈ {Math.round(total.kcal)}
                <span className="ml-1 text-base">ккал</span>
              </span>
              <span className="font-mono text-sm text-muted-foreground tabular-nums">
                Б/Ж/У {bju(total)}
              </span>
            </div>
          )}

          <p className="text-sm text-muted-foreground">
            {result.note ? `${result.note} ` : ''}Оценка примерная — поправь
            граммы, если знаешь точнее.
          </p>

          <div className="flex gap-2">
            <Input
              placeholder="Без сахара, порция больше…"
              value={hint}
              maxLength={300}
              onChange={(e) => setHint(e.target.value)}
              onKeyDown={(e) =>
                e.key === 'Enter' &&
                hint.trim() &&
                input &&
                run.current(input, hint)
              }
            />
            <Button
              variant="outline"
              className="shrink-0"
              disabled={!hint.trim() || !input || result.left <= 0}
              onClick={() => input && run.current(input, hint)}
            >
              <Sparkles />
              Уточнить
            </Button>
          </div>
          {result.left <= 3 && (
            <span className="text-xs text-muted-foreground">
              {result.left > 0
                ? `Сегодня ещё ${result.left} ${plural(result.left, ['разбор', 'разбора', 'разборов'])} фото.`
                : 'Разборы фото на сегодня закончились.'}
            </span>
          )}

          <MealPicker value={meal} onChange={setMeal} />

          <Button variant="ink" disabled={!valid.length} onClick={addAll}>
            Добавить в дневник
            {valid.length > 0 && (
              <span className="font-mono font-normal opacity-80 tabular-nums">
                · {Math.round(total.kcal)} ккал
              </span>
            )}
          </Button>
        </>
      )}
    </div>
  )
}
