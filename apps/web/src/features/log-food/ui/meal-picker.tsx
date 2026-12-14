import { MEALS, type MealKind } from '@/entities/food'
import { cn, haptic } from '@/shared/lib'

/** Завтрак / обед / ужин — переключатель в одну строку. */
export function MealPicker({
  value,
  onChange,
}: {
  value: MealKind
  onChange: (meal: MealKind) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Приём пищи"
      className="grid grid-cols-3 rounded-full bg-muted p-1"
    >
      {MEALS.map((m) => (
        <button
          key={m.key}
          type="button"
          role="radio"
          aria-checked={value === m.key}
          onClick={() => {
            haptic()
            onChange(m.key)
          }}
          className={cn(
            'h-8 cursor-pointer rounded-full text-sm font-bold transition-colors',
            value === m.key
              ? 'bg-card text-card-foreground'
              : 'text-muted-foreground',
          )}
        >
          {m.label}
        </button>
      ))}
    </div>
  )
}
