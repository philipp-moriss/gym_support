import { Sparkles, X } from 'lucide-react'
import type { Client } from '@/entities/client'
import { errorText } from '@/shared/api'
import { attempt } from '@/shared/lib'
import { Badge, ConfirmButton } from '@/shared/ui'
import { useUpdateClient } from '../model/use-update-client'

/**
 * Pro: анализы по фото (еда и разбор продукта, Gemini). Пока включается
 * вручную; без Pro у клиента этих кнопок нет.
 */
export function ClientProToggle({ client }: { client: Client }) {
  const mutation = useUpdateClient(client.id)
  const name = client.name ?? client.login
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {client.pro ? <Badge tone="accent">Pro</Badge> : <Badge>Обычный</Badge>}
      <ConfirmButton
        variant="ghost"
        size="sm"
        className="h-8 px-2.5"
        title={client.pro ? 'Выключить Pro?' : 'Включить Pro?'}
        text={
          client.pro
            ? `У ${name} пропадут еда по фото и разбор продукта. Записи останутся.`
            : `${name} сможет записывать еду по фото и разбирать продукты по фото (Gemini, лимит фото в сутки — общий).`
        }
        confirmLabel={client.pro ? 'Выключить' : 'Включить'}
        danger={client.pro}
        pending={mutation.isPending}
        error={mutation.isError ? errorText(mutation.error) : null}
        onOpen={mutation.reset}
        onConfirm={() =>
          attempt(() => mutation.mutateAsync({ pro: !client.pro }))
        }
      >
        {client.pro ? <X /> : <Sparkles />}
        {client.pro ? 'Выключить' : 'Включить'}
      </ConfirmButton>
    </span>
  )
}
