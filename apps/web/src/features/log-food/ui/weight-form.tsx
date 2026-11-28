import { useState } from 'react'
import { useWeights } from '@/entities/food'
import { haptic, todayIso } from '@/shared/lib'
import { Button } from '@/shared/ui'
import { parseNum } from '../model/parse'
import { useSetWeight } from '../model/weight'

/** Вес за сегодня: поле с последним весом и «Сохранить». */
export function WeightForm({
  autoFocus,
  onDone,
  onCancel,
}: {
  /** Только когда человек сам открыл запись — не в напоминании. */
  autoFocus?: boolean
  onDone?: () => void
  onCancel?: () => void
}) {
  const { data: weights = [] } = useWeights()
  const today = todayIso()
  const set = useSetWeight()
  const last = weights.at(-1)
  const [value, setValue] = useState(() =>
    last ? String(last.kg).replace('.', ',') : '',
  )
  const kg = Math.round(parseNum(value) * 10) / 10
  const ok = Number.isFinite(kg) && kg >= 30 && kg <= 300
  const save = () => {
    if (!ok) return
    haptic('success')
    set.mutate({ date: today, kg }, { onSuccess: onDone })
  }

  return (
    <div className="flex items-center gap-2">
      <label className="flex h-11 w-28 shrink-0 items-center rounded-md border-2 border-input bg-card px-3 text-card-foreground transition-[border-color,box-shadow] focus-within:border-ink focus-within:ring-4 focus-within:ring-ring/20">
        <input
          inputMode="decimal"
          enterKeyHint="done"
          aria-label="Вес, кг"
          value={value}
          maxLength={5}
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- сам нажал «Записать» — сразу ввод
          autoFocus={autoFocus}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          onChange={(e) =>
            setValue(
              e.target.value
                .replace('.', ',')
                .replace(/[^\d,]/g, '')
                .replace(/(,.*),/g, '$1'),
            )
          }
          className="w-full min-w-0 bg-transparent font-mono text-lg font-bold tabular-nums outline-none"
        />
        <span className="text-muted-foreground">кг</span>
      </label>
      <Button
        variant="ink"
        size="sm"
        disabled={!ok || set.isPending}
        onClick={save}
      >
        Сохранить
      </Button>
      {onCancel && (
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Отмена
        </Button>
      )}
    </div>
  )
}
