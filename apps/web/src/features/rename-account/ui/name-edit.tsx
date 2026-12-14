import { useState } from 'react'
import type { Me } from '@/entities/session'
import { Button, Input } from '@/shared/ui'
import { useRename } from '../model/use-rename'

/**
 * Правка своего имени на месте: поле, «Сохранить», «Отмена». Имя видит
 * тренер; пустое — убрать, везде останется логин.
 */
export function NameForm({ me, onDone }: { me: Me; onDone: () => void }) {
  const rename = useRename()
  const [value, setValue] = useState(me.name ?? '')

  function save() {
    if (rename.isPending) return
    if (value.trim() === (me.name ?? '')) return onDone()
    rename.mutate(value, { onSuccess: onDone })
  }

  return (
    <div className="rise flex w-full flex-col gap-2">
      <Input
        autoFocus
        aria-label="Имя или псевдоним"
        placeholder="Имя или псевдоним"
        value={value}
        maxLength={80}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
          if (e.key === 'Escape') onDone()
        }}
      />
      {rename.isError && (
        <span className="text-sm text-destructive">
          {rename.error.message || 'Не удалось сохранить'}
        </span>
      )}
      <span className="text-xs text-muted-foreground">
        Его увидит тренер. Пусто — останется логин.
      </span>
      <div className="flex gap-2">
        <Button
          variant="ink"
          size="sm"
          className="flex-1"
          disabled={rename.isPending}
          onClick={save}
        >
          Сохранить
        </Button>
        <Button variant="ghost" size="sm" onClick={onDone}>
          Отмена
        </Button>
      </div>
    </div>
  )
}
