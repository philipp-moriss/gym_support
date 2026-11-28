import { useState } from 'react'
import type { FoodOption } from '@/entities/food'
import { Button, Field, Input } from '@/shared/ui'
import { barcodeOption, useAddBarcode } from '../model/barcode'
import { useAddProduct } from '../model/mutations'
import { useMacroInputs } from '../model/macro-inputs'
import { MacroFields } from './macro-fields'

/**
 * «Добавить свой»: название и состав на 100 г с этикетки. Продукт
 * сохраняется в «свои» и дальше ищется как остальные. С `barcode` — продукт
 * по неизвестному штрихкоду: пополняет общую базу, следующий скан найдёт его
 * у всех.
 */
export function OwnProductForm({
  initialName,
  barcode,
  onSaved,
  onCancel,
}: {
  initialName: string
  barcode?: string
  onSaved: (food: FoodOption) => void
  onCancel: () => void
}) {
  const own = useAddProduct()
  const byCode = useAddBarcode()
  const add = barcode ? byCode : own
  const [name, setName] = useState(initialName.trim())
  const m = useMacroInputs()
  const nums = m.values
  const ok =
    name.trim().length > 0 &&
    Number.isFinite(nums.kcal) &&
    nums.kcal > 0 &&
    nums.kcal <= 950 &&
    [nums.protein, nums.fat, nums.carbs].every(
      (n) => Number.isFinite(n) && n <= 100,
    )

  function save() {
    if (!ok) return
    if (barcode)
      return byCode.mutate(
        { code: barcode, name: name.trim(), ...nums },
        { onSuccess: ({ product }) => onSaved(barcodeOption(product)) },
      )
    own.mutate(
      { name: name.trim(), ...nums },
      {
        onSuccess: (p) =>
          onSaved({ ...p, source: 'own', grams: null, portion: null }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-lg font-bold">
          {barcode ? 'Новый продукт' : 'Свой продукт'}
        </span>
        {barcode && (
          <span className="text-sm text-muted-foreground">
            Штрихкода {barcode} пока нет в базе. Перепиши состав с этикетки — в
            следующий раз продукт найдётся сразу, и не только у тебя.
          </span>
        )}
      </div>
      <Field label="Название">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="mono-label text-muted-foreground">
          Состав на 100 г — с этикетки
        </span>
        <MacroFields m={m} decimal per100 onEnter={save} />
      </div>
      {add.isError && (
        <span className="text-sm text-destructive">
          {add.error.message || 'Не удалось сохранить'}
        </span>
      )}
      <div className="flex gap-2">
        <Button
          variant="ink"
          className="flex-1"
          disabled={!ok || add.isPending}
          onClick={save}
        >
          Дальше: граммы
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </div>
  )
}
