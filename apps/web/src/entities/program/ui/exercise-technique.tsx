import { useState } from 'react'
import { cn } from '@/shared/lib'
import { NumberedList, Sheet } from '@/shared/ui'

/** Что нужно шторке техники: у упражнения программы и у записи каталога одно и то же. */
export interface Technique {
  name: string
  images: string[]
  howTo: string[]
  tips: string[]
}

/** Есть ли что показать по глазику. */
export const hasTechnique = (t: Omit<Technique, 'name'>) =>
  t.images.length + t.howTo.length + t.tips.length > 0

/** Шторка «как делать»: фото начала и конца, шаги и нюансы. */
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

  return (
    <Sheet label={`Как делать: ${technique.name}`} onClose={onClose}>
      <div className="-mx-1 flex max-h-[75dvh] flex-col gap-5 overflow-y-auto px-1">
        <h2 className="display text-2xl">{technique.name}</h2>

        {images.length > 0 && (
          <div className={cn('grid gap-2', images.length > 1 && 'grid-cols-2')}>
            {images.map((src, i) => (
              <figure key={src} className="flex flex-col gap-1">
                <img
                  src={src}
                  alt={images.length > 1 ? (i === 0 ? 'Начало' : 'Конец') : ''}
                  loading="lazy"
                  onError={() => setBroken((b) => [...b, src])}
                  className="aspect-square w-full rounded-md bg-muted object-cover"
                />
                {images.length > 1 && (
                  <figcaption className="mono-label text-muted-foreground">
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
