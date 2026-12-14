import { ChevronDown, Scale, X } from 'lucide-react'
import { useState } from 'react'
import { useWeights } from '@/entities/food'
import { cn, fromIso, haptic } from '@/shared/lib'
import { Card } from '@/shared/ui'
import { snoozeWeighIn, weighInDue } from '../model/weight'
import { WeightForm } from './weight-form'

/**
 * Ненавязчиво: появляется, только если взвешивания не было неделю (или ни
 * разу). «Позже» прячет на 3 дня. Чаще — сам, на странице дефицита.
 */
export function WeighInPrompt() {
  const { data: weights } = useWeights()
  const [hidden, setHidden] = useState(false)
  const [done, setDone] = useState(false)
  // Сначала свёрнуто в строку, чтобы не отвлекать от еды; линейка — по тапу.
  const [open, setOpen] = useState(false)
  // Сначала «записали»: после записи напоминание уже «не нужно».
  if (done)
    return (
      <p className="fade-in text-center text-sm text-stage-muted">
        Записали. Следующее напоминание — через неделю.
      </p>
    )
  if (!weights || hidden || !weighInDue(weights)) return null
  const last = weights.at(-1)

  return (
    <Card className="rise gap-3">
      <div className={cn('flex gap-3', open ? 'items-start' : 'items-center')}>
        {/* Свёрнуто — вся строка раскрывает линейку. */}
        <button
          type="button"
          aria-expanded={open}
          disabled={open}
          onClick={() => {
            haptic()
            setOpen(true)
          }}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left disabled:cursor-default"
        >
          <span
            className={cn(
              'grid shrink-0 -rotate-6 place-items-center rounded-full border-2 border-ink bg-sky text-ink transition-[width,height]',
              open ? 'size-12' : 'size-10',
            )}
          >
            <Scale className={open ? 'size-6' : 'size-5'} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className={cn('font-bold', open && 'text-lg')}>
              {weights.length ? 'Пора взвеситься' : 'Запиши вес'}
            </span>
            <span className="text-sm text-muted-foreground">
              {open
                ? 'Листай линейку или набери цифру. Раз в неделю — и дефицит точнее.'
                : last
                  ? `Последний раз — ${shortDate(last.date)}`
                  : 'Раз в неделю — и дефицит точнее'}
            </span>
          </span>
          {!open && (
            <ChevronDown className="size-5 shrink-0 text-muted-foreground" />
          )}
        </button>
        <button
          type="button"
          aria-label="Позже"
          title="Позже"
          onClick={() => {
            snoozeWeighIn()
            setHidden(true)
          }}
          className="-mr-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <X className="size-5" />
        </button>
      </div>
      {open && (
        <div className="fade-in">
          <WeightForm onDone={() => setDone(true)} />
        </div>
      )}
    </Card>
  )
}

const shortDate = (iso: string) =>
  fromIso(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
