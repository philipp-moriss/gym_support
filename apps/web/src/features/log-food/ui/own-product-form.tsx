import { useState } from 'react'
import type { FoodOption, OwnProduct } from '@/entities/food'
import { useMe } from '@/entities/session'
import { Button, Field, Input } from '@/shared/ui'
import { barcodeOption, useAddBarcode } from '../model/barcode'
import { useAddProduct, useUpdateProduct } from '../model/mutations'
import { useMacroInputs } from '../model/macro-inputs'
import { LabelPhoto } from './label-photo'
import { MacroFields } from './macro-fields'

/**
 * «Добавить свой»: название и состав на 100 г с этикетки. Продукт
 * сохраняется в «свои» и дальше ищется как остальные. С `barcode` — продукт
 * по неизвестному штрихкоду: пополняет общую базу, следующий скан найдёт его
 * у всех. С `product` — правка своего продукта («Моё»).
 */
export function OwnProductForm({
  initialName = '',
  barcode,
  product,
  onSaved,
  onCancel,
}: {
  initialName?: string
  barcode?: string
  product?: OwnProduct
  onSaved: (food: FoodOption) => void
  onCancel: () => void
}) {
  const own = useAddProduct()
  const update = useUpdateProduct()
  const byCode = useAddBarcode()
  const add = barcode ? byCode : product ? update : own
  const [name, setName] = useState(product?.name ?? initialName.trim())
  const m = useMacroInputs(product)
  // Pro: таблицу КБЖУ можно сфоткать — заполнит ИИ (и для штрихкода, и для своего).
  const pro = useMe().data?.pro === true
  const [portion, setPortion] = useState<number | null>(null)
  const nums = m.values
  // 0 ккал — нормально (вода, напитки без сахара, ваниль), но не пустая форма.
  const filled = Object.values(m.text).some((t) => t.trim() !== '')
  const ok =
    name.trim().length > 0 &&
    filled &&
    Number.isFinite(nums.kcal) &&
    nums.kcal >= 0 &&
    nums.kcal <= 950 &&
    [nums.protein, nums.fat, nums.carbs].every(
      (n) => Number.isFinite(n) && n <= 100,
    )

  function save() {
    if (!ok) return
    if (barcode)
      return byCode.mutate(
        {
          code: barcode,
          name: name.trim(),
          ...nums,
          ...(portion && portion <= 5000 && { portion }),
        },
        { onSuccess: ({ product }) => onSaved(barcodeOption(product)) },
      )
    const toOption = (p: OwnProduct): FoodOption => ({
      ...p,
      source: 'own',
      grams: null,
      portion: null,
    })
    if (product)
      return update.mutate(
        { id: product.id, name: name.trim(), ...nums },
        { onSuccess: (p) => onSaved(toOption(p)) },
      )
    own.mutate(
      { name: name.trim(), ...nums },
      {
        onSuccess: (p) => onSaved(toOption(p)),
      },
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-lg font-bold">
          {barcode ? 'Новый продукт' : product ? 'Продукт' : 'Свой продукт'}
        </span>
        {barcode && (
          <span className="text-sm text-muted-foreground">
            Штрихкода {barcode} пока нет в базе.{' '}
            {pro
              ? 'Впиши состав или нажми «Скан таблицы»'
              : 'Впиши состав с этикетки'}{' '}
            — в следующий раз найдётся сразу, и не только у тебя.
          </span>
        )}
      </div>
      <Field label="Название">
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      {pro ? (
        <LabelPhoto
          name={name}
          onRead={(l) => {
            if (l.name && !name.trim()) setName(l.name)
            if (l.per100) m.fill(l.per100)
            setPortion(l.portion)
          }}
        >
          <MacroFields m={m} decimal per100 onEnter={save} />
        </LabelPhoto>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="mono-label text-muted-foreground">
            Состав на 100 г — с этикетки
          </span>
          <MacroFields m={m} decimal per100 onEnter={save} />
        </div>
      )}
      {add.isError && (
        <span className="text-sm text-destructive">
          {add.error.message || 'Не удалось сохранить'}
        </span>
      )}
      <div className="flex gap-2">
        <Button
          variant="ink"
          haptic
          className="flex-1"
          disabled={!ok || add.isPending}
          onClick={save}
        >
          {product ? 'Сохранить' : 'Дальше: граммы'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </div>
  )
}
