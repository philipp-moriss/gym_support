import { Pencil, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useMe } from '@/entities/session'
import { NameForm } from '@/features/rename-account'
import { haptic } from '@/shared/lib'
import { Card } from '@/shared/ui'

/**
 * Кто вошёл: аватар с первой буквой имени, имя крупно, логин мелко.
 * Карандаш — правка имени на месте. Действия с аккаунтом — в AccountActions
 * внизу страницы.
 */
export function AccountCard() {
  const { data: me } = useMe()
  const [editing, setEditing] = useState(false)
  if (!me) return null
  const open = () => {
    haptic()
    setEditing(true)
  }
  const initial = me.name?.trim()[0]?.toUpperCase()

  return (
    <Card className="gap-4">
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className="display grid size-16 shrink-0 place-items-center rounded-full bg-lilac text-3xl text-ink"
        >
          {initial ?? <UserRound className="size-7" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {me.name ? (
            <span className="truncate text-2xl leading-tight font-bold">
              {me.name}
            </span>
          ) : (
            <button
              type="button"
              onClick={open}
              className="cursor-pointer self-start text-left text-lg leading-tight font-bold underline decoration-accent decoration-[3px] underline-offset-4"
            >
              Как тебя звать?
            </button>
          )}
          <span
            className="truncate font-mono text-sm text-muted-foreground"
            data-testid="account-login"
          >
            {me.login}
          </span>
        </div>
        {!editing && (
          <button
            type="button"
            aria-label="Изменить имя"
            onClick={open}
            className="-mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-card-foreground"
          >
            <Pencil className="size-[18px]" />
          </button>
        )}
      </div>
      {editing && <NameForm me={me} onDone={() => setEditing(false)} />}
      {me.codeDigits === 6 && (
        <p className="rounded-md bg-muted p-3 text-sm">
          Входишь по логину и коду. Смени код ниже — и будешь входить одним
          кодом из 8 цифр.
        </p>
      )}
    </Card>
  )
}
