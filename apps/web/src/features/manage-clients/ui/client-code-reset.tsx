import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { CredentialsCard } from '@/entities/session'
import { Button, Confirm } from '@/shared/ui'
import { useResetClientCode } from '../model/use-clients'

/**
 * Клиент потерял код: тренер, который заводил аккаунт, выдаёт новый.
 * Код показывается один раз — передать клиенту.
 */
export function ClientCodeReset({
  clientId,
  login,
}: {
  clientId: string
  login: string
}) {
  const reset = useResetClientCode(clientId)
  const [confirm, setConfirm] = useState(false)

  if (reset.data)
    return (
      <div className="flex flex-col gap-3">
        <span className="text-sm text-muted-foreground">
          Передай клиенту новый код. Старый уже не работает, войти нужно заново.
          Больше этот код нигде не покажется.
        </span>
        <CredentialsCard login={login} code={reset.data.code} />
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => {
            reset.reset()
            setConfirm(false)
          }}
        >
          Готово
        </Button>
      </div>
    )

  if (confirm)
    return (
      <Confirm
        text="Старый код клиента перестанет работать, на всех его устройствах нужно будет войти новым. Тренировки и питание останутся."
        onCancel={() => setConfirm(false)}
      >
        <Button
          variant="ink"
          size="sm"
          disabled={reset.isPending}
          onClick={() => reset.mutate()}
        >
          Выдать новый код
        </Button>
      </Confirm>
    )

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => setConfirm(true)}
      >
        <KeyRound />
        Клиент потерял код
      </Button>
      {reset.isError && (
        <span className="text-sm text-destructive">
          Не получилось выдать код. Попробуй ещё раз.
        </span>
      )}
    </>
  )
}
