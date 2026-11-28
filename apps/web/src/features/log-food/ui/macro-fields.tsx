import { useState } from 'react'
import { kcalFromMacros, type useMacroInputs } from '../model/macro-inputs'
import { NumberField } from './number-field'

const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU')

/**
 * Белки, жиры, углеводы — и ккал последними: они считаются сами, но их
 * можно поправить (например, как на этикетке).
 */
export function MacroFields({
  m,
  decimal,
  per100,
  onEnter,
}: {
  m: ReturnType<typeof useMacroInputs>
  decimal?: boolean
  /** Состав на 100 г: каждого нутриента не больше 100 г. */
  per100?: boolean
  onEnter?: () => void
}) {
  // Откуда калории: жир в 2,25 раза калорийнее, без разбивки цифра удивляет.
  const auto = kcalFromMacros(m.values.protein, m.values.fat, m.values.carbs)
  const breakdown =
    Number.isFinite(auto) && auto > 0 && m.autoKcal ? auto : null
  const [showCalc, setShowCalc] = useState(false)
  const toggle = breakdown != null && (
    <button
      type="button"
      aria-expanded={showCalc}
      onClick={() => setShowCalc(!showCalc)}
      className="cursor-pointer font-bold text-card-foreground underline decoration-2 underline-offset-4"
    >
      {showCalc ? 'Скрыть расчёт' : 'Как посчитано'}
    </button>
  )
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-2">
        <NumberField
          label="белки"
          value={m.text.protein}
          onChange={(s) => m.set('protein', s)}
          decimal={decimal}
        />
        <NumberField
          label="жиры"
          value={m.text.fat}
          onChange={(s) => m.set('fat', s)}
          decimal={decimal}
        />
        <NumberField
          label="углев."
          value={m.text.carbs}
          onChange={(s) => m.set('carbs', s)}
          decimal={decimal}
        />
        <NumberField
          label="ккал"
          value={m.text.kcal}
          onChange={m.setKcal}
          decimal={decimal}
          onEnter={onEnter}
        />
      </div>
      <span className="text-sm text-muted-foreground">
        {per100 &&
        [m.values.protein, m.values.fat, m.values.carbs].some(
          (n) => n > 100,
        ) ? (
          <span className="text-destructive">
            На 100 г не бывает больше 100 г белков, жиров или углеводов.
          </span>
        ) : m.autoKcal ? (
          <>
            {per100
              ? 'Ккал считаются по БЖУ — если на этикетке иначе, поправь.'
              : 'Ккал считаются по БЖУ — можно поправить.'}{' '}
            {toggle}
          </>
        ) : (
          <>
            Ккал введены вручную.{' '}
            <button
              type="button"
              className="cursor-pointer font-bold text-card-foreground underline decoration-2 underline-offset-4"
              onClick={m.resetKcal}
            >
              Пересчитать по БЖУ
            </button>
          </>
        )}
      </span>
      {showCalc && breakdown != null && (
        <div className="rise flex flex-col gap-1 rounded-md bg-muted p-3 font-mono text-xs tabular-nums">
          <span>
            Белки {fmt(m.values.protein)} г × 4 = {fmt(m.values.protein * 4)}
          </span>
          <span>
            Жиры {fmt(m.values.fat)} г × 9 = {fmt(m.values.fat * 9)}
          </span>
          <span>
            Углеводы {fmt(m.values.carbs)} г × 4 = {fmt(m.values.carbs * 4)}
          </span>
          <span className="border-t border-border pt-1 font-bold">
            Итого {fmt(breakdown)} ккал
          </span>
          <span className="font-sans text-muted-foreground">
            В грамме жира 9 ккал, в белках и углеводах — по 4.
          </span>
        </div>
      )}
    </div>
  )
}
