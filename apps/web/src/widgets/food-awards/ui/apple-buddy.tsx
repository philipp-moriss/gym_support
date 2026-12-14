import { cn } from '@/shared/lib'

/** Настроение по серии: спит без серии, улыбается, с недели — в короне. */
export type BuddyMood = 'sleepy' | 'happy' | 'proud'

/**
 * Бумажное яблоко — талисман «Питания»: плоские вырезки палитры с чернильным
 * контуром, без теней. Рядом с серией от трёх дней — огонёк из бумажек.
 */
export function AppleBuddy({
  mood,
  flame,
  className,
}: {
  mood: BuddyMood
  flame: boolean
  className?: string
}) {
  const ink = 'var(--ink-black)'
  return (
    <svg
      viewBox="0 0 140 140"
      aria-hidden
      className={cn('buddy-bob overflow-visible', className)}
    >
      {/* Тело: яблоко чуть наклонено, как вырезка из бумаги. */}
      <g transform="rotate(-4 66 78)">
        <path
          d="M66 36 C50 26 22 30 18 62 C14 96 40 124 58 122 C62 121 64 119 66 119 C68 119 70 121 74 122 C92 124 118 96 114 62 C110 30 82 26 66 36 Z"
          fill="var(--bubblegum-pink)"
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

        {/* Лицо. */}
        {mood === 'sleepy' ? (
          <g fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round">
            <path d="M46 76 Q52 80 58 76" />
            <path d="M74 76 Q80 80 86 76" />
            <path d="M62 94 Q66 92 70 94" />
          </g>
        ) : (
          <g>
            <circle cx="52" cy="74" r="5" fill={ink} />
            <circle cx="80" cy="74" r="5" fill={ink} />
            <circle cx="54" cy="72" r="1.6" fill="var(--bone-white)" />
            <circle cx="82" cy="72" r="1.6" fill="var(--bone-white)" />
            <path
              d={
                mood === 'proud'
                  ? 'M54 88 Q66 102 78 88'
                  : 'M57 89 Q66 97 75 89'
              }
              fill={mood === 'proud' ? ink : 'none'}
              stroke={ink}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}
        {/* Румянец. */}
        <ellipse
          cx="42"
          cy="86"
          rx="6"
          ry="3.5"
          fill="var(--firecracker-red)"
          opacity="0.35"
        />
        <ellipse
          cx="90"
          cy="86"
          rx="6"
          ry="3.5"
          fill="var(--firecracker-red)"
          opacity="0.35"
        />

        {/* Корона за неделю подряд. */}
        {mood === 'proud' && (
          <path
            d="M44 34 L48 16 L58 28 L66 12 L74 28 L84 16 L88 34 Z"
            fill="var(--hi-vis-yellow)"
            stroke={ink}
            strokeWidth="3"
            strokeLinejoin="round"
            transform="translate(-6 -8) rotate(-10 66 24)"
          />
        )}
      </g>

      {/* Огонёк серии: три бумажных лепестка. */}
      {flame && (
        <g transform="translate(116 92) rotate(8)">
          <g className="buddy-flame">
            <path
              d="M0 34 C-16 30 -18 10 -6 -6 C-4 6 2 8 4 0 C14 10 18 30 0 34 Z"
              fill="var(--firecracker-red)"
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M0 32 C-8 28 -8 18 -2 10 C0 18 6 16 6 12 C10 20 8 30 0 32 Z"
              fill="var(--hi-vis-yellow)"
            />
          </g>
        </g>
      )}

      {/* «Zzz» из бумажек, пока серии нет. */}
      {mood === 'sleepy' && (
        <text
          x="104"
          y="40"
          fontSize="20"
          fontWeight="800"
          fill="var(--bone-white)"
          stroke={ink}
          strokeWidth="1"
          className="buddy-zzz"
        >
          z
        </text>
      )}
    </svg>
  )
}
