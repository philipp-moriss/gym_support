import { Camera, ChefHat, Plus, ScanBarcode, Search, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  bju,
  eaten,
  foodOptions,
  mealAt,
  searchFoods,
  useFoods,
  useMealTimes,
  type FoodOption,
  type MealKind,
  type OwnProduct,
} from '@/entities/food'
import { useMe } from '@/entities/session'
import { cn, haptic } from '@/shared/lib'
import { Card } from '@/shared/ui'
import { barcodeOption, useBarcodeLookup } from '../model/barcode'
import { useAddFood } from '../model/mutations'
import { BarcodeScanner } from './barcode-scanner'
import { DishBuilder } from './dish-builder'
import { GramsPicker } from './grams-picker'
import { OwnProductForm } from './own-product-form'
import { PhotoFoodCard } from './photo-food'

const SOURCE_LABEL = {
  recent: 'недавнее',
  own: 'моё',
  base: null,
  barcode: 'штрихкод',
} as const

/**
 * Строка «Что съел?»: пишешь — сразу подсказки (недавние, свои, справочник),
 * тап — граммы уже подставлены — «Добавить». Пустое поле в фокусе показывает
 * недавние: повторить привычное — два касания.
 */
export function FoodAdder({ date }: { date: string }) {
  const { data: foods, isError } = useFoods()
  // Еда по фото — только с Pro (пока включает админ).
  const pro = useMe().data?.pro === true
  const addFood = useAddFood()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [picked, setPickedFood] = useState<FoodOption | null>(null)
  const mealTimes = useMealTimes()
  /** Когда выбран продукт: приём по умолчанию — по личному времени приёмов. */
  const [pickedAt, setPickedAt] = useState(0)
  const pickedMeal = useMemo(
    () => mealAt(new Date(pickedAt), mealTimes),
    [pickedAt, mealTimes],
  )
  const setPicked = (food: FoodOption | null) => {
    if (food) setPickedAt(Date.now())
    setPickedFood(food)
  }
  // Выбрал из длинного списка — список схлопнулся, а страница осталась
  // пролистанной вниз. Подтягиваем карточку граммов к верху экрана.
  const pickedRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!picked) return
    const id = requestAnimationFrame(() =>
      pickedRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    )
    return () => cancelAnimationFrame(id)
  }, [picked])
  const [creating, setCreating] = useState(false)
  /** Конструктор блюда: новое (с названием из поиска) или правка своего. */
  const [dishEdit, setDishEdit] = useState<{
    dish?: OwnProduct
    name?: string
  } | null>(null)
  /** Фото еды на разборе. */
  const [photo, setPhoto] = useState<File | null>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const takePhoto = () => {
    haptic()
    photoInput.current?.click()
  }
  const [scanning, setScanning] = useState(false)
  /** Штрихкод, которого нет нигде: вносим состав с этикетки. */
  const [unknownCode, setUnknownCode] = useState<{
    code: string
    name: string
  } | null>(null)
  const lookup = useBarcodeLookup()
  const lookupMutate = lookup.mutate

  const onCode = useCallback(
    (code: string) => {
      setScanning(false)
      lookupMutate(code, {
        onSuccess: (r) =>
          r.product
            ? setPicked(barcodeOption(r.product))
            : setUnknownCode({ code, name: r.name ?? '' }),
      })
    },
    [lookupMutate],
  )
  const closeScanner = useCallback(() => setScanning(false), [])

  const options = useMemo(() => (foods ? foodOptions(foods) : []), [foods])
  const results = query.trim()
    ? searchFoods(options, query)
    : options.filter((o) => o.source === 'recent').slice(0, 8)

  function reset() {
    setQuery('')
    setOpen(false)
    setPicked(null)
    setCreating(false)
    setDishEdit(null)
    setPhoto(null)
    setUnknownCode(null)
    lookup.reset()
    inputRef.current?.blur()
  }

  function pick(o: FoodOption) {
    haptic()
    setPicked(o)
  }

  function add(food: FoodOption, grams: number, meal: MealKind) {
    addFood.mutate({
      date,
      name: food.name,
      meal,
      grams,
      kcal: food.kcal,
      protein: food.protein,
      fat: food.fat,
      carbs: food.carbs,
    })
    reset()
  }

  // Телефон сам предложит камеру или галерею: фото уходит в карточку разбора.
  const photoPicker = (
    <input
      ref={photoInput}
      type="file"
      accept="image/*"
      className="hidden"
      aria-hidden
      tabIndex={-1}
      onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        setOpen(false)
        setPickedAt(Date.now())
        setPhoto(file)
      }}
    />
  )

  if (photo)
    return (
      <Card className="rise">
        {photoPicker}
        <PhotoFoodCard
          key={`${photo.name}:${photo.lastModified}:${photo.size}`}
          date={date}
          file={photo}
          meal={pickedMeal}
          onDone={reset}
          onRetake={takePhoto}
        />
      </Card>
    )

  if (dishEdit)
    return (
      <Card className="rise">
        <DishBuilder
          dish={dishEdit.dish}
          initialName={dishEdit.name}
          onSaved={(food) => {
            setDishEdit(null)
            setPicked(food)
          }}
          onCancel={() => setDishEdit(null)}
        />
      </Card>
    )

  if (picked)
    return (
      <Card ref={pickedRef} className="rise scroll-mt-4">
        <GramsPicker
          food={picked}
          meal={pickedMeal}
          onAdd={(g, meal) => add(picked, g, meal)}
          onCancel={() => setPicked(null)}
          onEditDish={
            picked.dish
              ? () => {
                  setDishEdit({ dish: picked.dish })
                  setPicked(null)
                }
              : undefined
          }
        />
      </Card>
    )

  if (unknownCode)
    return (
      <Card className="rise">
        <OwnProductForm
          initialName={unknownCode.name}
          barcode={unknownCode.code}
          onSaved={(food) => {
            setUnknownCode(null)
            setPicked(food)
          }}
          onCancel={() => setUnknownCode(null)}
        />
      </Card>
    )

  if (creating)
    return (
      <Card className="rise">
        <OwnProductForm
          initialName={query}
          onSaved={setPicked}
          onCancel={() => setCreating(false)}
        />
      </Card>
    )

  return (
    <div className="flex flex-col gap-2">
      {photoPicker}
      {scanning && <BarcodeScanner onCode={onCode} onClose={closeScanner} />}
      <div className="flex items-center gap-2">
        <label className="flex h-13 min-w-0 flex-1 items-center gap-2 rounded-full bg-card px-4 text-card-foreground transition-[box-shadow] focus-within:ring-4 focus-within:ring-accent">
          {open ? (
            <Search className="size-5 shrink-0 text-muted-foreground" />
          ) : (
            <Plus className="size-5 shrink-0" />
          )}
          <input
            ref={inputRef}
            value={query}
            enterKeyHint="search"
            placeholder="Что съел?"
            aria-label="Что съел"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
            onFocus={() => setOpen(true)}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) pick(results[0])
              if (e.key === 'Escape') reset()
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Очистить"
              className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full bg-muted text-muted-foreground"
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
            >
              <X className="size-4" />
            </button>
          )}
          {!query && pro && (
            <button
              type="button"
              aria-label="Еда по фото"
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-muted"
              onMouseDown={(e) => e.preventDefault()}
              onClick={takePhoto}
            >
              <Camera className="size-5" />
            </button>
          )}
          {!query && (
            <button
              type="button"
              aria-label="Сканировать штрихкод"
              className="-mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-muted"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                haptic()
                lookup.reset()
                setScanning(true)
              }}
            >
              <ScanBarcode className="size-5" />
            </button>
          )}
        </label>
        {open && (
          <button
            type="button"
            className="shrink-0 cursor-pointer px-1 font-bold text-bone-white"
            onClick={reset}
          >
            Отмена
          </button>
        )}
      </div>

      {lookup.isPending && (
        <p className="text-center text-sm text-stage-muted">
          Ищем продукт по штрихкоду…
        </p>
      )}
      {lookup.isError && (
        <p className="text-center text-sm text-stage-muted">
          Не получилось найти — нет связи. Найди продукт поиском или попробуй
          позже.
        </p>
      )}

      {open && (
        <Card className="rise gap-0 p-0">
          {isError && !foods && (
            <span className="p-4 text-sm text-muted-foreground">
              Не удалось загрузить продукты.
            </span>
          )}
          {!query.trim() && results.length > 0 && (
            <span className="mono-label px-4 pt-4 pb-1 text-muted-foreground">
              Недавние
            </span>
          )}
          {!query.trim() && !results.length && foods && (
            <span className="p-4 text-sm text-muted-foreground">
              Начни писать: «греч», «кур гр», «банан».
            </span>
          )}
          {results.map((o) => (
            <button
              key={`${o.source}:${o.name}`}
              type="button"
              // Не даём полю потерять фокус раньше клика — иначе список схлопнется.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              className={cn(
                'flex cursor-pointer flex-col gap-0.5 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0',
                // Свои блюда — то, что повторяют чаще всего: видно сразу.
                o.dish
                  ? 'bg-matcha-cream/35 hover:bg-matcha-cream/60 active:bg-matcha-cream/60'
                  : 'hover:bg-muted active:bg-muted',
              )}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-1.5 font-bold">
                  {o.dish && (
                    <ChefHat
                      className="size-4 shrink-0"
                      aria-label="Своё блюдо"
                    />
                  )}
                  {o.name}
                </span>
                {query.trim() && !o.dish && SOURCE_LABEL[o.source] && (
                  <span className="mono-label shrink-0 text-muted-foreground">
                    {SOURCE_LABEL[o.source]}
                  </span>
                )}
              </span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {o.source === 'recent' && o.grams
                  ? `${o.grams} г · ${Math.round(eaten(o, o.grams).kcal)} ккал · Б/Ж/У ${bju(eaten(o, o.grams))}`
                  : `${Math.round(o.kcal)} ккал · Б/Ж/У ${bju(o)} на 100 г`}
              </span>
            </button>
          ))}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              haptic()
              setCreating(true)
            }}
            className={cn(
              'flex cursor-pointer items-center gap-2 px-4 py-3 text-left font-bold transition-colors hover:bg-muted',
              results.length > 0 && 'border-t border-border',
            )}
          >
            <Plus className="size-4" />
            {query.trim()
              ? `Добавить свой: «${query.trim()}»`
              : 'Добавить свой продукт'}
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              haptic()
              setDishEdit({ name: query })
            }}
            className="flex cursor-pointer items-center gap-2 border-t border-border px-4 py-3 text-left font-bold transition-colors hover:bg-muted"
          >
            <ChefHat className="size-4" />
            Собрать блюдо из ингредиентов
          </button>
        </Card>
      )}
    </div>
  )
}
