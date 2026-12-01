import { useQuery } from '@tanstack/react-query'
import { Check, PenLine, Search } from 'lucide-react'
import { useState } from 'react'
import {
  ExerciseIcon,
  ExerciseTechnique,
  catalogQuery,
  catalogToInput,
  hasTechnique,
  TechniqueIcon,
  muscles,
  searchCatalog,
  type CatalogExercise,
  type Exercise,
  type ExerciseInput,
  setsReps,
  type Muscle,
} from '@/entities/program'
import { cn } from '@/shared/lib'
import { Button, Chip, Input, Spinner } from '@/shared/ui'

/**
 * «Добавить упражнение»: выбрать из каталога — форма откроется заполненной,
 * останется вписать свой вес. Нет нужного — «Своё упражнение».
 */
export function CatalogPicker({
  existing,
  onPick,
  onCustom,
  onCancel,
}: {
  /** Упражнения программы: уже добавленные отмечены галочкой. */
  existing: Exercise[]
  onPick: (draft: ExerciseInput) => void
  onCustom: () => void
  onCancel: () => void
}) {
  const { data, isPending, isError, refetch } = useQuery(catalogQuery())
  const order = Object.keys(muscles) as Muscle[]
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const [technique, setTechnique] = useState<CatalogExercise | null>(null)
  const taken = new Set(existing.map((e) => e.name.trim().toLowerCase()))
  // Сервер сортирует по ключу мышцы; показываем в порядке групп, как чипы.
  const found = searchCatalog(data ?? [], query, muscle).sort(
    (a, b) => order.indexOf(a.muscle) - order.indexOf(b.muscle),
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Жим, присед, растяжка…"
          className="pl-9"
          aria-label="Поиск упражнения"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip
          active={muscle === null}
          onClick={() => setMuscle(null)}
          className="h-9 px-3"
        >
          Все
        </Chip>
        {(Object.keys(muscles) as Muscle[]).map((m) => (
          <Chip
            key={m}
            active={muscle === m}
            onClick={() => setMuscle(muscle === m ? null : m)}
            className="h-9 px-3"
          >
            <span
              className="mr-1.5 inline-block size-2.5 rounded-full"
              style={{ background: muscles[m].color }}
            />
            {muscles[m].label}
          </Chip>
        ))}
      </div>

      {isPending ? (
        <div className="grid place-items-center py-6">
          <Spinner className="size-6" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive">
            Не удалось загрузить каталог.
          </p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Повторить
          </Button>
        </div>
      ) : found.length === 0 ? (
        <p className="rounded-md bg-muted p-4 text-[15px]">
          Такого в каталоге нет — добавь как своё упражнение.
        </p>
      ) : (
        <ul className="flex max-h-[55dvh] flex-col overflow-y-auto">
          {found.map((c) => {
            const added = taken.has(c.name.trim().toLowerCase())
            return (
              <li
                key={c.id}
                className="flex items-center gap-1 border-t border-border first:border-t-0"
              >
                <button
                  type="button"
                  onClick={() => onPick(catalogToInput(c))}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 text-left"
                >
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-full text-ink"
                    style={{ background: muscles[c.muscle].color }}
                  >
                    <ExerciseIcon ex={c} className="size-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{c.name}</span>
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      {muscles[c.muscle].label} ·{' '}
                      {setsReps(c, c.targetSets, c.repsMin, c.repsMax)}
                      {c.weighted ? ' · с весом' : ''}
                    </span>
                  </span>
                  {added && (
                    <Check
                      className={cn('size-5 shrink-0 text-muted-foreground')}
                      aria-label="Уже в программе"
                    />
                  )}
                </button>
                {hasTechnique(c) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Как делать: ${c.name}`}
                    className="size-9 shrink-0"
                    onClick={() => setTechnique(c)}
                  >
                    <TechniqueIcon technique={c} />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onCustom}>
          <PenLine />
          Своё упражнение
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Отмена
        </Button>
      </div>

      {technique && (
        <ExerciseTechnique
          technique={technique}
          onClose={() => setTechnique(null)}
        />
      )}
    </div>
  )
}
