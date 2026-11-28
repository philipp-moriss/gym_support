import { TrendingUp } from 'lucide-react'
import { unitShort, type Exercise } from '@/entities/program'
import { haptic, num } from '@/shared/lib'
import { Button, Sheet } from '@/shared/ui'
import type { Suggestion } from '../model/suggest'

/**
 * «Есть прогресс»: формула готова прибавить вес или повторы, но решает
 * человек — взять больше или оставить прошлую нагрузку. Спрашиваем один раз
 * за день на упражнение, ответ лежит в черновике.
 */
export function ProgressOffer({
  ex,
  suggestion,
  onUp,
  onKeep,
}: {
  ex: Exercise
  suggestion: Suggestion
  onUp: () => void
  onKeep: () => void
}) {
  const offer = suggestion.offer!
  const byWeight = offer.what === 'weight'
  const unit = ex.unit === 'reps' ? 'повт.' : unitShort[ex.unit]
  const from = byWeight ? `${num(offer.keep.weight)} кг` : `${offer.keep.reps}`
  const to = byWeight
    ? `${num(suggestion.weight)} кг`
    : `${suggestion.reps} ${unit}`

  return (
    <Sheet label={`Прогресс: ${ex.short}`} onClose={onKeep}>
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-matcha-cream">
          <TrendingUp className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="mono-label text-muted-foreground">{ex.short}</span>
          <span className="display text-2xl">Есть прогресс</span>
        </div>
      </div>

      <p className="text-[15px]">
        {suggestion.reason}.{' '}
        {byWeight
          ? 'Можно прибавить вес — или ещё раз закрепить прошлый.'
          : 'Можно добавить повторы — или повторить прошлый раз.'}
      </p>

      <div className="flex items-center justify-center gap-3 rounded-md bg-muted p-4 font-mono tabular-nums">
        <span className="text-xl text-muted-foreground line-through decoration-2">
          {from}
        </span>
        <span aria-hidden>→</span>
        <span className="text-3xl font-bold">{to}</span>
      </div>

      <div className="flex flex-col gap-2">
        <Button
          variant="ink"
          onClick={() => {
            haptic('success')
            onUp()
          }}
        >
          {byWeight ? `Увеличить до ${to}` : `Делать по ${to}`}
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            haptic()
            onKeep()
          }}
        >
          {byWeight
            ? `Оставить ${from}`
            : `Оставить по ${offer.keep.reps} ${unit}`}
        </Button>
      </div>
      <span className="text-center text-sm text-muted-foreground">
        Передумаешь — «Изменить» в карточке.
      </span>
    </Sheet>
  )
}
