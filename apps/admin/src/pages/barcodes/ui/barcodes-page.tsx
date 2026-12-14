import { useQuery } from '@tanstack/react-query'
import { Pencil, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  SOURCE_LABEL,
  barcodesQuery,
  type BarcodeItem,
  type BarcodeSource,
} from '@/entities/barcode'
import { BarcodeForm, RemoveBarcodeButton } from '@/features/edit-barcode'
import { errorText } from '@/shared/api'
import { PAGE_SIZE, formatDate } from '@/shared/lib'
import {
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

const COLS = 'minmax(0,1.6fr) minmax(0,1.2fr) minmax(0,0.9fr) 7rem 2.25rem'

const n1 = (n: number) =>
  n.toLocaleString('ru-RU', { maximumFractionDigits: 1 })

/** «44 ккал · 0 / 0 / 10,9» на 100 г. */
const macros = (b: BarcodeItem) =>
  `${n1(b.kcal)} ккал · ${n1(b.protein)} / ${n1(b.fat)} / ${n1(b.carbs)}`

/**
 * Общая база штрихкодов: что нашли в Open Food Facts и что внесли
 * пользователи (вручную или по фото этикетки). Автора не показываем —
 * только источник. Ошибку можно исправить или удалить запись.
 */
export function BarcodesPage() {
  const [typed, setTyped] = useState('')
  const [q, setQ] = useState('')
  const [source, setSource] = useState<BarcodeSource | ''>('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<BarcodeItem | null>(null)

  // Поиск — на сервере: ждём паузу в наборе, чтобы не дёргать на каждую букву.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(typed)
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [typed])

  const { data, isPending, isError, error, refetch } = useQuery(
    barcodesQuery({
      q,
      source,
      offset: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    }),
  )
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <>
      <PageHeader
        label="Питание"
        title="Штрихкоды"
        description="Общая база: найденное в Open Food Facts сохраняется здесь, чего там нет — вносят пользователи с этикетки. Правка и удаление видны сразу всем, кто сканирует код. Кто внёс продукт, не показываем."
      />
      <Card className="gap-3">
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Цифры штрихкода или название"
            className="pl-9"
            aria-label="Поиск"
          />
        </label>
        <FilterChips
          label="Источник"
          value={source}
          onChange={(s) => {
            setSource(s as BarcodeSource | '')
            setPage(1)
          }}
          options={[
            { key: '', label: 'Все', count: data?.counts.all },
            { key: 'off', label: 'Open Food Facts', count: data?.counts.off },
            {
              key: 'user',
              label: 'От пользователей',
              count: data?.counts.user,
            },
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
          headers={['Продукт', 'На 100 г · Б/Ж/У', 'Порция', 'Обновлён', '']}
          empty={q ? 'Ничего не нашлось' : 'База пока пустая'}
          footer={
            <Pagination
              page={Math.min(page, pages)}
              pages={pages}
              size={PAGE_SIZE}
              total={total}
              setPage={setPage}
            />
          }
        >
          {data.items.map((b) => (
            <RowItem key={b.code} cols={COLS}>
              <button
                type="button"
                onClick={() => setEditing(b)}
                className="flex min-w-0 cursor-pointer flex-col items-start text-left"
              >
                <span className="block max-w-full truncate font-bold hover:underline">
                  {b.name}
                </span>
                <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums">
                  {b.code}
                  <Badge tone={b.source === 'user' ? 'warn' : undefined}>
                    {SOURCE_LABEL[b.source]}
                  </Badge>
                </span>
              </button>
              <div className="md:order-last">
                <Menu label={`Действия: ${b.name}`}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={menuItemClass}
                    onClick={() => setEditing(b)}
                  >
                    <Pencil />
                    Исправить
                  </Button>
                  <RemoveBarcodeButton item={b} />
                </Menu>
              </div>
              <span className="col-span-2 font-mono text-sm tabular-nums md:col-span-1">
                {macros(b)}
              </span>
              <span className="col-span-2 font-mono text-sm tabular-nums md:col-span-1">
                {b.portion ? `${b.portion} г` : '—'}
              </span>
              <span className="col-span-2 text-sm text-muted-foreground md:col-span-1">
                {formatDate(b.updatedAt)}
              </span>
            </RowItem>
          ))}
        </RowList>
      )}
      {editing && (
        <BarcodeForm
          key={editing.code}
          item={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
