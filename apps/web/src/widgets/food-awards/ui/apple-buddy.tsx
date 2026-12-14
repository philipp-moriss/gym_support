import { cn } from '@/shared/lib'

/**
 * Бумажное яблоко — знак серии «Питания»: плоская вырезка палитры
 * с чернильным контуром, без лица и теней. Без серии — бледное,
 * с серии от трёх дней рядом горит бумажный огонёк, с недели — побольше.
 */
export function AppleBuddy({
  lit,
  flame,
  big,
  className,
}: {
  /** Серия идёт: яблоко в цвете */
  lit: boolean
  /** Огонёк рядом */
  flame: boolean
  /** Неделя и больше: огонёк крупнее */
  big?: boolean
  className?: string
}) {
  const ink = 'var(--ink-black)'
  return (
    <svg
      viewBox="0 0 140 140"
      aria-hidden
      className={cn(lit && 'buddy-bob', 'overflow-visible', className)}
    >
      <g transform="rotate(-4 66 78)" opacity={lit ? 1 : 0.45}>
        <path
          d="M66 36 C50 26 22 30 18 62 C14 96 40 124 58 122 C62 121 64 119 66 119 C68 119 70 121 74 122 C92 124 118 96 114 62 C110 30 82 26 66 36 Z"
          fill={lit ? 'var(--firecracker-red)' : 'var(--muted)'}
          stroke={ink}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Блик — бумажная полоска. */}
        <path
          d="M32 60 C34 50 40 44 48 42"
          fill="none"
          stroke="var(--bone-white)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Хвостик и лист. */}
        <path
          d="M66 36 C66 28 68 20 72 14"
          fill="none"
          stroke={ink}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M72 22 C80 10 96 10 100 16 C92 26 80 28 72 22 Z"
          fill="var(--matcha-cream)"
          stroke={ink}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </g>

      {/* Огонёк серии: бумажные лепестки. */}
      {flame && (
        <g
          transform={
            big
              ? 'translate(112 80) rotate(8) scale(1.35)'
              : 'translate(116 92) rotate(8)'
          }
        >
          <g className="buddy-flame">
            <path
              d="M0 34 C-16 30 -18 10 -6 -6 C-4 6 2 8 4 0 C14 10 18 30 0 34 Z"
              fill="var(--hi-vis-yellow)"
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M0 32 C-8 28 -8 18 -2 10 C0 18 6 16 6 12 C10 20 8 30 0 32 Z"
              fill="var(--firecracker-red)"
            />
          </g>
        </g>
      )}
    </svg>
  )
}
