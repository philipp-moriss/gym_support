import { RefreshCw } from 'lucide-react'
import { cn } from '@/shared/lib'

/**
 * Фото как бумажный снимок на сцене: кремовая рамка, лёгкий наклон,
 * «Другое фото» — стикером на уголке. Во время разбора — линия скана.
 */
export function Polaroid({
  preview,
  small,
  scanning,
  caption,
  onRetake,
  alt,
}: {
  alt: string
  preview: string | null
  small: boolean
  scanning: boolean
  caption: string
  /** «Другое фото» — стикером на уголке; без него стикера нет */
  onRetake?: () => void
}) {
  return (
    <figure
      className={cn(
        'relative mx-auto flex w-full flex-col gap-2 rounded-md bg-card p-2.5 pb-3 text-card-foreground transition-[max-width,transform] duration-500 ease-out',
        small ? 'max-w-[220px] rotate-2' : 'max-w-md -rotate-2',
      )}
    >
      <div className="relative overflow-hidden rounded-sm bg-muted">
        {preview ? (
          <img
            src={preview}
            alt={alt}
            className={cn(
              'aspect-[4/3] w-full object-cover transition-[filter] duration-300',
              scanning && 'brightness-90 saturate-50',
            )}
          />
        ) : (
          <div className="aspect-[4/3] w-full animate-pulse" />
        )}
        {scanning && (
          <span
            aria-hidden
            className="scan-line absolute inset-x-0 h-1 bg-accent"
          />
        )}
      </div>
      <figcaption
        aria-live="polite"
        className={cn(
          'truncate px-1 text-center font-bold',
          small ? 'text-base' : 'text-lg',
        )}
      >
        {caption}
      </figcaption>
      {onRetake && !small && (
        <button
          type="button"
          onClick={onRetake}
          className="absolute -top-3 -right-2 inline-flex h-9 rotate-6 cursor-pointer items-center gap-1.5 rounded-full border-2 border-ink bg-accent px-3 text-sm font-bold text-ink transition-transform active:scale-95"
        >
          <RefreshCw className="size-4" />
          Другое фото
        </button>
      )}
    </figure>
  )
}
