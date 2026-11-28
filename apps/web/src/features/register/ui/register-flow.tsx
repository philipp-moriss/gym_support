import { Dumbbell, Shuffle, Sparkles, Zap } from 'lucide-react'
import { useState } from 'react'
import { PROGRAM_TEMPLATES, type ProgramTemplate } from '@/entities/program'
import { CredentialsCard } from '@/entities/session'
import { cn } from '@/shared/lib'
import { Button } from '@/shared/ui'
import { useRegister } from '../model/use-register'

const ICONS: Record<ProgramTemplate, typeof Dumbbell> = {
  back: Dumbbell,
  'upper-lower': Shuffle,
  'full-body': Zap,
  empty: Sparkles,
}
const templates = PROGRAM_TEMPLATES.map((t) => ({ ...t, icon: ICONS[t.id] }))

/** Выбор шаблона → аккаунт → экран с логином и кодом (показываем один раз). */
export function RegisterFlow({
  onDone,
  onBack,
}: {
  onDone: () => void
  onBack: () => void
}) {
  const [template, setTemplate] = useState<ProgramTemplate>('back')
  const register = useRegister()
  const [saved, setSaved] = useState(false)

  if (register.data) {
    const { user, code } = register.data
    return (
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col gap-3">
          <span className="mono-label text-stage-muted">Аккаунт создан</span>
          <h1 className="display text-5xl text-accent">Запиши это</h1>
          <p className="text-[15px] text-stage-muted">
            Входить будешь только по этому коду из 8 цифр. Больше мы его нигде
            не покажем и не восстановим — сохрани в заметках или сделай
            скриншот.
          </p>
        </div>
        <CredentialsCard login={user.login} code={code} />
        <label className="flex cursor-pointer items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            className="size-5 accent-[var(--hi-vis-yellow)]"
            checked={saved}
            onChange={(e) => setSaved(e.target.checked)}
          />
          Я сохранил код
        </label>
        <Button disabled={!saved} onClick={onDone} className="self-start">
          Начать тренироваться
        </Button>
      </div>
    )
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col gap-3">
        <span className="mono-label text-stage-muted">Новый аккаунт</span>
        <h1 className="display text-5xl text-accent">С чего начнём?</h1>
        <p className="text-[15px] text-stage-muted">
          Придумаем логин и код из 8 цифр — без почты и паролей. Дальше входишь
          одним кодом.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        {templates.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTemplate(t.id)}
            aria-pressed={template === t.id}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-md border-[3px] p-4 text-left transition-colors',
              template === t.id
                ? 'border-accent bg-card text-card-foreground'
                : 'border-transparent bg-block',
            )}
          >
            <t.icon className="mt-0.5 size-6 shrink-0" />
            <span className="flex flex-col gap-1">
              <span className="text-lg font-bold">{t.title}</span>
              <span
                className={cn(
                  'text-sm',
                  template === t.id
                    ? 'text-muted-foreground'
                    : 'text-stage-muted',
                )}
              >
                {t.text}
              </span>
            </span>
          </button>
        ))}
      </div>
      {register.isError && (
        <p className="font-semibold">
          Не получилось создать аккаунт. Попробуй ещё раз.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => register.mutate(template)}
          disabled={register.isPending}
        >
          {register.isPending ? 'Создаю…' : 'Создать аккаунт'}
        </Button>
        <Button variant="ghost" onClick={onBack}>
          Назад
        </Button>
      </div>
    </div>
  )
}
