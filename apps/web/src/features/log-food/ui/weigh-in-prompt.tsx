import { Scale, X } from 'lucide-react'
import { useState } from 'react'
import { useWeights } from '@/entities/food'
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
  // Сначала «записали»: после записи напоминание уже «не нужно».
  if (done)
    return (
      <p className="fade-in text-center text-sm text-stage-muted">
        Записали. Следующее напоминание — через неделю.
      </p>
    )
  if (!weights || hidden || !weighInDue(weights)) return null

  return (
    <Card className="rise gap-3">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sky text-ink">
          <Scale className="size-[18px]" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">
            {weights.length ? 'Неделя прошла — взвесишься?' : 'Запиши вес'}
          </span>
          <span className="text-sm text-muted-foreground">
            Раз в неделю достаточно — дефицит станет точнее.
          </span>
        </div>
        <button
          type="button"
          aria-label="Позже"
          title="Позже"
          onClick={() => {
            snoozeWeighIn()
            setHidden(true)
          }}
          className="-mt-1 -mr-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <X className="size-5" />
        </button>
      </div>
      <WeightForm onDone={() => setDone(true)} />
    </Card>
  )
}
