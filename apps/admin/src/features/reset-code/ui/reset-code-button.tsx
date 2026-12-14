import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { errorText } from '@/shared/api'
import {
  Button,
  Dialog,
  ErrorText,
  OneTimeCode,
  menuItemClass,
} from '@/shared/ui'
import { useResetCode, type CodeOwner } from '../model/use-reset-code'

/**
 * «Новый код» тренеру или клиенту, потерявшему свой: подтверждение, потом код
 * в том же окне — один раз.
 */
export function ResetCodeButton({
  kind,
  account,
  menu,
}: {
  kind: CodeOwner
  /** Пунктом меню «⋯» в строке. */
  menu?: boolean
  account: { id: string; login: string; name: string | null }
}) {
  const [open, setOpen] = useState(false)
  const mutation = useResetCode(kind, account.id)
  const close = () => {
    if (mutation.isPending) return
    setOpen(false)
    mutation.reset()
  }

  return (
    <>
      <Button
        variant={menu ? 'ghost' : 'outline'}
        size="sm"
        className={menu ? menuItemClass : 'h-8 px-3'}
        onClick={() => setOpen(true)}
      >
        <KeyRound />
        Новый код
      </Button>
      {open && (
        <Dialog
          title={`Новый код: ${account.name ?? account.login}`}
          onClose={close}
          // Код показан один раз: случайный клик мимо окна его не прячет.
          closeOnBackdrop={!mutation.data}
        >
          {mutation.data ? (
            <>
              <OneTimeCode
                title={`Логин ${account.login}`}
                code={mutation.data.code}
              />
              <Button
                variant="ink"
                size="sm"
                className="self-start"
                onClick={close}
              >
                Код записан, закрыть
              </Button>
            </>
          ) : (
            <>
              <p className="text-[15px]">
                {kind === 'coach'
                  ? 'Старый код перестанет работать, тренер выйдет на всех устройствах.'
                  : 'Старый код перестанет работать, клиент выйдет на всех устройствах. Тренировки и питание останутся. Убедись, что код просит сам владелец аккаунта: по нему входят в аккаунт.'}
              </p>
              <ErrorText>
                {mutation.isError && errorText(mutation.error)}
              </ErrorText>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate()}
                >
                  {mutation.isPending ? 'Создаём…' : 'Выдать новый код'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={mutation.isPending}
                  onClick={close}
                >
                  Отмена
                </Button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
