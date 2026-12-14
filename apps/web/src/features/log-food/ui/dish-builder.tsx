import { Plus, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  bju,
  dishPer100,
  eaten,
  foodOptions,
  searchFoods,
  sumMacros,
  useFoods,
  type DishIngredient,
  type FoodOption,
  type OwnProduct,
} from '@/entities/food'
import { haptic } from '@/shared/lib'
import { Button, Field, Input } from '@/shared/ui'
import { useSaveDish } from '../model/mutations'

/** Ингредиент в форме: граммы — строкой, пока их правят. */
type Row = Omit<DishIngredient, 'grams'> & { gramsText: string }

const toGrams = (s: string) => Math.round(Number(s.replace(',', '.')))

/**
 * Конструктор своего блюда: ингредиенты из тех же подсказок, что «Что съел?»,
 * граммы каждого и, по желанию, вес готового блюда (суп уварился, крупа
 * набрала воды). Состав на 100 г считается сразу; блюдо сохраняется своим
 * продуктом и дальше ищется как остальные.
 */
export function DishBuilder({
  dish,
  initialName = '',
  onSaved,
  onCancel,
}: {
  /** Поправить готовое блюдо; нет — новое */
  dish?: OwnProduct
  initialName?: string
  onSaved: (food: FoodOption) => void
  onCancel: () => void
}) {
  const { data: foods } = useFoods()
  const save = useSaveDish()
  const [name, setName] = useState(dish?.name ?? initialName.trim())
  const [rows, setRows] = useState<Row[]>(() =>
    (dish?.ingredients ?? []).map(({ grams, ...rest }) => ({
      ...rest,
      gramsText: String(grams),
    })),
  )
  const [cooked, setCooked] = useState(
    dish?.cookedGrams ? String(dish.cookedGrams) : '',
  )
  const [query, setQuery] = useState('')

  const options = useMemo(
    () =>
      foods
        ? // Блюдо не кладём в само себя.
          foodOptions(foods).filter((o) => !dish || o.dish?.id !== dish.id)
        : [],
    [foods, dish],
  )
  const results = query.trim() ? searchFoods(options, query, 6) : []

  const ingredients: DishIngredient[] = rows.map(({ gramsText, ...r }) => ({
    ...r,
    grams: toGrams(gramsText),
  }))
  const gramsOk = ingredients.every(
    (i) => Number.isFinite(i.grams) && i.grams >= 1 && i.grams <= 5000,
  )
  const raw = gramsOk ? ingredients.reduce((s, i) => s + i.grams, 0) : 0
  const cookedGrams = cooked.trim() ? toGrams(cooked) : null
  const cookedOk =
    cookedGrams === null ||
    (Number.isFinite(cookedGrams) && cookedGrams >= 1 && cookedGrams <= 50_000)
  const per100 =
    gramsOk && cookedOk ? dishPer100(ingredients, cookedGrams) : null
  const total = gramsOk
    ? sumMacros(ingredients.map((i) => eaten(i, i.grams)))
    : null
  const per100Ok =
    !!per100 &&
    per100.kcal <= 950 &&
    [per100.protein, per100.fat, per100.carbs].every((n) => n <= 100)
  const ok = name.trim().length > 0 && rows.length > 0 && per100Ok

  function add(o: FoodOption) {
    haptic()
    setRows((cur) => [
      ...cur,
      {
        name: o.name,
        kcal: o.kcal,
        protein: o.protein,
        fat: o.fat,
        carbs: o.carbs,
        gramsText: String(o.grams ?? 100),
      },
    ])
    setQuery('')
  }

  function submit() {
    if (!ok) return
    save.mutate(
      { id: dish?.id, name: name.trim(), ingredients, cookedGrams },
      {
        onSuccess: (p) =>
          onSaved({ ...p, source: 'own', grams: null, portion: null, dish: p }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-lg font-bold">
            {dish ? 'Изменить блюдо' : 'Своё блюдо'}
          </span>
          <span className="text-sm text-muted-foreground">
            Из чего готовил и сколько — посчитаем состав на 100 г.
          </span>
        </div>
        <button
          type="button"
          aria-label="Закрыть"
          onClick={onCancel}
          className="-mt-1 -mr-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
        >
          <X className="size-5" />
        </button>
      </div>

      <Field label="Название">
        <Input
          value={name}
          placeholder="Борщ, плов, сырники"
          onChange={(e) => setName(e.target.value)}
        />
      </Field>

      <div className="flex flex-col gap-2">
        <span className="mono-label text-muted-foreground">Ингредиенты</span>
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-bold">{r.name}</span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {Math.round(r.kcal)} ккал на 100 г
              </span>
            </span>
            <label className="flex h-11 w-24 shrink-0 items-center rounded-full border-2 border-input px-3 focus-within:border-ink">
              <input
                inputMode="numeric"
                aria-label={`${r.name}: граммы`}
                value={r.gramsText}
                maxLength={4}
                onFocus={(e) => e.target.select()}
                onChange={(e) =>
                  setRows((cur) =>
                    cur.map((x, j) =>
                      j === i
                        ? { ...x, gramsText: e.target.value.replace(/\D/g, '') }
                        : x,
                    ),
                  )
                }
                className="w-full min-w-0 bg-transparent font-mono text-lg font-bold tabular-nums outline-none"
              />
              <span className="text-muted-foreground">г</span>
            </label>
            <button
              type="button"
              aria-label={`Убрать «${r.name}»`}
              onClick={() => setRows((cur) => cur.filter((_, j) => j !== i))}
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-ink"
            >
              <X className="size-4" strokeWidth={3} />
            </button>
          </div>
        ))}

        <label className="flex h-11 items-center gap-2 rounded-full border-2 border-dashed border-input px-4 focus-within:border-ink">
          {query ? (
            <Search className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <Plus className="size-4 shrink-0" />
          )}
          <input
            value={query}
            placeholder="Добавить ингредиент"
            aria-label="Добавить ингредиент"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) =>
              e.key === 'Enter' && results[0] && add(results[0])
            }
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
          />
        </label>
        {query.trim() && (
          <div className="flex flex-col overflow-hidden rounded-md bg-muted">
            {results.map((o) => (
              <button
                key={`${o.source}:${o.name}`}
                type="button"
                onClick={() => add(o)}
                className="flex cursor-pointer flex-col gap-0.5 border-b border-border px-3 py-2 text-left last:border-b-0 hover:bg-background"
              >
                <span className="font-bold">{o.name}</span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {Math.round(o.kcal)} ккал · Б/Ж/У {bju(o)} на 100 г
                </span>
              </button>
            ))}
            {!results.length && (
              <span className="px-3 py-2 text-sm text-muted-foreground">
                Не нашлось. Сначала добавь его «Своим продуктом» с этикетки.
              </span>
            )}
          </div>
        )}
      </div>

      <Field label="Вес готового блюда, г — если взвешивал">
        <Input
          inputMode="numeric"
          value={cooked}
          placeholder={
            raw ? `${raw} — как сумма ингредиентов` : 'необязательно'
          }
          onChange={(e) => setCooked(e.target.value.replace(/\D/g, ''))}
        />
      </Field>
      <span className="-mt-2 text-xs text-muted-foreground">
        Суп уварился, крупа набрала воды — вес меняется, а калории те же. Взвесь
        кастрюлю с едой и вычти вес пустой.
      </span>

      {per100 && rows.length > 0 && (
        <div className="flex flex-col gap-1 rounded-md bg-muted p-3">
          <span className="mono-label text-muted-foreground">На 100 г</span>
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="display text-2xl whitespace-nowrap tabular-nums">
              {Math.round(per100.kcal)}
              <span className="ml-1 text-base">ккал</span>
            </span>
            <span className="font-mono text-sm whitespace-nowrap tabular-nums">
              Б/Ж/У {bju(per100)}
            </span>
          </span>
          {total && (
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              Всё блюдо: {Math.round(total.kcal)} ккал · {cookedGrams ?? raw} г
            </span>
          )}
          {!per100Ok && (
            <span className="text-sm font-semibold text-destructive">
              Для таких ингредиентов вес готового слишком маленький — проверь
              граммы.
            </span>
          )}
        </div>
      )}

      {save.isError && (
        <span className="text-sm text-destructive">
          {save.error.message || 'Не удалось сохранить'}
        </span>
      )}

      <div className="flex gap-2">
        <Button
          variant="ink"
          haptic
          className="flex-1"
          disabled={!ok || save.isPending}
          onClick={submit}
        >
          {dish ? 'Сохранить' : 'Сохранить блюдо'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </div>
  )
}
