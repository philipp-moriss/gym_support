import { useState } from 'react'
import { PROGRAM_TEMPLATES, type ProgramTemplate } from '@/entities/program'
import { cn, haptic } from '@/shared/lib'
import { Button, Field, Input } from '@/shared/ui'
import { useCreateProgram } from '../model/use-programs'

/** Шаблон + название → новая неактивная программа. */
export function NewProgram({
  onDone,
  onCancel,
}: {
  onDone: () => void
  onCancel: () => void
}) {
  const [template, setTemplate] = useState<ProgramTemplate>('empty')
  const [title, setTitle] = useState('')
  const create = useCreateProgram()
  const fallback = PROGRAM_TEMPLATES.find((t) => t.id === template)?.title ?? ''
  const name = title.trim() || fallback

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <span className="mono-label text-muted-foreground">Новая программа</span>
      <div className="flex flex-col gap-2">
        {PROGRAM_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === template}
            onClick={() => {
              haptic()
              setTemplate(t.id)
            }}
            className={cn(
              'flex cursor-pointer flex-col gap-0.5 rounded-md border-2 p-3 text-left transition-[border-color,transform] active:scale-[0.98]',
              t.id === template
                ? 'border-ink ring-4 ring-accent'
                : 'border-input hover:border-ink',
            )}
          >
            <span className="font-bold">{t.title}</span>
            <span className="text-sm text-muted-foreground">{t.text}</span>
          </button>
        ))}
      </div>
      <Field label="Название">
        <Input
          value={title}
          maxLength={60}
          placeholder={fallback}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      {create.isError && (
        <span className="text-sm text-destructive">{create.error.message}</span>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="ink"
          haptic
          disabled={create.isPending || !name}
          onClick={() =>
            create.mutate({ title: name, template }, { onSuccess: onDone })
          }
        >
          {create.isPending ? 'Создаю…' : 'Создать'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </div>
  )
}
