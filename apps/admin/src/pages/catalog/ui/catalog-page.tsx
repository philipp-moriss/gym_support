import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import {
  MUSCLES,
  catalogQuery,
  muscleLabel,
  type CatalogItem,
} from '@/entities/catalog'
import { CatalogForm, useUpdateCatalog } from '@/features/edit-catalog'
import { errorText } from '@/shared/api'
import {
  Badge,
  Button,
  DataTable,
  Input,
  PageHeader,
  PageState,
  Select,
  type Column,
} from '@/shared/ui'

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
const muscleOrder = (m: string) => MUSCLES.findIndex((x) => x.id === m)

export function CatalogPage() {
  const { data, isPending, isError, error, refetch } = useQuery(catalogQuery())
  const update = useUpdateCatalog()
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [editing, setEditing] = useState<CatalogItem | 'new' | null>(null)

  const rows = (data ?? [])
    .filter(
      (c) =>
        (!muscle || c.muscle === muscle) &&
        norm([c.name, c.short, ...c.aliases].join(' ')).includes(
          norm(query.trim()),
        ),
    )
    // Сервер сортирует по ключу мышцы; показываем в порядке групп, как в приложении.
    .sort((a, b) => muscleOrder(a.muscle) - muscleOrder(b.muscle))

  const columns: Column<CatalogItem>[] = [
    {
      key: 'name',
      header: 'Упражнение',
      primary: true,
      cell: (c) => (
        <button
          type="button"
          className="cursor-pointer text-left font-bold hover:underline"
          onClick={() => setEditing(c)}
        >
          {c.name}
        </button>
      ),
    },
    { key: 'muscle', header: 'Мышцы', cell: (c) => muscleLabel(c.muscle) },
    {
      key: 'scheme',
      header: 'Схема',
      cell: (c) =>
        `${c.targetSets}×${c.repsMin}${c.repsMax > c.repsMin ? `–${c.repsMax}` : ''}${c.unit === 'sec' ? ' сек' : c.unit === 'min' ? ' мин' : ''}${c.weighted ? ` · шаг ${c.step} кг` : ''}`,
    },
    {
      key: 'hidden',
      header: 'Статус',
      cell: (c) => (
        <div className="flex items-center gap-2">
          {c.hidden ? (
            <Badge tone="warn">Скрыто</Badge>
          ) : (
            <Badge tone="success">В каталоге</Badge>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={update.isPending}
            onClick={() =>
              update.mutate({ id: c.id, patch: { hidden: !c.hidden } })
            }
          >
            {c.hidden ? 'Показать' : 'Скрыть'}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        label="Программа"
        title="Каталог упражнений"
        description="Из этого списка клиенты и тренеры добавляют упражнения в программу: выбрал — форма заполнилась, остался свой вес. Правка каталога не меняет уже добавленные упражнения. Скрытое пропадает из выбора."
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus />
            Добавить
          </Button>
        }
      />
      <div className="flex flex-wrap gap-3">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск"
          className="max-w-xs"
          aria-label="Поиск"
        />
        <Select
          value={muscle}
          onChange={(e) => setMuscle(e.target.value)}
          className="max-w-xs"
          aria-label="Мышцы"
        >
          <option value="">Все мышцы</option>
          {MUSCLES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </Select>
      </div>
      {isPending ? (
        <PageState />
      ) : isError ? (
        <PageState
          error
          message={errorText(error)}
          onRetry={() => void refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(c) => c.id}
          empty="Ничего не нашлось"
          rowClassName={(c) => (c.hidden ? 'opacity-60' : undefined)}
        />
      )}
      {editing && (
        <CatalogForm
          key={editing === 'new' ? 'new' : editing.id}
          item={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
