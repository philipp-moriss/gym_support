import { useQuery } from '@tanstack/react-query'
import { Search, UserRoundCog } from 'lucide-react'
import { useMemo, useState } from 'react'
import { clientsQuery, type Client } from '@/entities/client'
import { coachName, coachesQuery } from '@/entities/coach'
import { CoachSelect } from '@/features/assign-coach'
import {
  ClientNameEdit,
  ClientProToggle,
  ClientStatusToggle,
} from '@/features/edit-client'
import { ResetCodeButton } from '@/features/reset-code'
import { errorText } from '@/shared/api'
import {
  cn,
  daysSince,
  formatDate,
  plural,
  relativeDay,
  usePagination,
} from '@/shared/lib'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Dialog,
  FilterChips,
  Input,
  Menu,
  PageState,
  Pagination,
  RowItem,
  RowList,
  Select,
  menuItemClass,
} from '@/shared/ui'

/** Фильтр по тренеру: все, без тренера или id тренера. */
const ALL = '*'
const NONE = '-'

/** Тренировок нет дольше — «пропал». */
const QUIET_DAYS = 14

const quiet = (c: Client) =>
  !c.disabled && (!c.lastWorkout || daysSince(c.lastWorkout) >= QUIET_DAYS)

const FILTERS = [
  { key: 'all', label: 'Все', test: () => true },
  { key: 'pro', label: 'Pro', test: (c: Client) => c.pro },
  { key: 'nocoach', label: 'Без тренера', test: (c: Client) => !c.coach },
  { key: 'quiet', label: `Тихие ${QUIET_DAYS}+ дн.`, test: quiet },
  { key: 'blocked', label: 'Заблокированы', test: (c: Client) => c.disabled },
] as const
type FilterKey = (typeof FILTERS)[number]['key']

const SORTS = {
  active: {
    label: 'Сначала активные',
    cmp: (a: Client, b: Client) =>
      (b.lastWorkout ?? '').localeCompare(a.lastWorkout ?? '') ||
      b.workouts7d - a.workouts7d,
  },
  name: {
    label: 'По имени',
    cmp: (a: Client, b: Client) =>
      (a.name ?? a.login).localeCompare(b.name ?? b.login, 'ru'),
  },
  new: {
    label: 'Сначала новые',
    cmp: (a: Client, b: Client) => b.createdAt.localeCompare(a.createdAt),
  },
}
type SortKey = keyof typeof SORTS

const COLS = 'minmax(0,1.5fr) minmax(0,1fr) minmax(0,1.1fr) 8rem 2.25rem'

export function ClientsTable() {
  const { data, isPending, isError, error, refetch } = useQuery(clientsQuery())
  const { data: coaches = [] } = useQuery(coachesQuery())
  const [search, setSearch] = useState('')
  const [coach, setCoach] = useState(ALL)
  const [filter, setFilter] = useState<FilterKey>('all')
  const [sort, setSort] = useState<SortKey>('active')

  // Поиск и тренер — общие; чипы считают внутри них.
  const base = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data ?? []).filter(
      (c) =>
        (coach === ALL ||
          (coach === NONE ? !c.coach : c.coach?.id === coach)) &&
        (!q ||
          c.login.toLowerCase().includes(q) ||
          (c.name ?? '').toLowerCase().includes(q)),
    )
  }, [data, search, coach])
  const rows = useMemo(
    () =>
      base
        .filter(FILTERS.find((f) => f.key === filter)!.test)
        .toSorted(SORTS[sort].cmp),
    [base, filter, sort],
  )
  const pager = usePagination(rows)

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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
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
          <Select
            aria-label="Фильтр по тренеру"
            className="sm:w-56"
            value={coach}
            onChange={(e) => {
              setCoach(e.target.value)
              pager.reset()
            }}
          >
            <option value={ALL}>Все тренеры</option>
            <option value={NONE}>Без тренера</option>
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {coachName(c)}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Сортировка"
            className="sm:w-52"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SortKey)
              pager.reset()
            }}
          >
            {Object.entries(SORTS).map(([key, s]) => (
              <option key={key} value={key}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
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
        headers={['Клиент', 'Тренер', 'Тренировки', '', '']}
        empty={
          data.length
            ? 'Никого не нашли — измени поиск или фильтр.'
            : 'Клиентов пока нет.'
        }
        footer={<Pagination {...pager} />}
      >
        {pager.rows.map((c) => (
          <ClientRow key={c.id} client={c} />
        ))}
      </RowList>
    </div>
  )
}

function ClientRow({ client: c }: { client: Client }) {
  const [coachOpen, setCoachOpen] = useState(false)
  const name = c.name ?? c.login
  const days = c.lastWorkout ? daysSince(c.lastWorkout) : null

  return (
    <RowItem cols={COLS} dim={c.disabled}>
      {/* Клиент */}
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={name} seed={c.login} dim={c.disabled} />
        <div className="min-w-0" title={`С нами с ${formatDate(c.createdAt)}`}>
          <ClientNameEdit client={c} />
        </div>
      </div>

      {/* Меню — на телефоне справа от имени, на широком экране последним */}
      <div className="md:order-last">
        <Menu label={`Действия: ${name}`}>
          <Button
            variant="ghost"
            size="sm"
            className={menuItemClass}
            onClick={() => setCoachOpen(true)}
          >
            <UserRoundCog />
            Сменить тренера
          </Button>
          <ClientProToggle client={c} menu />
          <ResetCodeButton kind="client" account={c} menu />
          <span className="my-1 border-t border-border" />
          <ClientStatusToggle client={c} menu />
        </Menu>
      </div>

      {/* Тренер */}
      <div className="col-span-2 min-w-0 text-[15px] md:col-span-1">
        {c.coach ? (
          <span className="truncate">
            <span className="text-muted-foreground md:hidden">тренер: </span>
            {c.coach.name}
          </span>
        ) : (
          <span className="text-muted-foreground">без тренера</span>
        )}
      </div>

      {/* Активность: последняя тренировка и 7 делений за неделю */}
      <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
        <span
          className="flex gap-0.5"
          aria-label={`${c.workouts7d} ${plural(c.workouts7d, ['тренировка', 'тренировки', 'тренировок'])} за 7 дней`}
          title={`${c.workouts7d} за 7 дней`}
        >
          {Array.from({ length: 7 }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-4 w-1.5 rounded-full',
                i < c.workouts7d ? 'bg-ink' : 'bg-muted',
              )}
            />
          ))}
        </span>
        <span
          className={cn(
            'truncate text-sm',
            (days === null || days >= QUIET_DAYS) && 'text-muted-foreground',
          )}
        >
          {c.lastWorkout ? relativeDay(c.lastWorkout) : 'ещё не тренировался'}
        </span>
      </div>

      {/* Отличия от обычного — только когда есть что показать */}
      <div className="col-span-2 flex flex-wrap gap-1.5 empty:hidden md:col-span-1">
        {c.pro && <Badge tone="accent">Pro</Badge>}
        {c.disabled && <Badge tone="danger">Заблокирован</Badge>}
        {quiet(c) && c.lastWorkout && <Badge tone="warn">Пропал</Badge>}
      </div>

      {coachOpen && (
        <Dialog title={`Тренер: ${name}`} onClose={() => setCoachOpen(false)}>
          <p className="text-[15px]">
            Закреплённый тренер видит дневник клиента и запускает анализ ИИ.
          </p>
          <CoachSelect client={c} />
          <Button
            variant="ink"
            size="sm"
            className="self-start"
            onClick={() => setCoachOpen(false)}
          >
            Готово
          </Button>
        </Dialog>
      )}
    </RowItem>
  )
}
