import { useState } from 'react'
import { SOURCE_LABEL, type BarcodeItem } from '@/entities/barcode'
import { errorText } from '@/shared/api'
import { Button, Dialog, ErrorText, Field, Input } from '@/shared/ui'
import { useUpdateBarcode } from '../model/use-barcode-mutations'

const show = (n: number) => String(n).replace('.', ',')
const num = (s: string) => Number(s.replace(',', '.').trim())

/** Исправить запись штрихкода: название, состав на 100 г, порцию. */
export function BarcodeForm({
  item,
  onClose,
}: {
  item: BarcodeItem
  onClose: () => void
}) {
  const update = useUpdateBarcode()
  const [name, setName] = useState(item.name)
  const [v, setV] = useState({
    kcal: show(item.kcal),
    protein: show(item.protein),
    fat: show(item.fat),
    carbs: show(item.carbs),
  })
  const [portion, setPortion] = useState(
    item.portion ? String(item.portion) : '',
  )
  const nums = {
    kcal: num(v.kcal),
    protein: num(v.protein),
    fat: num(v.fat),
    carbs: num(v.carbs),
  }
  const portionNum = portion.trim() ? Number(portion) : null
  const valid =
    name.trim().length > 0 &&
    Object.values(v).every((t) => t.trim() !== '') &&
    nums.kcal >= 0 &&
    nums.kcal <= 950 &&
    [nums.protein, nums.fat, nums.carbs].every((n) => n >= 0 && n <= 100) &&
    (portionNum === null ||
      (Number.isInteger(portionNum) && portionNum >= 1 && portionNum <= 5000))

  const field = (key: keyof typeof v, label: string) => (
    <Field label={label}>
      <Input
        inputMode="decimal"
        value={v[key]}
        onChange={(e) => setV((cur) => ({ ...cur, [key]: e.target.value }))}
      />
    </Field>
  )

  return (
    <Dialog title={`Штрихкод ${item.code}`} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          update.mutate(
            {
              code: item.code,
              patch: { name: name.trim(), ...nums, portion: portionNum },
            },
            { onSuccess: onClose },
          )
        }}
      >
        <p className="text-sm text-muted-foreground">
          Источник — {SOURCE_LABEL[item.source]}. Правка видна сразу всем, кто
          сканирует этот штрихкод.
        </p>
        <Field label="Название">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {field('kcal', 'Ккал')}
          {field('protein', 'Белки, г')}
          {field('fat', 'Жиры, г')}
          {field('carbs', 'Углеводы, г')}
        </div>
        <Field label="Порция, г" hint="Для «1 шт»; пусто — без порции">
          <Input
            inputMode="numeric"
            value={portion}
            onChange={(e) => setPortion(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
        <span className="text-xs text-muted-foreground">
          Состав — на 100 г.
        </span>
        <ErrorText>{update.isError ? errorText(update.error) : null}</ErrorText>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!valid || update.isPending}>
            Сохранить
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Отмена
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
