import { KeyRound, LogOut, Trash2, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMe } from '@/entities/session'
import { ChangeCodeFlow } from '@/features/change-code'
import { DeleteAccountFlow } from '@/features/delete-account'
import { NameEdit } from '@/features/rename-account'
import { useLogout } from '@/features/logout'
import { routes } from '@/shared/config'
import { cn } from '@/shared/lib'
import { Button, Card } from '@/shared/ui'

/**
 * Кто вошёл, своё имя, смена кода и выход. Устройство помнит аккаунт: вход обратно —
 * сразу экран кода.
 */
export function AccountCard() {
  const { data: me } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  const [changing, setChanging] = useState(false)
  const [deleting, setDeleting] = useState(false)
  if (!me) return null
  return (
    <Card className="flex-row flex-wrap items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lilac">
        <UserRound className="size-6" />
      </span>
      <div className="flex min-w-40 flex-1 flex-col">
        <span className="mono-label text-muted-foreground">Аккаунт</span>
        {/* С именем — оно крупно, логин мелко; без имени — наоборот. */}
        {me.name && <NameEdit me={me} />}
        <span
          className={cn(
            'truncate font-mono',
            me.name ? 'text-sm text-muted-foreground' : 'text-lg font-bold',
          )}
          data-testid="account-login"
        >
          {me.login}
        </span>
        {!me.name && <NameEdit me={me} />}
        {me.codeDigits === 6 && (
          <span className="text-sm text-muted-foreground">
            Входишь по логину и коду. Смени код — и будешь входить одним кодом
            из 8 цифр.
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setChanging(true)}>
          <KeyRound />
          Сменить код
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={logout.isPending}
          onClick={() =>
            logout.mutate(undefined, {
              onSettled: () => navigate(routes.login, { replace: true }),
            })
          }
        >
          <LogOut />
          Выйти
        </Button>
      </div>
      <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
        <Link
          to={routes.privacy}
          className="font-bold text-muted-foreground underline decoration-2 underline-offset-4 hover:text-card-foreground"
        >
          Политика конфиденциальности
        </Link>
        <button
          type="button"
          onClick={() => setDeleting(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-destructive"
        >
          <Trash2 className="size-4" />
          Удалить аккаунт
        </button>
      </div>
      {changing && <ChangeCodeFlow onClose={() => setChanging(false)} />}
      {deleting && (
        <DeleteAccountFlow
          onClose={() => setDeleting(false)}
          onDeleted={() => navigate(routes.login, { replace: true })}
        />
      )}
    </Card>
  )
}
