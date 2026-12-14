import { Camera, Check, TriangleAlert } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { cn, compressPhoto, haptic } from '@/shared/lib'
import { HapticOverlay, Spinner } from '@/shared/ui'
import { useNutritionLabel, type NutritionLabel } from '../model/label'

const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

/**
 * Состав продукта с кнопкой «Скан таблицы» — для своего продукта и для
 * штрихкода, которого нет в базе: отдельное фото таблицы (кадр сканера штрихкода для этого не годится —
 * он срабатывает сразу, часто криво), ИИ читает её на любом языке и
 * заполняет поля. Не разглядел (сфоткали
 * штрихкод, размыто) — говорим, что снять, и даём повторить; поля для
 * ручного ввода остаются как были.
 */
export function LabelPhoto({
  name,
  onRead,
  children,
}: {
  /** Название из формы — подсказка для ИИ */
  name: string
  onRead: (label: NutritionLabel) => void
  /** Поля состава — под заголовком с кнопкой */
  children: ReactNode
}) {
  const label = useNutritionLabel()
  const fileRef = useRef<HTMLInputElement>(null)
  const [badFile, setBadFile] = useState(false)
  const result = label.data
  const read = result?.per100 ? result : null

  const shoot = () => {
    haptic()
    fileRef.current?.click()
  }

  async function onFile(file: File) {
    setBadFile(false)
    let input
    try {
      input = await compressPhoto(file)
    } catch {
      setBadFile(true)
      return
    }
    label.mutate(
      { ...input, ...(name.trim() && { name: name.trim() }) },
      { onSuccess: (r) => r.per100 && onRead(r) },
    )
  }

  const input = (
    <input
      ref={fileRef}
      type="file"
      accept="image/*"
      capture="environment"
      className="hidden"
      aria-hidden
      tabIndex={-1}
      onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void onFile(file)
      }}
    />
  )

  // Не разглядел таблицу или ошибка — что снять и как повторить.
  const problem = badFile
    ? 'Не получилось открыть фото.'
    : label.isError
      ? label.error.message || 'Не получилось прочитать. Попробуй ещё раз.'
      : result && !result.per100
        ? `Не разглядел таблицу${result.note ? `: ${lowerFirst(result.note.replace(/\.$/, ''))}` : ''}.`
        : null
  const outOfPhotos = label.isError && /закончились/i.test(label.error.message)

  return (
    <div className="flex flex-col gap-2">
      {input}
      {/* Заголовок состава и рядом — скан таблицы отдельным фото. */}
      <div className="flex min-h-9 items-center justify-between gap-2">
        <span className="mono-label text-muted-foreground">
          Состав на 100 г
        </span>
        {label.isPending ? (
          <span className="inline-flex h-9 items-center gap-2 px-1 text-sm font-bold">
            <Spinner className="size-4" />
            Читаю…
          </span>
        ) : (
          !outOfPhotos && (
            <button
              type="button"
              onClick={shoot}
              aria-label="Сфоткать таблицу КБЖУ"
              className={cn(
                'relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 text-sm font-bold transition-colors',
                read
                  ? 'border-input hover:border-ink'
                  : 'border-ink bg-accent text-ink',
              )}
            >
              <Camera className="size-4" />
              {read || problem ? 'Ещё раз' : 'Скан таблицы'}
              <HapticOverlay />
            </button>
          )
        )}
      </div>

      {read && (
        <div className="rise flex flex-col gap-1.5 rounded-md bg-matcha-cream p-3 text-ink">
          <span className="flex items-center gap-1.5 text-sm font-bold">
            <Check className="size-4" strokeWidth={3} />
            Заполнил с этикетки — проверь цифры
          </span>
          {read.read.length > 0 && (
            <ul className="flex flex-col gap-0.5 font-mono text-[13px]">
              {read.read.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
          {read.basis && read.basis !== 100 && (
            <span className="text-sm">
              На этикетке — на {read.basis} г, пересчитал на 100 г.
            </span>
          )}
          {read.note && <span className="text-sm">{read.note}</span>}
        </div>
      )}

      {problem && (
        <div className="rise flex flex-col gap-1.5 rounded-md bg-destructive/10 px-3 py-2.5">
          <span className="flex items-start gap-2 font-bold">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
            {problem}
          </span>
          {/* Сняли не ту сторону — подсказываем, какую. */}
          {result && !result.per100 && (
            <span className="text-sm">
              Поверни упаковку стороной с таблицей — «Пищевая ценность»,
              «Nutrition facts», «Giá trị dinh dưỡng» — и сними её целиком,
              ровно и без бликов.
            </span>
          )}
        </div>
      )}

      {children}
    </div>
  )
}
