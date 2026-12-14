import { cn } from '@/shared/lib'

/** Чипы-фильтры над списком: выбран один, рядом — сколько строк. */
export function FilterChips<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { key: K; label: string; count?: number }[]
  value: K
  onChange: (key: K) => void
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => {
        const active = value === o.key
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.key)}
            className={cn(
              'inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border-2 px-3.5 text-sm font-bold transition-colors',
              active
                ? 'border-ink bg-ink text-ink-foreground'
                : 'border-border hover:border-ink',
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span
                className={cn(
                  'font-mono text-xs tabular-nums',
                  active ? 'text-ink-foreground/70' : 'text-muted-foreground',
                )}
              >
                {o.count.toLocaleString('ru-RU')}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
