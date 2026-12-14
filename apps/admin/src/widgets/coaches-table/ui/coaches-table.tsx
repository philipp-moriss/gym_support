import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { coachName, coachesQuery, type Coach } from '@/entities/coach'
import {
  CoachLimitEdit,
  CoachNameEdit,
  CoachStatusToggle,
} from '@/features/edit-coach'
import { ResetCodeButton } from '@/features/reset-code'
import { errorText } from '@/shared/api'
import { formatDate, plural, usePagination } from '@/shared/lib'
import {
  Avatar,
  Badge,
  Card,
  FilterChips,
  Input,
  Menu,
  PageState,
  Pagination,
  RowItem,
  RowList,
} from '@/shared/ui'

const FILTERS = [
  { key: 'all', label: 'Все', test: () => true },
  { key: 'active', label: 'Активные', test: (c: Coach) => !c.disabled },
  {
    key: 'empty',
    label: 'Без клиентов',
    test: (c: Coach) => !c.disabled && c.clients === 0,
  },
  { key: 'blocked', label: 'Заблокированы', test: (c: Coach) => c.disabled },
] as const
type FilterKey = (typeof FILTERS)[number]['key']

const COLS =
  'minmax(0,1.4fr) minmax(0,0.8fr) minmax(0,1fr) minmax(0,1fr) 8rem 2.25rem'

export function CoachesTable() {
  const { data, isPending, isError, error, refetch } = useQuery(coachesQuery())
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterKey>('all')

  const base = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data ?? []).filter(
      (c) =>
        !q ||
        c.login.toLowerCase().includes(q) ||
        (c.name ?? '').toLowerCase().includes(q),
    )
  }, [data, search])
  const rows = useMemo(
    () =>
      base
        .filter(FILTERS.find((f) => f.key === filter)!.test)
        // Больше клиентов — выше: с ними чаще работаешь.
        .toSorted((a, b) => b.clients - a.clients),
    [base, filter],
  )
  const pager = usePagination(rows)
  // Шкала анализов — от самого загруженного тренера.
  const maxAnalyses = Math.max(1, ...(data ?? []).map((c) => c.analyses30d))

  if (isPending) return <PageState />
  if (isError)
    return (
      <PageState
        error
        message={errorText(error)}
        onRetry={() => void refetch()}
      />
    )

  return (
    <div className="flex flex-col gap-4">
      <Card className="gap-3">
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Поиск по имени или логину"
            placeholder="Имя или логин"
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              pager.reset()
            }}
          />
        </label>
        <FilterChips
          label="Фильтр"
          value={filter}
          onChange={(f) => {
            setFilter(f)
            pager.reset()
          }}
          options={FILTERS.map((f) => ({
            key: f.key,
            label: f.label,
            count: base.filter(f.test).length,
          }))}
        />
      </Card>

      <RowList
        cols={COLS}
        headers={['Тренер', 'Клиенты', 'Анализы, 30 дн', 'Лимит ИИ', '', '']}
        empty={
          data.length
            ? 'Никого не нашли — измени поиск или фильтр.'
            : 'Тренеров пока нет — создай первого выше.'
        }
        footer={<Pagination {...pager} />}
      >
        {pager.rows.map((c) => (
          <CoachRow key={c.id} coach={c} maxAnalyses={maxAnalyses} />
        ))}
      </RowList>
    </div>
  )
}

function CoachRow({
  coach: c,
  maxAnalyses,
}: {
  coach: Coach
  maxAnalyses: number
}) {
  const name = coachName(c)
  return (
    <RowItem cols={COLS} dim={c.disabled}>
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={name} seed={c.login} dim={c.disabled} />
        <div className="min-w-0" title={`С нами с ${formatDate(c.createdAt)}`}>
          <CoachNameEdit coach={c} />
          <span className="block font-mono text-xs text-muted-foreground">
            {c.login}
          </span>
        </div>
      </div>

      <div className="md:order-last">
        <Menu label={`Действия: ${name}`}>
          <ResetCodeButton kind="coach" account={c} menu />
          <span className="my-1 border-t border-border" />
          <CoachStatusToggle coach={c} menu />
        </Menu>
      </div>

      <div className="col-span-2 text-[15px] md:col-span-1">
        {c.clients ? (
          <>
            <b className="font-mono tabular-nums">{c.clients}</b>{' '}
            <span className="text-muted-foreground">
              {plural(c.clients, ['клиент', 'клиента', 'клиентов'])}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">нет клиентов</span>
        )}
      </div>

      <div className="col-span-2 flex items-center gap-3 md:col-span-1">
        <span className="h-2 w-20 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-ink"
            style={{ width: `${(c.analyses30d / maxAnalyses) * 100}%` }}
          />
        </span>
        <span className="font-mono text-sm tabular-nums">
          {c.analyses30d}
          <span className="text-muted-foreground md:hidden"> анализов</span>
        </span>
      </div>

      <div className="col-span-2 text-[15px] md:col-span-1">
        <CoachLimitEdit coach={c} />
      </div>

      <div className="col-span-2 flex flex-wrap gap-1.5 empty:hidden md:col-span-1">
        {c.disabled && <Badge tone="danger">Заблокирован</Badge>}
      </div>
    </RowItem>
  )
}
