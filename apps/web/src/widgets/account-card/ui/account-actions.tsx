import {
  ChevronRight,
  KeyRound,
  LogOut,
  ShieldCheck,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMe } from '@/entities/session'
import { ChangeCodeFlow } from '@/features/change-code'
import { DeleteAccountFlow } from '@/features/delete-account'
import { useLogout } from '@/features/logout'
import { routes } from '@/shared/config'
import { cn } from '@/shared/lib'
import { Card } from '@/shared/ui'

const ROW =
  'flex w-full cursor-pointer items-center gap-3 border-b border-border py-3.5 text-left last:border-b-0'

function RowBody({
  icon: Icon,
  title,
  hint,
  danger,
}: {
  icon: LucideIcon
  title: string
  hint?: string
  danger?: boolean
}) {
  return (
    <>
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full',
          danger ? 'bg-bubblegum-pink' : 'bg-muted',
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('font-bold', danger && 'text-destructive')}>
          {title}
        </span>
        {hint && (
          <span className="truncate text-sm text-muted-foreground">{hint}</span>
        )}
      </span>
      {!danger && (
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      )}
    </>
  )
}

/**
 * Действия с аккаунтом — внизу страницы, списком: смена кода, политика,
 * выход и удаление (последним, красным).
 */
export function AccountActions() {
  const { data: me } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  const [changing, setChanging] = useState(false)
  const [deleting, setDeleting] = useState(false)
  if (!me) return null

  return (
    <section className="flex flex-col gap-2">
      <span className="mono-label px-1 text-stage-muted">Аккаунт</span>
      <Card className="gap-0 py-1">
        <button type="button" className={ROW} onClick={() => setChanging(true)}>
          <RowBody
            icon={KeyRound}
            title="Сменить код"
            hint={
              me.codeDigits === 6
                ? 'Вход одним кодом из 8 цифр'
                : 'Старые входы закроются'
            }
          />
        </button>
        <Link to={routes.privacy} className={ROW}>
          <RowBody
            icon={ShieldCheck}
            title="Конфиденциальность"
            hint="Что храним и кому передаём"
          />
        </Link>
        <button
          type="button"
          className={ROW}
          disabled={logout.isPending}
          onClick={() =>
            logout.mutate(undefined, {
              onSettled: () => navigate(routes.login, { replace: true }),
            })
          }
        >
          <RowBody icon={LogOut} title="Выйти" hint={`Аккаунт ${me.login}`} />
        </button>
        <button type="button" className={ROW} onClick={() => setDeleting(true)}>
          <RowBody icon={Trash2} title="Удалить аккаунт" danger />
        </button>
      </Card>
      {changing && <ChangeCodeFlow onClose={() => setChanging(false)} />}
      {deleting && (
        <DeleteAccountFlow
          onClose={() => setDeleting(false)}
          onDeleted={() => navigate(routes.login, { replace: true })}
        />
      )}
    </section>
  )
}
