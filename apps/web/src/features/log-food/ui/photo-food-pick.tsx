import { Check, Search, Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { searchFoods, type FoodOption, type FoodSource } from '@/entities/food'
import { cn, haptic } from '@/shared/lib'
import { Sheet } from '@/shared/ui'
import type { PhotoFood } from '../model/photo'

const SOURCE: Record<FoodSource, string> = {
  recent: 'ты ел',
  own: 'мой продукт',
  base: 'справочник',
  barcode: 'штрихкод',
}

/** Своё ищем по главному слову: «Ветчина варёная» → «Ветчина». */
const headWord = (name: string) => name.trim().split(/\s+/)[0] ?? ''

/**
 * Шторка снизу для блюда с фото: первым — как оценил ИИ, дальше — похожее
 * из твоих продуктов, внизу — поиск, если нужного нет. Выбранное отмечено.
 */
export function PhotoFoodPick({
  ai,
  current,
  currentSource,
  options,
  onPick,
  onAi,
  onClose,
}: {
  /** Что сказал ИИ */
  ai: PhotoFood
  /** Название в строке сейчас */
  current: string
  /** Откуда состав строки; null — оценка ИИ */
  currentSource: FoodSource | null
  options: FoodOption[]
  onPick: (option: FoodOption) => void
  onAi: () => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const typed = query.trim()
  // Без поиска — только своё и недавнее, похожее на то, что сказал ИИ.
  const mine = options.filter(
    (o) => o.source === 'recent' || o.source === 'own',
  )
  const list = typed
    ? searchFoods(options, typed, 6)
    : searchFoods(mine, headWord(ai.name), 4)

  return (
    <Sheet label={`Чем считать «${ai.name}»`} onClose={onClose}>
      <div className="flex flex-col gap-0.5">
        <span className="text-lg font-bold">{ai.name}</span>
        <span className="text-sm text-muted-foreground">
          Выбери, чем считать: граммы останутся как на фото.
        </span>
      </div>
      <div
        role="listbox"
        aria-label="Варианты"
        className="-mx-2.5 flex max-h-[55dvh] flex-col gap-1 overflow-y-auto"
      >
        <Option
          selected={currentSource === null}
          icon={<Sparkles className="size-4" />}
          title="Как оценил ИИ"
          sub={`${ai.name} · ${Math.round(ai.kcal)} ккал / 100 г`}
          onClick={onAi}
        />

        <span className="mono-label px-2.5 pt-2 pb-0.5 text-muted-foreground">
          {typed ? 'Нашлось' : 'Из твоих продуктов'}
        </span>
        {list.length > 0 ? (
          list.map((o) => (
            <Option
              key={`${o.source}:${o.name}`}
              selected={o.name === current && o.source === currentSource}
              title={o.name}
              sub={`${SOURCE[o.source]} · ${Math.round(o.kcal)} ккал / 100 г`}
              onClick={() => onPick(o)}
            />
          ))
        ) : (
          <span className="px-2.5 py-1.5 text-sm text-muted-foreground">
            {typed ? 'Ничего не нашлось.' : 'Похожего пока нет — найди ниже.'}
          </span>
        )}
      </div>
      <label className="flex h-11 items-center gap-2 rounded-full bg-muted px-3.5">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input
          aria-label="Найти другой продукт"
          placeholder="Найти другое…"
          value={query}
          maxLength={60}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full min-w-0 bg-transparent text-[15px] outline-none"
        />
      </label>
    </Sheet>
  )
}

function Option({
  selected,
  icon,
  title,
  sub,
  onClick,
}: {
  selected: boolean
  icon?: ReactNode
  title: string
  sub: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => {
        haptic()
        onClick()
      }}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors',
        selected ? 'bg-accent text-ink' : 'hover:bg-muted',
      )}
    >
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-bold">{title}</span>
        <span className="truncate font-mono text-xs opacity-70 tabular-nums">
          {sub}
        </span>
      </span>
      {selected && <Check className="size-5 shrink-0" strokeWidth={3} />}
    </button>
  )
}
