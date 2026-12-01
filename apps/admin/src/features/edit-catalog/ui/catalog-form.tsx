import { useState } from 'react'
import {
  MUSCLES,
  UNITS,
  type CatalogFields,
  type CatalogItem,
  type Muscle,
  type Unit,
} from '@/entities/catalog'
import { errorText } from '@/shared/api'
import {
  Button,
  Dialog,
  ErrorText,
  Field,
  Input,
  Select,
  Textarea,
} from '@/shared/ui'
import {
  useCreateCatalog,
  useUpdateCatalog,
} from '../model/use-catalog-mutations'

const blank: CatalogFields = {
  name: '',
  short: '',
  aliases: [],
  muscle: 'chest',
  unit: 'reps',
  perSide: false,
  weighted: true,
  step: 2.5,
  targetSets: 3,
  repsMin: 8,
  repsMax: 12,
  tips: [],
  howTo: [],
  hidden: false,
  position: 0,
}

const toFields = ({
  id: _i,
  slug: _s,
  images: _im,
  createdAt: _c,
  updatedAt: _u,
  ...rest
}: CatalogItem): CatalogFields => rest

const lines = (text: string) =>
  text
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean)

/** Новое упражнение каталога или правка существующего. */
export function CatalogForm({
  item,
  onClose,
}: {
  item?: CatalogItem
  onClose: () => void
}) {
  const [v, setV] = useState<CatalogFields>(() =>
    item ? toFields(item) : blank,
  )
  const [aliases, setAliases] = useState(v.aliases.join('\n'))
  const [tips, setTips] = useState(v.tips.join('\n'))
  const [howTo, setHowTo] = useState(v.howTo.join('\n'))
  const create = useCreateCatalog()
  const update = useUpdateCatalog()
  const saving = create.isPending || update.isPending
  const error = create.error ?? update.error
  const set = (patch: Partial<CatalogFields>) =>
    setV((cur) => ({ ...cur, ...patch }))
  const num = (s: string) => Number(s.replace(',', '.')) || 0

  const valid =
    v.name.trim().length > 0 && v.repsMax >= v.repsMin && v.repsMin > 0

  const submit = () => {
    if (!valid) return
    const fields = {
      ...v,
      aliases: lines(aliases),
      tips: lines(tips),
      howTo: lines(howTo),
    }
    if (item)
      update.mutate({ id: item.id, patch: fields }, { onSuccess: onClose })
    else create.mutate(fields, { onSuccess: onClose })
  }

  return (
    <Dialog
      title={item ? 'Упражнение каталога' : 'Новое упражнение'}
      onClose={onClose}
      closeOnBackdrop={false}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="Название">
          <Input
            value={v.name}
            onChange={(e) => set({ name: e.target.value })}
            maxLength={120}
            required
          />
        </Field>
        <Field label="Коротко" hint="Пусто — как название">
          <Input
            value={v.short}
            onChange={(e) => set({ short: e.target.value })}
            maxLength={60}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Мышцы">
            <Select
              value={v.muscle}
              onChange={(e) => set({ muscle: e.target.value as Muscle })}
            >
              {MUSCLES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Считаем">
            <Select
              value={v.unit}
              onChange={(e) => set({ unit: e.target.value as Unit })}
            >
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Подходы">
            <Input
              inputMode="numeric"
              value={v.targetSets}
              onChange={(e) => set({ targetSets: num(e.target.value) })}
            />
          </Field>
          <Field label="От">
            <Input
              inputMode="numeric"
              value={v.repsMin}
              onChange={(e) => set({ repsMin: num(e.target.value) })}
            />
          </Field>
          <Field label="До">
            <Input
              inputMode="numeric"
              value={v.repsMax}
              onChange={(e) => set({ repsMax: num(e.target.value) })}
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={v.weighted}
            onChange={(e) => set({ weighted: e.target.checked })}
          />
          С весом
        </label>
        {v.weighted && (
          <Field label="Шаг веса, кг">
            <Input
              inputMode="decimal"
              value={v.step}
              onChange={(e) => set({ step: num(e.target.value) })}
            />
          </Field>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={v.perSide}
            onChange={(e) => set({ perSide: e.target.checked })}
          />
          На каждую сторону
        </label>
        <Field label="Другие названия" hint="По одному в строке — для поиска">
          <Textarea
            value={aliases}
            onChange={(e) => setAliases(e.target.value)}
          />
        </Field>
        <Field label="Советы по технике" hint="По одному в строке">
          <Textarea value={tips} onChange={(e) => setTips(e.target.value)} />
        </Field>
        <Field label="Как делать" hint="Шаг в строке, 2–4 шага">
          <Textarea value={howTo} onChange={(e) => setHowTo(e.target.value)} />
        </Field>
        {item && item.images.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Фото: {item.images.length} шт. из стартового каталога.
          </p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={v.hidden}
            onChange={(e) => set({ hidden: e.target.checked })}
          />
          Скрыто из каталога
        </label>
        {v.repsMax < v.repsMin && (
          <ErrorText>Верх диапазона меньше низа.</ErrorText>
        )}
        {error && <ErrorText>{errorText(error)}</ErrorText>}
        <div className="flex gap-2">
          <Button type="submit" disabled={!valid || saving}>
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
