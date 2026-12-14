import {
  Camera,
  DropletOff,
  Droplets,
  Flame,
  House,
  CandyOff,
  PenLine,
  Sparkles,
  Store,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { eaten, sumMacros, type MealKind } from '@/entities/food'
import {
  cn,
  compressPhoto,
  haptic,
  photoPreview,
  plural,
  type PhotoInput,
} from '@/shared/lib'
import {
  BottomAction,
  BottomActionButton,
  Card,
  Input,
  Polaroid,
} from '@/shared/ui'
import { useAddFood } from '../model/mutations'
import { useFoodPhoto, type PhotoFood } from '../model/photo'
import { MealPicker } from './meal-picker'

/** Блюдо в карточке: граммы — строкой, пока их правят. */
type Row = PhotoFood & { gramsText: string }

/**
 * Частые уточнения: отмечаются тапом и уходят вместе со своим текстом.
 * `pair` — взаимоисключающий вариант: отметил один — второй снимается.
 */
const HINTS: { text: string; icon: LucideIcon; pair?: string }[] = [
  { text: 'Без масла', icon: DropletOff, pair: 'Жарил на масле' },
  { text: 'Жарил на масле', icon: Flame, pair: 'Без масла' },
  { text: 'С соусом', icon: Droplets },
  { text: 'Без сахара', icon: CandyOff },
  { text: 'Домашнее', icon: House, pair: 'Из кафе' },
  { text: 'Из кафе', icon: Store, pair: 'Домашнее' },
]

/** Что показываем, пока ИИ думает: ожидание не выглядит зависанием. */
const STEPS = ['Ищу блюда…', 'Прикидываю граммы…', 'Считаю КБЖУ…']

const MACROS = [
  { key: 'protein', label: 'Белки', tint: 'bg-matcha-cream' },
  { key: 'fat', label: 'Жиры', tint: 'bg-buttery-yellow' },
  { key: 'carbs', label: 'Углеводы', tint: 'bg-sky' },
] as const

const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Число «набегает» от прошлого значения к новому. */
function useCountUp(value: number, ms = 700) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  const still = reducedMotion()
  useEffect(() => {
    if (still) return
    const start = performance.now()
    const a = from.current
    let id = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms)
      const v = a + (value - a) * (1 - (1 - k) ** 3)
      from.current = v
      setShown(v)
      if (k < 1) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [value, ms, still])
  // Без анимации в системе — сразу итоговое число.
  return Math.round(still ? value : shown)
}

