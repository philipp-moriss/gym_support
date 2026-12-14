import {
  Beef,
  Camera,
  Candy,
  Cookie,
  Crown,
  FlaskConical,
  MessageCircleQuestion,
  Minus,
  PenLine,
  Plus,
  Scale,
  ScanBarcode,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { bju } from '@/entities/food'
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
import { useProductCheck, type CheckedProduct } from '../model/check'

const SCORE: Record<number, { label: string; tone: string }> = {
  5: { label: 'Отличный выбор', tone: 'bg-matcha-cream' },
  4: { label: 'Хороший выбор', tone: 'bg-matcha-cream' },
  3: { label: 'Нормально иногда', tone: 'bg-buttery-yellow' },
  2: { label: 'Так себе', tone: 'bg-bubblegum-pink' },
  1: { label: 'Лучше не брать', tone: 'bg-bubblegum-pink' },
}

/** Частые вопросы плитками: выбираешь один — он уходит вместе с фото. */
const QUESTIONS: { text: string; icon: LucideIcon }[] = [
  { text: 'Подойдёт для похудения?', icon: Scale },
  { text: 'Где больше белка?', icon: Beef },
  { text: 'Много ли сахара?', icon: Candy },
  { text: 'Что лучше взять?', icon: Crown },
  { text: 'Подойдёт на перекус?', icon: Cookie },
  { text: 'Есть вредные добавки?', icon: FlaskConical },
]

/** Что показываем, пока ИИ думает. */
const STEPS = ['Читаю этикетку…', 'Смотрю состав…', 'Сравниваю…']

/**
 * Разбор продукта по фото: «полароид» упаковки, вопрос плиткой или свой,
 * разбор — кнопкой в панели вместо нижнего меню. ИИ ставит оценку 1–5,
 * пишет плюсы, минусы и, если продуктов несколько, кто лучше.
 * Ничего не сохраняется.
 */
export function ProductCheckCard() {
  const check = useProductCheck()
  const fileInput = useRef<HTMLInputElement>(null)
  const [input, setInput] = useState<PhotoInput | null>(null)
  const [question, setQuestion] = useState<string | null>(null)
  const [own, setOwn] = useState('')
  const [ownOpen, setOwnOpen] = useState(false)
  const [compressError, setCompressError] = useState(false)
  /** «Другой вопрос»: снова фото и вопросы, результат ждёт рядом. */
  const [asking, setAsking] = useState(false)
  const [step, setStep] = useState(0)
  const pending = check.isPending
  const last = pending ? undefined : check.data
  const result = asking ? undefined : last
  const left = check.data?.left ?? 1
  const note = own.trim() || question || ''

  useEffect(() => {
    if (!pending) return
    const id = setInterval(
      () => setStep((s) => Math.min(s + 1, STEPS.length - 1)),
      2200,
    )
    return () => clearInterval(id)
  }, [pending])

  function run() {
    if (!input || pending || left <= 0) return
    haptic()
    setAsking(false)
    setStep(0)
    check.mutate(
      { ...input, ...(note && { note }) },
      { onSuccess: () => window.scrollTo({ top: 0, behavior: 'smooth' }) },
    )
  }

  async function onFile(file: File) {
    setCompressError(false)
    check.reset()
    setAsking(false)
    // Другое фото — новый вопрос: прошлый к нему не относится.
    if (input) {
      setQuestion(null)
      setOwn('')
      setOwnOpen(false)
    }
    try {
      setInput(await compressPhoto(file))
    } catch {
      setInput(null)
      setCompressError(true)
    }
  }

  const pickPhoto = () => {
    haptic()
    fileInput.current?.click()
  }

  function pickQuestion(q: string) {
    haptic()
    setQuestion((cur) => (cur === q ? null : q))
    setOwn('')
    setOwnOpen(false)
  }

  const preview = input ? photoPreview(input) : null

  return (
    <div className="flex flex-col gap-6">
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void onFile(file)
        }}
      />

      {input ? (
        <Polaroid
          alt="Фото продукта"
          preview={preview}
          small={!!result}
          scanning={pending}
          caption={
            pending
              ? STEPS[step]
              : result
                ? result.title || 'Что нашлось'
                : 'Что берём?'
          }
          onRetake={pending ? undefined : pickPhoto}
        />
      ) : (
        <>
          {/* Пустой «полароид»: тап по нему — тоже выбор фото. */}
          <button
            type="button"
            onClick={pickPhoto}
            className="rise mx-auto flex w-full max-w-md -rotate-2 cursor-pointer flex-col gap-2 rounded-md bg-card p-2.5 pb-3 text-card-foreground"
          >
            <span className="grid aspect-[4/3] w-full place-items-center rounded-sm border-2 border-dashed border-input text-muted-foreground">
              <ScanBarcode className="size-10" strokeWidth={1.5} />
            </span>
            <span className="px-1 text-center text-lg font-bold">
              Насколько хорош продукт?
            </span>
          </button>
          <p className="text-center text-stage-muted">
            Сфотографируй упаковку или этикетку — один продукт или несколько
            рядом, чтобы сравнить. Оценю состав, плюсы и минусы.
          </p>
        </>
      )}

      {compressError && (
        <Card className="rise">
          <span className="font-semibold text-destructive">
            Не получилось открыть фото.
          </span>
        </Card>
      )}
      {check.isError && (
        <Card className="rise">
          <span className="font-semibold text-destructive">
            {check.error?.message ||
              'Не получилось разобрать фото. Попробуй ещё раз.'}
          </span>
        </Card>
      )}

      {/* До разбора — вопрос плиткой или свой. */}
      {input && !result && !pending && (
        <Card className="rise gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-lg font-bold">
              {asking ? 'Другой вопрос' : 'Что важно?'}
            </span>
            <span className="text-sm text-muted-foreground">
              {asking
                ? 'Разберу то же фото с новым вопросом.'
                : 'Необязательно — без вопроса просто оценю.'}
            </span>
          </div>
          <div
            role="group"
            aria-label="Частые вопросы"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {QUESTIONS.map(({ text, icon: Icon }) => {
              const on = question === text && !own.trim()
              return (
                <button
                  key={text}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickQuestion(text)}
                  className={cn(
                    'flex min-h-14 cursor-pointer items-center gap-2 rounded-md border-2 px-3 py-2 text-left text-sm leading-tight font-bold transition-colors',
                    on
                      ? 'boop border-ink bg-accent text-ink'
                      : 'border-input hover:bg-muted',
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
                placeholder="Например: «можно ребёнку?»"
                aria-label="Свой вопрос"
                value={own}
                maxLength={300}
                onChange={(e) => setOwn(e.target.value)}
                onBlur={() => !own.trim() && setOwnOpen(false)}
                onKeyDown={(e) => e.key === 'Enter' && run()}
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
                Свой вопрос
              </button>
            )}
          </div>
        </Card>
      )}

      {result && (
        <>
          {result.answer && (
            <Card className="rise gap-1 bg-accent">
              <span className="mono-label">Ответ</span>
              <p className="text-[15px] leading-snug">{result.answer}</p>
            </Card>
          )}

          {result.products.map((p, i) => (
            <ProductCard
              key={i}
              product={p}
              best={result.best === i}
              delay={120 + i * 100}
            />
          ))}

          {!result.products.length && (
            <Card>
              <span className="text-sm">
                Продуктов на фото не нашлось
                {result.note ? `: ${result.note}` : '.'} Попробуй снять упаковку
                ближе.
              </span>
            </Card>
          )}

          <p className="px-1 text-center text-sm text-stage-muted">
            {result.products.length > 0 && result.note ? `${result.note} ` : ''}
            Оценка ИИ — ориентир, а не медицинский совет.
            {result.left <= 3 &&
              (result.left > 0
                ? ` Сегодня ещё ${result.left} ${plural(result.left, ['разбор', 'разбора', 'разборов'])} фото.`
                : ' Разборы фото на сегодня закончились.')}
          </p>
        </>
      )}

      {/* Главное действие — на месте нижнего меню. */}
      <BottomAction>
        {!input ? (
          <BottomActionButton onClick={pickPhoto}>
            <Camera className="size-5" />
            Снять или выбрать фото
          </BottomActionButton>
        ) : result ? (
          <>
            <button
              type="button"
              onClick={pickPhoto}
              className="flex h-12 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-bold text-bone-white/70 transition-colors hover:text-bone-white"
            >
              <Camera className="size-5" />
              Другое фото
            </button>
            <BottomActionButton
              disabled={left <= 0}
              onClick={() => {
                haptic()
                setAsking(true)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              <MessageCircleQuestion className="size-5" />
              Спросить ещё
            </BottomActionButton>
          </>
        ) : (
          <>
            {asking ? (
              <button
                type="button"
                onClick={() => setAsking(false)}
                className="h-12 shrink-0 cursor-pointer rounded-full px-4 text-sm font-bold text-bone-white/70 transition-colors hover:text-bone-white"
              >
                К ответу
              </button>
            ) : (
              <button
                type="button"
                aria-label="Другое фото"
                disabled={pending}
                onClick={pickPhoto}
                className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full text-bone-white/70 transition-colors hover:text-bone-white disabled:opacity-40"
              >
                <Camera className="size-5" />
              </button>
            )}
            <BottomActionButton
              disabled={pending || left <= 0}
              busy={pending}
              onClick={run}
            >
              <Sparkles className={cn('size-5', pending && 'animate-spin')} />
              {pending ? 'Разбираю…' : check.isError ? 'Ещё раз' : 'Разобрать'}
            </BottomActionButton>
          </>
        )}
      </BottomAction>
    </div>
  )
}

function ProductCard({
  product: p,
  best,
  delay,
}: {
  product: CheckedProduct
  best: boolean
  delay: number
}) {
  const score = SCORE[p.score] ?? SCORE[3]
  return (
    <Card
      className={cn('rise gap-3', best && 'outline-4 outline-accent')}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'grid size-12 shrink-0 place-items-center rounded-full font-mono text-xl font-bold tabular-nums',
            score.tone,
          )}
          aria-label={`Оценка ${p.score} из 5`}
        >
          {p.score}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="mono-label text-muted-foreground">
              {score.label}
            </span>
            {best && (
              <span className="mono-label inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5">
                <Crown className="size-3" />
                Лучший
              </span>
            )}
          </span>
          <span className="text-lg leading-tight font-bold">{p.name}</span>
        </div>
      </div>

      {p.verdict && <p className="text-[15px] leading-snug">{p.verdict}</p>}

      {(p.pros.length > 0 || p.cons.length > 0) && (
        <ul className="flex flex-col gap-1.5">
          {p.pros.map((t, i) => (
            <li key={`p${i}`} className="flex items-start gap-2 text-sm">
              <Plus className="mt-0.5 size-4 shrink-0 rounded-full bg-matcha-cream p-0.5" />
              {t}
            </li>
          ))}
          {p.cons.map((t, i) => (
            <li key={`c${i}`} className="flex items-start gap-2 text-sm">
              <Minus className="mt-0.5 size-4 shrink-0 rounded-full bg-bubblegum-pink p-0.5" />
              {t}
            </li>
          ))}
        </ul>
      )}

      {p.per100 && (
        <span className="border-t border-border pt-2 font-mono text-xs text-muted-foreground tabular-nums">
          {Math.round(p.per100.kcal)} ккал · Б/Ж/У {bju(p.per100)} на 100 г
        </span>
      )}
    </Card>
  )
}
