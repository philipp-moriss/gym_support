import { Camera } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { mealAt, useMealTimes } from '@/entities/food'
import { haptic } from '@/shared/lib'
import { BottomAction } from '@/shared/ui'
import { takePhotoDraft } from '../model/photo-draft'
import { PhotoFoodCard } from './photo-food'

/**
 * Экран «Еда по фото»: фото пришло из «Что съел?» или выбирается здесь.
 * Дальше — уточнение, разбор по кнопке, правка и добавление в дневник.
 */
export function PhotoFoodScreen({
  date,
  onDone,
}: {
  date: string
  /** Добавили в дневник — назад к дню */
  onDone: () => void
}) {
  const [file, setFile] = useState<File | null>(takePhotoDraft)
  const input = useRef<HTMLInputElement>(null)
  const mealTimes = useMealTimes()
  // Приём по умолчанию — по личному времени приёмов на момент открытия.
  const [openedAt] = useState(Date.now)
  const meal = useMemo(
    () => mealAt(new Date(openedAt), mealTimes),
    [openedAt, mealTimes],
  )
  const pick = () => {
    haptic()
    input.current?.click()
  }

  return (
    <div className="flex flex-col gap-6">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) setFile(f)
        }}
      />
      {file ? (
        <PhotoFoodCard
          key={`${file.name}:${file.lastModified}:${file.size}`}
          date={date}
          file={file}
          meal={meal}
          onDone={onDone}
          onRetake={pick}
        />
      ) : (
        <>
          {/* Пустой «полароид»: тап по нему — тоже выбор фото. */}
          <button
            type="button"
            onClick={pick}
            className="rise mx-auto flex w-full max-w-md -rotate-2 cursor-pointer flex-col gap-2 rounded-md bg-card p-2.5 pb-3 text-card-foreground"
          >
            <span className="grid aspect-[4/3] w-full place-items-center rounded-sm border-2 border-dashed border-input text-muted-foreground">
              <Camera className="size-10" strokeWidth={1.5} />
            </span>
            <span className="px-1 text-center text-lg font-bold">
              Что на тарелке?
            </span>
          </button>
          <p className="text-center text-stage-muted">
            Назову блюда, граммы и КБЖУ. Перед разбором можно уточнить, как
            готовил.
          </p>
          <BottomAction>
            <button
              type="button"
              onClick={pick}
              className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-4 font-bold text-accent-foreground active:scale-[0.98]"
            >
              <Camera className="size-5" />
              Снять или выбрать фото
            </button>
          </BottomAction>
        </>
      )}
    </div>
  )
}