/**
 * Еда по фото: фото-«полароид», уточнения плитками, разбор — по кнопке
 * в панели вместо нижнего меню. Пока ИИ думает, по фото бежит линия
 * сканирования. Итог набегает цифрами; названия и граммы правятся,
 * лишнее убирается, всё добавляется разом.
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
  const [ownOpen, setOwnOpen] = useState(false)
  const [chips, setChips] = useState<string[]>([])
  const [booped, setBooped] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  /** «Не то? Уточнить»: снова фото и плитки, результат ждёт рядом. */
  const [refining, setRefining] = useState(false)
  /** Всё уточнение целиком: отмеченные варианты и свой текст. */
  const fullHint = [...chips, hint.trim()].filter(Boolean).join(', ')
  const [meal, setMeal] = useState(initialMeal)
  // Превью — из уже сжатого JPEG: без object URL, который надо отзывать.
  const preview = input ? photoPreview(input) : null

  const photoMutate = photo.mutate
  const run = useRef((i: PhotoInput, h?: string) =>
    photoMutate(
      { ...i, ...(h?.trim() && { hint: h.trim() }) },
      {
        onSuccess: (r) => {
          setRows(r.items.map((it) => ({ ...it, gramsText: String(it.grams) })))
          window.scrollTo({ top: 0, behavior: 'smooth' })
        },
      },
    ),
  )

  useEffect(() => {
    let alive = true
    // Разбор — по кнопке: сначала можно дописать уточнение.
    compressPhoto(file)
      .then((i) => alive && setInput(i))
      .catch(() => alive && setCompressError(true))
    return () => {
      alive = false
    }
  }, [file])

  // Подписи под фото сменяют друг друга, пока идёт разбор.
  const pending = photo.isPending
  useEffect(() => {
    if (!pending) return
    const id = setInterval(
      () => setStep((s) => Math.min(s + 1, STEPS.length - 1)),
      2200,
    )
    return () => clearInterval(id)
  }, [pending])

  const valid = rows
    .map((r) => ({
      ...r,
      name: r.name.trim(),
      grams: Math.round(Number(r.gramsText)),
    }))
    .filter(
      (r) =>
        r.name && Number.isFinite(r.grams) && r.grams > 0 && r.grams <= 5000,
    )
  const total = sumMacros(valid.map((r) => eaten(r, r.grams)))
  const last = pending ? undefined : photo.data
  const result = refining ? undefined : last
  const left = photo.data?.left ?? 1
  const kcalShown = useCountUp(result ? total.kcal : 0)

  function analyze() {
    if (!input || pending || left <= 0) return
    haptic()
    setRefining(false)
    setStep(0)
    run.current(input, fullHint)
  }

  function toggleChip(text: string) {
    haptic()
    const pair = HINTS.find((h) => h.text === text)?.pair
    setChips((cur) =>
      cur.includes(text)
        ? cur.filter((x) => x !== text)
        : [...cur.filter((x) => x !== pair), text],
    )
    setBooped(text)
  }

  const patchRow = (i: number, patch: Partial<Row>) =>
    setRows((cur) => cur.map((x, j) => (j === i ? { ...x, ...patch } : x)))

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

  const failed = photo.isError || compressError

  return (
    <div className="flex flex-col gap-6">
      <Polaroid
        preview={preview}
        small={!!result}
        scanning={pending}
        caption={
          pending
            ? STEPS[step]
            : result
              ? result.title || 'Что нашлось'
              : 'Твоя тарелка'
        }
        onRetake={pending ? undefined : onRetake}
        alt="Фото еды"
      />

      {failed && (
        <Card className="rise gap-3">
          <span className="font-semibold text-destructive">
            {compressError
              ? 'Не получилось открыть фото.'
              : photo.error?.message ||
                'Не получилось разобрать фото. Попробуй ещё раз.'}
          </span>
        </Card>
      )}

      {/* До разбора: как готовил — плитками, своё — по «+ Своё». */}
      {input && !result && !pending && (
        <Card className="rise gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-lg font-bold">
              {refining ? 'Что поправить?' : 'Как готовил?'}
            </span>
            <span className="text-sm text-muted-foreground">
              {refining
                ? 'Отметь, что не так, — разберу то же фото ещё раз.'
                : 'Необязательно, но так оценка точнее.'}
            </span>
          </div>
          <div
            role="group"
            aria-label="Частые уточнения"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {HINTS.map(({ text, icon: Icon }) => {
              const on = chips.includes(text)
              return (
                <button
                  key={text}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleChip(text)}
                  onAnimationEnd={() => setBooped(null)}
                  className={cn(
                    'flex min-h-12 cursor-pointer items-center gap-2 rounded-md border-2 px-3 py-2 text-left text-sm leading-tight font-bold transition-colors',
                    on
                      ? 'border-ink bg-accent text-ink'
                      : 'border-input hover:bg-muted',
                    booped === text && 'boop',
                  )}
                >
                  <Icon className="size-[18px] shrink-0" />
                  {text}
                </button>
              )
            })}
            {ownOpen ? (
              <Input
                autoFocus
                className="col-span-2 sm:col-span-3"
                placeholder="«Две ложки майонеза», «тарелка 24 см»…"
                aria-label="Своё уточнение"
                value={hint}
                maxLength={300}
                onChange={(e) => setHint(e.target.value)}
                onBlur={() => !hint.trim() && setOwnOpen(false)}
                onKeyDown={(e) => e.key === 'Enter' && analyze()}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  haptic()
                  setOwnOpen(true)
                }}
                className="col-span-2 flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-input px-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-card-foreground sm:col-span-3"
              >
                <PenLine className="size-[18px]" />
                Своё уточнение
              </button>
            )}
          </div>
        </Card>
      )}

      {result && (
        <>
          {/* Итог: калории набегают, макросы — плашками как в сводке дня. */}
          <section className="rise flex flex-col gap-3 rounded-md bg-block p-[17px] text-bone-white">
            <span className="mono-label text-stage-muted">
              Примерно на фото
            </span>
            <span className="display text-6xl leading-none tabular-nums">
              {kcalShown}
              <span className="ml-2 text-2xl">ккал</span>
            </span>
            <div className="grid grid-cols-3 gap-2">
              {MACROS.map((m, i) => (
                <MacroTile
                  key={m.key}
                  label={m.label}
                  tint={m.tint}
                  value={total[m.key]}
                  delay={120 + i * 80}
                />
              ))}
            </div>
          </section>

          <Card className="gap-4">
            {rows.length > 0 ? (
              <ul className="flex flex-col gap-3">
                {rows.map((r, i) => {
                  const g = Math.round(Number(r.gramsText))
                  const kcal = Number.isFinite(g) ? eaten(r, g).kcal : 0
                  return (
                    <li
                      key={i}
                      className="rise flex items-center gap-2"
                      style={{ animationDelay: `${200 + i * 90}ms` }}
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <input
                          aria-label="Название"
                          value={r.name}
                          maxLength={120}
                          onChange={(e) =>
                            patchRow(i, { name: e.target.value })
                          }
                          className="w-full min-w-0 truncate border-b-2 border-dashed border-input bg-transparent font-bold outline-none focus:border-solid focus:border-ink"
                        />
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
                            patchRow(i, {
                              gramsText: e.target.value.replace(/\D/g, ''),
                            })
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
                  : 'Еды на фото не нашлось. Подскажи ниже, что это, и разберу ещё раз.'}
              </span>
            )}
            <p className="text-sm text-muted-foreground">
              {result.note ? `${result.note} ` : ''}Оценка примерная — поправь
              название и граммы, если знаешь точнее.
            </p>
            <MealPicker value={meal} onChange={setMeal} />
          </Card>

          {/* Не то? — назад к фото и плиткам, без отдельной формы. */}
          <button
            type="button"
            disabled={left <= 0}
            onClick={() => {
              haptic()
              setRefining(true)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            className="inline-flex cursor-pointer items-center justify-center gap-2 self-center rounded-full border-2 border-accent px-4 py-2 font-bold text-accent transition-colors hover:bg-accent/15 disabled:opacity-50"
          >
            <Sparkles className="size-4" />
            Не то? Уточнить
          </button>
          <p className="-mt-3 text-center text-sm text-stage-muted">
            {result.left > 3
              ? 'Подскажи, как готовил, — разберу это фото ещё раз.'
              : result.left > 0
                ? `Сегодня ещё ${result.left} ${plural(result.left, ['разбор', 'разбора', 'разборов'])} фото.`
                : 'Разборы фото на сегодня закончились.'}
          </p>
        </>
      )}

      {/* Главное действие — на месте нижнего меню: ничего не перекрывает. */}
      <BottomAction>
        {result ? (
          <BottomActionButton disabled={!valid.length} onClick={addAll}>
            Добавить в дневник
            {valid.length > 0 && (
              <span className="font-mono font-normal opacity-70 tabular-nums">
                · {Math.round(total.kcal)} ккал
              </span>
            )}
          </BottomActionButton>
        ) : (
          <>
            {refining && (
              <button
                type="button"
                onClick={() => setRefining(false)}
                className="h-12 shrink-0 cursor-pointer rounded-full px-4 text-sm font-bold text-bone-white/70 transition-colors hover:text-bone-white"
              >
                К результату
              </button>
            )}
            <button
              type="button"
              aria-label="Другое фото"
              hidden={refining}
              disabled={pending}
              onClick={onRetake}
              className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full text-bone-white/70 transition-colors hover:text-bone-white disabled:opacity-40"
            >
              <Camera className="size-5" />
            </button>
            <BottomActionButton
              disabled={!input || pending}
              busy={pending}
              onClick={analyze}
            >
              <Sparkles className={cn('size-5', pending && 'animate-spin')} />
              {pending
                ? 'Разбираю…'
                : (failed && input) || refining
                  ? 'Разобрать ещё раз'
                  : chips.length || hint.trim()
                    ? `Разобрать · ${chips.length + (hint.trim() ? 1 : 0)} ${plural(chips.length + (hint.trim() ? 1 : 0), ['уточнение', 'уточнения', 'уточнений'])}`
                    : 'Разобрать'}
            </BottomActionButton>
          </>
        )}
      </BottomAction>
    </div>
  )
}

/** Макрос в итоге: граммы набегают, как калории. */
function MacroTile({
  label,
  tint,
  value,
  delay,
}: {
  label: string
  tint: string
  value: number
  delay: number
}) {
  const shown = useCountUp(value, 800)
  return (
    <div
      className={cn(
        'rise flex flex-col gap-0.5 rounded-md p-2.5 text-ink',
        tint,
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="mono-label">{label}</span>
      <span className="font-mono text-2xl font-bold tabular-nums">
        {shown}
        <span className="text-sm font-normal"> г</span>
      </span>
    </div>
  )
}
