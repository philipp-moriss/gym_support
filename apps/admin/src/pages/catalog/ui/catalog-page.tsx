import { useQuery } from '@tanstack/react-query'
import { Eye, EyeOff, Pencil, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import {
  MUSCLES,
  catalogQuery,
  muscleLabel,
  type CatalogItem,
} from '@/entities/catalog'
import { CatalogForm, useUpdateCatalog } from '@/features/edit-catalog'
import { errorText } from '@/shared/api'
import { usePagination } from '@/shared/lib'
import {
  Avatar,
  Badge,
  Button,
  Card,
  FilterChips,
  Input,
  Menu,
  PageHeader,
  PageState,
  Pagination,
  RowItem,
  RowList,
  menuItemClass,
} from '@/shared/ui'

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
const muscleOrder = (m: string) => MUSCLES.findIndex((x) => x.id === m)

const COLS = 'minmax(0,1.6fr) minmax(0,0.8fr) minmax(0,1fr) 6rem 2.25rem'

/** «3×8–12 · шаг 2,5 кг», «3×30 сек». */
const scheme = (c: CatalogItem) =>
  `${c.targetSets}×${c.repsMin}${c.repsMax > c.repsMin ? `–${c.repsMax}` : ''}${c.unit === 'sec' ? ' сек' : c.unit === 'min' ? ' мин' : ''}${c.weighted ? ` · шаг ${c.step.toLocaleString('ru-RU')} кг` : ''}`

export function CatalogPage() {
  const { data, isPending, isError, error, refetch } = useQuery(catalogQuery())
  const update = useUpdateCatalog()
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [editing, setEditing] = useState<CatalogItem | 'new' | null>(null)

  // Поиск — общий; чипы мышц считают внутри него.
  const found = (data ?? []).filter((c) =>
    norm([c.name, c.short, ...c.aliases].join(' ')).includes(
      norm(query.trim()),
    ),
  )
  const rows = found
    .filter((c) => !muscle || c.muscle === muscle)
    // Сервер сортирует по ключу мышцы; показываем в порядке групп, как в приложении.
    .sort((a, b) => muscleOrder(a.muscle) - muscleOrder(b.muscle))
  const pager = usePagination(rows)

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
      <Card className="gap-3">
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              pager.reset()
            }}
            placeholder="Название, короткое имя или синоним"
            className="pl-9"
            aria-label="Поиск"
          />
        </label>
        <FilterChips
          label="Мышцы"
          value={muscle}
          onChange={(m) => {
            setMuscle(m)
            pager.reset()
          }}
          options={[
            { key: '', label: 'Все', count: found.length },
            ...MUSCLES.map((m) => ({
              key: m.id as string,
              label: m.label,
              count: found.filter((c) => c.muscle === m.id).length,
            })),
          ]}
        />
      </Card>
      {isPending ? (
        <PageState />
      ) : isError ? (
        <PageState
          error
          message={errorText(error)}
          onRetry={() => void refetch()}
        />
      ) : (
        <RowList
          cols={COLS}
          headers={['Упражнение', 'Мышцы', 'Схема', '', '']}
          empty="Ничего не нашлось"
          footer={<Pagination {...pager} />}
        >
          {pager.rows.map((c) => (
            <RowItem key={c.id} cols={COLS} dim={c.hidden}>
              <button
                type="button"
                onClick={() => setEditing(c)}
                className="flex min-w-0 cursor-pointer items-center gap-3 text-left"
              >
                <Avatar name={c.name} seed={c.muscle} dim={c.hidden} />
                <span className="min-w-0">
                  <span className="block truncate font-bold hover:underline">
                    {c.name}
                  </span>
                  {(c.short || c.aliases.length > 0) && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {[c.short, ...c.aliases].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </span>
              </button>
              <div className="md:order-last">
                <Menu label={`Действия: ${c.name}`}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={menuItemClass}
                    onClick={() => setEditing(c)}
                  >
                    <Pencil />
                    Изменить
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={menuItemClass}
                    disabled={update.isPending}
                    onClick={() =>
                      update.mutate({ id: c.id, patch: { hidden: !c.hidden } })
                    }
                  >
                    {c.hidden ? <Eye /> : <EyeOff />}
                    {c.hidden ? 'Показать в каталоге' : 'Скрыть из каталога'}
                  </Button>
                </Menu>
              </div>
              <span className="col-span-2 text-[15px] md:col-span-1">
                {muscleLabel(c.muscle)}
              </span>
              <span className="col-span-2 font-mono text-sm tabular-nums md:col-span-1">
                {scheme(c)}
              </span>
              <span className="col-span-2 flex empty:hidden md:col-span-1">
                {c.hidden && <Badge tone="warn">Скрыто</Badge>}
              </span>
            </RowItem>
          ))}
        </RowList>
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
