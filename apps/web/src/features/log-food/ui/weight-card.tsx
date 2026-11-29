import { Scale, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  KCAL_PER_KG_FAT,
  type BodyWeight,
  type DeficitStats,
} from '@/entities/food'
import { fromIso } from '@/shared/lib'
import { Button, Card, LineChart } from '@/shared/ui'
import { useDeleteWeight } from '../model/weight'
import { WeightForm } from './weight-form'

const shortDate = (iso: string) =>
  fromIso(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })

/**
 * Вес: последнее взвешивание, «Записать» — хоть каждый день, график,
 * сверка с расчётом дефицита с того же дня и (с `history`) список записей.
 */
export function WeightCard({
  weights,
  deficit: d = null,
  history,
  readOnly,
}: {
  weights: BodyWeight[]
  /** С анкетой — сверка весов с расчётом дефицита за тот же отрезок. */
  deficit?: DeficitStats | null
  /** Список взвешиваний с удалением (страница «Вес»). */
  history?: boolean
  /** Тренер смотрит клиента: без записи и удаления. */
  readOnly?: boolean
}) {
  const remove = useDeleteWeight().mutate
  const [adding, setAdding] = useState(false)
  const first = weights[0]
  const last = weights.at(-1)
  const scales = first && last && weights.length > 1 ? last.kg - first.kg : null
  // Расчёт за тот же отрезок: дни с первого взвешивания.
  const estimate =
    d && first
      ? (d.countedDays
          .filter((x) => x.date >= first.date)
          .reduce((s, x) => s + x.balance, 0) /
          KCAL_PER_KG_FAT) *
        (d.mode === 'surplus' ? 1 : -1)
      : null
  const signed = (n: number) =>
    `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} кг`

  return (
    <Card className="gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sky text-ink">
          <Scale className="size-[18px]" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-bold">Вес</span>
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            {last
              ? `${last.kg.toLocaleString('ru-RU')} кг · ${shortDate(last.date)}`
              : readOnly
                ? 'взвешиваний нет'
                : 'ещё не записывал'}
          </span>
        </div>
        {!adding && !readOnly && (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            Записать
          </Button>
        )}
      </div>

      {adding && (
        <WeightForm
          autoFocus
          onDone={() => setAdding(false)}
          onCancel={() => setAdding(false)}
        />
      )}

      {weights.length > 1 ? (
        <>
          <LineChart
            points={weights.map((w) => ({
              label: shortDate(w.date),
              value: w.kg,
            }))}
            unit=" кг"
            height={140}
          />
          <p className="text-sm">
            По весам с {shortDate(first!.date)}: <b>{signed(scales!)}</b>
            {estimate !== null && (
              <span className="text-muted-foreground">
                {' '}
                · по расчёту ≈ {signed(estimate)}
              </span>
            )}
          </p>
        </>
      ) : readOnly ? null : (
        <p className="text-sm text-muted-foreground">
          Взвешивайся раз в неделю, утром натощак — увидишь тренд
          {d ? ' и сверку с расчётом дефицита' : ''}.
        </p>
      )}

      {history && weights.length > 0 && (
        <ul className="flex flex-col">
          {weights.toReversed().map((w, i, all) => {
            const prev = all[i + 1]
            const diff = prev ? w.kg - prev.kg : null
            return (
              <li
                key={w.date}
                className="flex items-center gap-3 border-t border-border py-2"
              >
                <span className="min-w-0 flex-1 text-sm">
                  {fromIso(w.date).toLocaleDateString('ru-RU', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'long',
                  })}
                </span>
                {diff !== null && Math.abs(diff) >= 0.05 && (
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {signed(diff)}
                  </span>
                )}
                <span className="font-mono font-bold tabular-nums">
                  {w.kg.toLocaleString('ru-RU')} кг
                </span>
                {!readOnly && (
                  <button
                    type="button"
                    aria-label={`Удалить вес за ${w.date}`}
                    onClick={() => remove(w.date)}
                    className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
