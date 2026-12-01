import { Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib'
import { NumberedList, Sheet } from '@/shared/ui'
import type { Technique } from '../model/technique'

/** Сколько держим каждый кадр в «движении», мс. */
const FRAME_MS = 1000

/** Шторка «как делать»: движение, фото начала и конца, шаги и нюансы. */
export function ExerciseTechnique({
  technique,
  onClose,
}: {
  technique: Technique
  onClose: () => void
}) {
  // Фото, которое не загрузилось (нет сети и нет в кэше), просто прячем.
  const [broken, setBroken] = useState<string[]>([])
  const images = technique.images.filter((src) => !broken.includes(src))
  const hide = (src: string) => setBroken((b) => [...b, src])

  return (
    <Sheet label={`Как делать: ${technique.name}`} onClose={onClose}>
      <div className="-mx-1 flex max-h-[75dvh] flex-col gap-5 overflow-y-auto px-1">
        <h2 className="display text-2xl">{technique.name}</h2>

        {images.length === 2 && (
          <Motion name={technique.name} frames={images} onError={hide} />
        )}

        {images.length > 0 && (
          <div className={cn('grid gap-2', images.length > 1 && 'grid-cols-2')}>
            {images.map((src, i) => (
              <figure key={src} className="flex flex-col gap-1">
                <img
                  src={src}
                  alt={
                    images.length > 1
                      ? `${technique.name}: ${i === 0 ? 'начало' : 'конец'}`
                      : technique.name
                  }
                  loading="lazy"
                  onError={() => hide(src)}
                  className="aspect-[3/2] w-full rounded-md bg-muted object-cover"
                />
                {images.length > 1 && (
                  <figcaption
                    aria-hidden
                    className="mono-label text-muted-foreground"
                  >
                    {i === 0 ? 'Начало' : 'Конец'}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        )}

        {technique.howTo.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="mono-label text-muted-foreground">Как делать</h3>
            <NumberedList items={technique.howTo} />
          </section>
        )}

        {technique.tips.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="mono-label text-muted-foreground">Нюансы</h3>
            <NumberedList items={technique.tips} />
          </section>
        )}
      </div>
    </Sheet>
  )
}

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * «Движение»: начало и конец сменяют друг друга с плавным переходом — как
 * короткая анимация упражнения. Тап — пауза. При «уменьшить движение» стоит.
 */
function Motion({
  name,
  frames,
  onError,
}: {
  name: string
  frames: string[]
  onError: (src: string) => void
}) {
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => setFrame((f) => 1 - f), FRAME_MS)
    return () => clearInterval(t)
  }, [playing])

  return (
    <button
      type="button"
      onClick={() => setPlaying((p) => !p)}
      aria-label={playing ? 'Остановить движение' : 'Показать движение'}
      className="relative block aspect-[3/2] w-full shrink-0 cursor-pointer overflow-hidden rounded-md bg-muted"
    >
      {frames.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={i === 0 ? `${name}: движение` : ''}
          onError={() => onError(src)}
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-300',
            frame === i ? 'opacity-100' : 'opacity-0',
          )}
        />
      ))}
      <span className="mono-label absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink/70 px-2 py-1 text-ink-foreground">
        {playing ? (
          <Pause className="size-3" strokeWidth={3} />
        ) : (
          <Play className="size-3" strokeWidth={3} />
        )}
        Движение
      </span>
    </button>
  )
}
