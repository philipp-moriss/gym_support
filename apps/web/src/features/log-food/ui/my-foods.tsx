import { ChefHat, ChevronRight, Package, Pencil, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { bju, useFoods, type OwnProduct } from '@/entities/food'
import { haptic } from '@/shared/lib'
import { Button, Card, Chip, Confirm, PageState } from '@/shared/ui'
import { useDeleteOwnFood } from '../model/mutations'
import { DishBuilder } from './dish-builder'
import { OwnProductForm } from './own-product-form'

type Editing =
  | { kind: 'view'; item: OwnProduct }
  | { kind: 'dish'; item?: OwnProduct }
  | { kind: 'product'; item: OwnProduct }

const isDish = (p: OwnProduct) => Boolean(p.ingredients?.length)

/**
 * «Моё»: свои блюда и продукты с этикетки. Тап по блюду — рецепт (его
 * открывают и у плиты), правка — оттуда; тап по продукту — правка.
 * Прошлые записи дневника хранят свой состав и от правок не меняются.
 */
export function MyFoods() {
  const { data, isPending, isError, refetch } = useFoods()
  const [editing, setEditing] = useState<Editing | null>(null)

  if (isError && !data)
    return <PageState error onRetry={() => void refetch()} />
  if (isPending || !data) return <PageState />

  if (editing?.kind === 'view') {
    // Блюдо могли поправить — показываем свежее из кэша.
    const item = data.own.find((p) => p.id === editing.item.id)
    if (item)
      return (
        <DishRecipe
          dish={item}
          onEdit={() => setEditing({ kind: 'dish', item })}
          onClose={() => setEditing(null)}
        />
      )
  }

  if (editing && editing.kind !== 'view') {
    const back = editing.item
    // Из рецепта правка возвращает к рецепту, остальное — к списку.
    const close = () =>
      setEditing(
        editing.kind === 'dish' && back ? { kind: 'view', item: back } : null,
      )
    return (
      <Card className="gap-4">
        {editing.kind === 'dish' ? (
          <DishBuilder dish={editing.item} onSaved={close} onCancel={close} />
        ) : (
          <OwnProductForm
            product={editing.item}
            onSaved={close}
            onCancel={close}
          />
        )}
        {editing.item && (
          <DeleteOwnFood item={editing.item} onDone={() => setEditing(null)} />
        )}
      </Card>
    )
  }

  const own = [...data.own].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  const dishes = own.filter(isDish)
  const products = own.filter((p) => !isDish(p))

  return (
    <div className="flex flex-col gap-6">
      <Button
        variant="ink"
        className="self-start"
        onClick={() => {
          haptic()
          setEditing({ kind: 'dish' })
        }}
      >
        <Plus className="size-4" />
        Собрать блюдо
      </Button>

      {!own.length && (
        <Card className="gap-2">
          <span className="font-bold">Здесь будут твои блюда и продукты</span>
          <span className="text-sm text-muted-foreground">
            Блюдо собирается из ингредиентов один раз — суп на три дня, плов,
            сырники — и дальше ищется в «Что съел?» как обычный продукт.
            Продукты с этикетки, которые ты заведёшь, тоже появятся тут.
          </span>
        </Card>
      )}

      {dishes.length > 0 && (
        <Section title="Блюда">
          {dishes.map((d) => (
            <Row
              key={d.id}
              item={d}
              dish
              onOpen={() => setEditing({ kind: 'view', item: d })}
            />
          ))}
        </Section>
      )}

      {products.length > 0 && (
        <Section title="Продукты">
          {products.map((p) => (
            <Row
              key={p.id}
              item={p}
              onOpen={() => setEditing({ kind: 'product', item: p })}
            />
          ))}
        </Section>
      )}
    </div>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2">
      <span className="mono-label text-stage-muted">{title}</span>
      <Card className="gap-0 py-1">{children}</Card>
    </section>
  )
}

function Row({
  item,
  dish,
  onOpen,
}: {
  item: OwnProduct
  dish?: boolean
  onOpen: () => void
}) {
  const Icon = dish ? ChefHat : Package
  return (
    <button
      type="button"
      onClick={() => {
        haptic()
        onOpen()
      }}
      className="flex cursor-pointer items-center gap-3 border-b border-border py-3 text-left last:border-b-0"
    >
      <span
        className={
          dish
            ? 'grid size-9 shrink-0 place-items-center rounded-full bg-matcha-cream'
            : 'grid size-9 shrink-0 place-items-center rounded-full bg-muted'
        }
      >
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-bold">{item.name}</span>
        {dish && item.ingredients && (
          <span className="truncate text-sm text-muted-foreground">
            {item.ingredients.map((i) => i.name.toLowerCase()).join(', ')}
          </span>
        )}
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {Math.round(item.kcal)} ккал · Б/Ж/У {bju(item)} на 100 г
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  )
}

function DeleteOwnFood({
  item,
  onDone,
}: {
  item: OwnProduct
  onDone: () => void
}) {
  const remove = useDeleteOwnFood()
  const [asking, setAsking] = useState(false)
  const what = isDish(item) ? 'блюдо' : 'продукт'

  if (!asking)
    return (
      <Button
        variant="ghost"
        size="sm"
        className="self-start text-destructive"
        onClick={() => setAsking(true)}
      >
        Удалить {what}
      </Button>
    )
  return (
    <Confirm
      danger
      text={`Удалить «${item.name}»? Записи в дневнике останутся, в поиске ${what} больше не появится.`}
      onCancel={() => setAsking(false)}
    >
      <Button
        variant="ink"
        size="sm"
        disabled={remove.isPending}
        onClick={() => {
          haptic()
          remove.mutate(item.id)
          onDone()
        }}
      >
        Удалить
      </Button>
    </Confirm>
  )
}

const FACTORS = [
  { k: 0.5, label: '½' },
  { k: 1, label: '1' },
  { k: 2, label: '2' },
  { k: 3, label: '3' },
]

const fmtGrams = (g: number) => Math.round(g).toLocaleString('ru-RU')

/**
 * Рецепт блюда для чтения — его открывают у плиты, поэтому без полей.
 * Множитель пересчитывает граммы, если готовишь больше или меньше.
 */
function DishRecipe({
  dish,
  onEdit,
  onClose,
}: {
  dish: OwnProduct
  onEdit: () => void
  onClose: () => void
}) {
  const [k, setK] = useState(1)
  const ingredients = dish.ingredients ?? []
  const raw = ingredients.reduce((s, i) => s + i.grams, 0)
  const weight = dish.cookedGrams ?? raw
  // По ингредиентам, а не по округлённому составу на 100 г.
  const totalKcal = ingredients.reduce(
    (s, i) => s + (i.kcal * i.grams * k) / 100,
    0,
  )

  return (
    <Card className="gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="mono-label text-muted-foreground">Рецепт</span>
          <span className="text-2xl font-bold">{dish.name}</span>
        </div>
        <button
          type="button"
          aria-label="Закрыть"
          onClick={onClose}
          className="-mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-muted"
        >
          <X className="size-5" />
        </button>
      </div>

      <div
        className="flex flex-col gap-2"
        role="group"
        aria-labelledby="portions"
      >
        <span id="portions" className="mono-label text-muted-foreground">
          Сколько порций готовлю
        </span>
        <div className="flex flex-wrap gap-2">
          {FACTORS.map((f) => (
            <Chip
              key={f.k}
              active={k === f.k}
              onClick={() => {
                haptic()
                setK(f.k)
              }}
            >
              {f.label}
            </Chip>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          1 — как в рецепте, 2 — вдвое больше. Граммы ниже пересчитаются.
        </span>
      </div>

      <div className="flex flex-col">
        <span className="mono-label pb-1 text-muted-foreground">
          Ингредиенты
        </span>
        {ingredients.map((i) => (
          <div
            key={i.name}
            className="flex items-baseline justify-between gap-3 border-b border-border py-3 last:border-b-0"
          >
            <span className="min-w-0 text-lg">{i.name}</span>
            <span className="shrink-0 font-mono text-xl font-bold tabular-nums">
              {fmtGrams(i.grams * k)} г
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1 rounded-md bg-muted p-4">
        <span className="mono-label text-muted-foreground">
          {dish.cookedGrams ? 'Готовое блюдо весит' : 'Вес без учёта готовки'}
        </span>
        <span className="font-mono text-lg font-bold tabular-nums">
          {fmtGrams(weight * k)} г · {Math.round(totalKcal)} ккал
        </span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {Math.round(dish.kcal)} ккал · Б/Ж/У {bju(dish)} на 100 г
        </span>
      </div>

      <Button variant="ghost" className="self-start" onClick={onEdit}>
        <Pencil className="size-4" />
        Изменить
      </Button>
    </Card>
  )
}
