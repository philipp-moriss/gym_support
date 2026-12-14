import { cn } from '@/shared/lib'

const TONES = [
  'bg-sky',
  'bg-lilac',
  'bg-matcha-cream',
  'bg-buttery-yellow',
  'bg-bubblegum-pink',
]

/** Кружок с первой буквой; цвет — по `seed` (логину), всегда один. */
export function Avatar({
  name,
  seed,
  dim,
  className,
}: {
  name: string
  seed: string
  /** Заблокирован или скрыт — бледнее. */
  dim?: boolean
  className?: string
}) {
  const tone =
    TONES[[...seed].reduce((s, ch) => s + ch.charCodeAt(0), 0) % TONES.length]
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink text-lg font-bold text-ink',
        tone,
        dim && 'opacity-40 grayscale',
        className,
      )}
    >
      {name.trim()[0]?.toUpperCase() ?? '?'}
    </span>
  )
}
