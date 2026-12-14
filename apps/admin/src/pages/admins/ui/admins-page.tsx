import { useQuery } from '@tanstack/react-query'
import { adminsQuery, useMe } from '@/entities/admin'
import { CreateAdminForm } from '@/features/create-admin'
import { errorText } from '@/shared/api'
import { formatDateTime } from '@/shared/lib'
import {
  Avatar,
  Badge,
  PageHeader,
  PageState,
  RowItem,
  RowList,
} from '@/shared/ui'

const COLS = 'minmax(0,1fr) minmax(0,1fr) 2.25rem'

export function AdminsPage() {
  const { data, isPending, isError, error, refetch } = useQuery(adminsQuery())
  const { data: me } = useMe()

  return (
    <>
      <PageHeader
        label="Доступ"
        title="Админы"
        description="У каждого админа полный доступ к админке. Пароль задаёт тот, кто создаёт аккаунт."
      />
      <CreateAdminForm />
      {isPending ? (
        <PageState />
      ) : isError ? (
        <PageState
          error
          message={errorText(error)}
          onRetry={() => void refetch()}
        />
      ) : (
        <RowList cols={COLS} headers={['Админ', 'Создан', '']}>
          {data.map((a) => (
            <RowItem key={a.id} cols={COLS}>
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={a.login} seed={a.login} />
                <span className="truncate font-mono font-bold">{a.login}</span>
                {a.id === me?.id && <Badge tone="accent">Это вы</Badge>}
              </div>
              <span className="md:order-last" />
              <span className="col-span-2 text-sm text-muted-foreground md:col-span-1">
                {formatDateTime(a.createdAt)}
              </span>
            </RowItem>
          ))}
        </RowList>
      )}
    </>
  )
}
