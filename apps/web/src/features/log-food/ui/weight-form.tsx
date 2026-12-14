import { Minus, Plus } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useWeights } from '@/entities/food'
import { cn, fromIso, haptic, todayIso } from '@/shared/lib'
import { Button, HapticOverlay } from '@/shared/ui'
import { parseNum } from '../model/parse'
import { useSetWeight } from '../model/weight'

/** Ширина деления 0,1 кг на линейке, px. */
const TICK = 10
/** Сколько кг линейки в каждую сторону от последнего веса. */
const SPAN = 25

const fmt = (kg: number) =>
  kg.toLocaleString('ru-RU', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

/**
 * Вес за сегодня, как на весах: большая цифра (можно набрать) и линейка —
 * листаешь пальцем с шагом 0,1 кг. Рядом — на сколько с прошлого раза.
 */
export function WeightForm({
  onDone,
  onCancel,
}: {
  onDone?: () => void
  onCancel?: () => void
}) {
  const { data: weights = [] } = useWeights()
  const today = todayIso()
  const set = useSetWeight()
  const last = weights.at(-1)
  // Сравниваем с прошлым взвешиванием, не с сегодняшним (если правим).
  const prev = weights.findLast((w) => w.date < today)
  const [range] = useState(() => {
    const start = last?.kg ?? 70
    const c = Math.round(start)
    return {
      start,
      min: Math.max(30, c - SPAN),
      max: Math.min(300, c + SPAN),
    }
  })
  const [value, setValue] = useState(() => (last ? fmt(last.kg) : ''))
  const kg = Math.round(parseNum(value) * 10) / 10
  const ok = Number.isFinite(kg) && kg >= 30 && kg <= 300
  const diff = ok && prev ? Math.round((kg - prev.kg) * 10) / 10 : null

  const ruler = useRef<HTMLDivElement>(null)
  const scrollTo = (to: number) => {
    const el = ruler.current
    if (!el) return
    const clamped = Math.min(range.max, Math.max(range.min, to))
    el.scrollLeft = Math.round((clamped - range.min) * 10) * TICK
  }
  // Линейка сразу на последнем весе.
  useLayoutEffect(() => {
    const el = ruler.current
    if (el) el.scrollLeft = Math.round((range.start - range.min) * 10) * TICK
  }, [range])
  const onScroll = () => {
    const el = ruler.current
    if (!el) return
    const next = range.min + Math.round(el.scrollLeft / TICK) / 10
    if (tapped.current !== null && Math.abs(next - tapped.current) < 0.05)
      return
    tapped.current = null
    // Набранное руками не трогаем, пока линейка стоит на том же числе.
    if (ok && Math.abs(next - kg) < 0.05) return
    // Щелчок на каждом делении — как колёсико.
    haptic()
    setValue(fmt(next))
  }

  // ±0,1 кнопками: на iPhone щёлкают (линейку Safari вибрацией не озвучит).
  // Быстрые тапы подряд складываются, даже если рендер ещё не случился.
  const tapped = useRef<number | null>(null)
  const nudge = (by: number) => {
    const base = tapped.current ?? (ok ? kg : (last?.kg ?? 70))
    const next = Math.round(Math.min(300, Math.max(30, base + by)) * 10) / 10
    tapped.current = next
    haptic()
    setValue(fmt(next))
    scrollTo(next)
  }

  /** Набрали руками: только цифры и одна запятая, линейка — следом. */
  const type = (raw: string) => {
    const v = raw
      .replace('.', ',')
      .replace(/[^\d,]/g, '')
      .replace(/(,.*),/g, '$1')
    tapped.current = null
    setValue(v)
    const n = parseNum(v)
    if (n >= 30 && n <= 300) scrollTo(n)
  }

  const save = () => {
    if (!ok) return
    haptic('success')
    set.mutate({ date: today, kg }, { onSuccess: onDone })
  }

  const ticks = Math.round((range.max - range.min) * 10)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center justify-center gap-2">
          <StepButton label="Минус 0,1 кг" onClick={() => nudge(-0.1)}>
            <Minus className="size-5" />
          </StepButton>
          <label className="flex items-baseline justify-center gap-1">
            <input
              inputMode="decimal"
              enterKeyHint="done"
              aria-label="Вес, кг"
              placeholder="0,0"
              value={value}
              maxLength={5}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              onChange={(e) => type(e.target.value)}
              className="display w-[3.6ch] rounded-md bg-transparent text-center text-6xl tabular-nums outline-none placeholder:text-muted-foreground/40 focus:bg-accent/30"
            />
            <span className="mono-label text-muted-foreground">кг</span>
          </label>
          <StepButton label="Плюс 0,1 кг" onClick={() => nudge(0.1)}>
            <Plus className="size-5" />
          </StepButton>
        </div>
        <span
          className={cn(
            'mono-label rounded-full px-2.5 py-1 tabular-nums transition-opacity',
            diff === null ? 'opacity-0' : 'bg-muted',
          )}
        >
          {diff === null
            ? '·'
            : diff === 0
              ? `столько же, сколько ${shortDate(prev!.date)}`
              : `${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} кг с ${shortDate(prev!.date)}`}
        </span>
      </div>

      {/* Линейка: тянешь — меняется вес, центр — жёлтая стрелка. */}
      <div className="relative">
        <div
          ref={ruler}
          onScroll={onScroll}
          aria-hidden
          className="h-16 touch-pan-x select-none [-webkit-touch-callout:none] snap-x snap-mandatory overflow-x-auto [mask-image:linear-gradient(90deg,transparent,black_25%,black_75%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div
            className="relative h-full"
            style={{
              width: `calc(100% + ${ticks * TICK}px)`,
            }}
          >
            {Array.from({ length: ticks + 1 }, (_, i) => {
              const whole = i % 10 === 0
              const half = i % 5 === 0
              return (
                <span
                  key={i}
                  className="absolute top-0 snap-center"
                  style={{
                    left: `calc(50% - ${(ticks * TICK) / 2}px + ${i * TICK}px)`,
                  }}
                >
                  <span
                    className={cn(
                      'block w-0.5 -translate-x-1/2 rounded-full bg-ink',
                      whole
                        ? 'h-7'
                        : half
                          ? 'h-5 opacity-60'
                          : 'h-3 opacity-30',
                    )}
                  />
                  {whole && (
                    <span className="absolute top-8 left-0 -translate-x-1/2 font-mono text-xs text-muted-foreground tabular-nums">
                      {range.min + i / 10}
                    </span>
                  )}
                </span>
              )
            })}
          </div>
        </div>
        <span className="pointer-events-none absolute top-0 left-1/2 h-9 w-1.5 -translate-x-1/2 rounded-full bg-accent outline-2 outline-ink" />
      </div>

      <div className="flex gap-2">
        <Button
          variant="ink"
          className="flex-1"
          disabled={!ok || set.isPending}
          onClick={save}
        >
          Сохранить {ok ? `${fmt(kg)} кг` : ''}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Отмена
          </Button>
        )}
      </div>
    </div>
  )
}

const shortDate = (iso: string) =>
  fromIso(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })

function StepButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-ink text-ink transition-transform select-none active:scale-90"
    >
      {children}
      <HapticOverlay />
    </button>
  )
}
