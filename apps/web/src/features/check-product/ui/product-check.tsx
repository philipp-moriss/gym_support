import { Camera, Crown, Minus, Plus, Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import { bju } from '@/entities/food'
import {
  cn,
  compressPhoto,
  haptic,
  photoPreview,
  plural,
  type PhotoInput,
} from '@/shared/lib'
import { Button, Card, Input } from '@/shared/ui'
import { useProductCheck, type CheckedProduct } from '../model/check'

const SCORE: Record<number, { label: string; tone: string }> = {
  5: { label: 'Отличный выбор', tone: 'bg-matcha-cream' },
  4: { label: 'Хороший выбор', tone: 'bg-matcha-cream' },
  3: { label: 'Нормально иногда', tone: 'bg-buttery-yellow' },
  2: { label: 'Так себе', tone: 'bg-bubblegum-pink' },
  1: { label: 'Лучше не брать', tone: 'bg-bubblegum-pink' },
}

/**
 * Разбор продукта по фото: один продукт или несколько (полка, два йогурта),
 * заметка или вопрос — по желанию. ИИ ставит оценку 1–5, пишет плюсы,
 * минусы и, если продуктов несколько, кто лучше. Ничего не сохраняется.
 */
export function ProductCheckCard() {
  const check = useProductCheck()
  const fileInput = useRef<HTMLInputElement>(null)
  const [input, setInput] = useState<PhotoInput | null>(null)
  const [note, setNote] = useState('')
  const [compressError, setCompressError] = useState(false)
  const result = check.data

  function run(i: PhotoInput) {
    haptic()
    check.mutate({ ...i, ...(note.trim() && { note: note.trim() }) })
  }

  async function onFile(file: File) {
    setCompressError(false)
    check.reset()
    // Другое фото — новый вопрос: заметка к прошлому не должна уйти с ним.
    // Заметку, написанную до первого фото, не трогаем.
    if (input) setNote('')
    try {
      // Разбор — по кнопке: сначала можно дописать заметку к этому фото.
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

  return (
    <div className="flex flex-col gap-4">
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

      <Card className="gap-4">
        {input ? (
          <div className="flex items-start gap-3">
            <img
              src={photoPreview(input)}
              alt="Фото продукта"
              className="size-20 shrink-0 rounded-md object-cover"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="mono-label text-muted-foreground">
                Разбор продукта · ИИ
              </span>
              <span className="line-clamp-2 text-lg leading-tight font-bold">
                {check.isPending
                  ? 'Читаю этикетку…'
                  : result?.title || 'Фото готово'}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <span className="text-lg font-bold">Насколько хорош продукт?</span>
            <span className="text-sm text-muted-foreground">
              Сфотографируй упаковку или этикетку — один продукт или несколько
              рядом, чтобы сравнить. Оценю состав, плюсы и минусы.
            </span>
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="mono-label text-muted-foreground">
            Заметка или вопрос — необязательно
          </span>
          <Input
            placeholder="Где больше белка? Худею — подойдёт?"
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || !input || check.isPending) return
              run(input)
            }}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {input && (
            <Button
              variant="ink"
              disabled={check.isPending || (result?.left ?? 1) <= 0}
              onClick={() => run(input)}
            >
              <Sparkles />
              {result ? 'Спросить ещё' : 'Разобрать'}
            </Button>
          )}
          <Button
            variant={input ? 'outline' : 'ink'}
            className={cn(!input && 'flex-1')}
            disabled={check.isPending}
            onClick={pickPhoto}
          >
            <Camera />
            {input ? 'Другое фото' : 'Снять или выбрать фото'}
          </Button>
        </div>

        {check.isPending && (
          <div className="flex flex-col gap-2" aria-live="polite">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-11 animate-pulse rounded-full bg-muted"
              />
            ))}
            <span className="text-sm text-muted-foreground">
              Обычно 5–10 секунд.
            </span>
          </div>
        )}

        {(check.isError || compressError) && (
          <div className="flex flex-col gap-3">
            <span className="text-sm font-semibold text-destructive">
              {compressError
                ? 'Не получилось открыть фото.'
                : check.error?.message ||
                  'Не получилось разобрать фото. Попробуй ещё раз.'}
            </span>
            {input && check.isError && (
              <Button
                variant="ink"
                size="sm"
                className="self-start"
                onClick={() => run(input)}
              >
                Ещё раз
              </Button>
            )}
          </div>
        )}
      </Card>

      {result && !check.isPending && (
        <>
          {result.answer && (
            <Card className="gap-1 bg-accent">
              <span className="mono-label">Ответ</span>
              <p className="text-[15px] leading-snug">{result.answer}</p>
            </Card>
          )}

          {result.products.map((p, i) => (
            <ProductCard key={i} product={p} best={result.best === i} />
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

          <p className="px-1 text-sm text-stage-muted">
            {result.products.length > 0 && result.note ? `${result.note} ` : ''}
            Оценка ИИ — ориентир, а не медицинский совет.
            {result.left <= 3 &&
              (result.left > 0
                ? ` Сегодня ещё ${result.left} ${plural(result.left, ['разбор', 'разбора', 'разборов'])} фото.`
                : ' Разборы фото на сегодня закончились.')}
          </p>
        </>
      )}
    </div>
  )
}

function ProductCard({
  product: p,
  best,
}: {
  product: CheckedProduct
  best: boolean
}) {
  const score = SCORE[p.score] ?? SCORE[3]
  return (
    <Card className={cn('gap-3', best && 'outline-4 outline-accent')}>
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
