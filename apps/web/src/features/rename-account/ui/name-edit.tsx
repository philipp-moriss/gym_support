import { Pencil } from 'lucide-react'
import { useState } from 'react'
import type { Me } from '@/entities/session'
import { haptic } from '@/shared/lib'
import { Button, Input } from '@/shared/ui'
import { useRename } from '../model/use-rename'

/**
 * Имя в карточке аккаунта: показ и правка на месте. Его видит тренер; без
 * имени везде показывается логин.
 */
export function NameEdit({ me }: { me: Me }) {
  const rename = useRename()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')

  function open() {
    haptic()
    rename.reset()
    setValue(me.name ?? '')
    setEditing(true)
  }

  function save() {
    if (rename.isPending) return
    if (value.trim() === (me.name ?? '')) return setEditing(false)
    rename.mutate(value, { onSuccess: () => setEditing(false) })
  }

  if (!editing)
    return (
      <button
        type="button"
        onClick={open}
        className="group inline-flex max-w-full cursor-pointer items-center gap-1.5 self-start text-left"
      >
        {me.name ? (
          <span className="truncate text-lg font-bold">{me.name}</span>
        ) : (
          <span className="text-sm font-bold text-muted-foreground underline decoration-2 underline-offset-4">
            Как тебя звать?
          </span>
        )}
        <Pencil className="size-3.5 shrink-0 text-muted-foreground group-hover:text-card-foreground" />
      </button>
    )

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Input
          autoFocus
          className="min-w-40 flex-1"
          aria-label="Имя или псевдоним"
          placeholder="Имя или псевдоним"
          value={value}
          maxLength={80}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save()
            if (e.key === 'Escape') setEditing(false)
          }}
        />
        <Button
          variant="ink"
          size="sm"
          className="h-11"
          disabled={rename.isPending}
          onClick={save}
        >
          Сохранить
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-11"
          onClick={() => setEditing(false)}
        >
          Отмена
        </Button>
      </div>
      {rename.isError && (
        <span className="text-sm text-destructive">
          {rename.error.message || 'Не удалось сохранить'}
        </span>
      )}
      <span className="text-xs text-muted-foreground">
        Его увидит тренер. Пусто — останется логин.
      </span>
    </div>
  )
}
