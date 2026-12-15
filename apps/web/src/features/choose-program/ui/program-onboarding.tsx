import { ChevronLeft, Sparkles } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { PROGRAM_TEMPLATES, type ProgramTemplate } from '@/entities/program'
import { routes } from '@/shared/config'
import { cn, haptic } from '@/shared/lib'
import { Button } from '@/shared/ui'
import {
  DAYS,
  FOCUSES,
  LEVELS,
  recommend,
  type Answers,
} from '../model/recommend'
import { useApplyTemplate } from '../model/use-apply-template'

type Step = 'focus' | 'days' | 'level' | 'result'
const TITLES: Record<Step, string> = {
  focus: 'Что для тебя главное?',
  days: 'Сколько раз в неделю в зал?',
  level: 'Какой опыт?',
  result: 'Твоя программа',
}

/**
 * Программа пустая: три вопроса в один тап каждый → подходящий шаблон →
 * «Взять программу». Спина и гиря сразу ведут к своему шаблону. Можно выбрать
 * другой шаблон или собрать программу самому.
 */
export function ProgramOnboarding({
  onImportText,
}: {
  /** «Есть программа текстом» — разбор через ИИ (собирает виджет). */
  onImportText?: () => void
}) {
  const [a, setA] = useState<Answers>({ focus: null, days: null, level: null })
  const [history, setHistory] = useState<Step[]>(['focus'])
  const [picked, setPicked] = useState<ProgramTemplate | null>(null)
  const apply = useApplyTemplate()
  const step = history[history.length - 1]
  const rec = recommend(a)
  // Спина и гиря — сразу к шаблону, без вопросов о днях и опыте.
  const direct = (f: Answers['focus']) => f === 'back' || f === 'kettlebell'
  const steps: Step[] = direct(a.focus)
    ? ['focus', 'result']
    : ['focus', 'days', 'level', 'result']

  const goTo = (next: Step) => {
    haptic()
    setHistory((h) => [...h, next])
  }
  const back = () => {
    haptic()
    setPicked(null)
    setHistory((h) => h.slice(0, -1))
  }

  const chosen = picked ?? rec?.template ?? null
  const template = PROGRAM_TEMPLATES.find((t) => t.id === chosen)

  return (
    <div className="rise flex flex-col gap-4 rounded-md bg-card p-[17px] text-card-foreground">
      <div className="flex items-center justify-between gap-3">
        {history.length > 1 ? (
          <button
            type="button"
            onClick={back}
            className="-ml-1 inline-flex cursor-pointer items-center gap-1 text-sm font-bold text-muted-foreground hover:text-card-foreground"
          >
            <ChevronLeft className="size-4" />
            Назад
          </button>
        ) : (
          <span className="mono-label text-muted-foreground">
            Соберём программу
          </span>
        )}
        <div className="flex w-24 gap-1" aria-hidden>
          {steps.map((s) => (
            <span
              key={s}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors duration-300',
                steps.indexOf(s) <= steps.indexOf(step) ? 'bg-ink' : 'bg-muted',
              )}
            />
          ))}
        </div>
      </div>

      <h2 className="display text-3xl">{TITLES[step]}</h2>

      {step === 'focus' && (
        <Options>
          {FOCUSES.map((o) => (
            <Choice
              key={o.key}
              label={o.label}
              hint={o.hint}
              active={a.focus === o.key}
              onClick={() => {
                setA({ ...a, focus: o.key })
                goTo(direct(o.key) ? 'result' : 'days')
              }}
            />
          ))}
        </Options>
      )}

      {step === 'days' && (
        <Options>
          {DAYS.map((o) => (
            <Choice
              key={o.key}
              label={o.label}
              hint={o.hint}
              active={a.days === o.key}
              onClick={() => {
                setA({ ...a, days: o.key })
                goTo('level')
              }}
            />
          ))}
        </Options>
      )}

      {step === 'level' && (
        <Options>
          {LEVELS.map((o) => (
            <Choice
              key={o.key}
              label={o.label}
              hint={o.hint}
              active={a.level === o.key}
              onClick={() => {
                setA({ ...a, level: o.key })
                goTo('result')
              }}
            />
          ))}
        </Options>
      )}

      {step === 'result' && template && rec && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-md border-[3px] border-accent p-4">
            <span className="text-xl font-bold">{template.title}</span>
            <span className="text-sm text-muted-foreground">
              {template.text}
            </span>
            {chosen === rec.template && (
              <span className="text-sm">
                <b>Почему она:</b> {rec.why}
              </span>
            )}
          </div>
          {apply.isError && (
            <span className="text-sm text-destructive">
              Не получилось. Попробуй ещё раз.
            </span>
          )}
          <Button
            variant="ink"
            disabled={apply.isPending}
            onClick={() => {
              haptic()
              if (template.id !== 'empty') apply.mutate(template.id)
            }}
          >
            {apply.isPending ? 'Собираю…' : 'Взять программу'}
          </Button>

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <span className="mono-label text-muted-foreground">
              Или другой вариант
            </span>
            <div className="flex flex-wrap gap-2">
              {PROGRAM_TEMPLATES.filter(
                (t) => t.id !== 'empty' && t.id !== chosen,
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    haptic()
                    setPicked(t.id)
                  }}
                  className="h-10 cursor-pointer rounded-full border-2 border-input px-4 text-sm font-bold transition-colors hover:border-ink"
                >
                  {t.title}
                </button>
              ))}
              <Link
                to={routes.planExercises}
                className="inline-flex h-10 items-center px-2 text-sm font-bold underline decoration-2 underline-offset-4"
              >
                Соберу сам
              </Link>
            </div>
          </div>
        </div>
      )}

      {step === 'focus' && onImportText && (
        <button
          type="button"
          onClick={() => {
            haptic()
            onImportText()
          }}
          className="flex cursor-pointer items-center gap-3 rounded-md bg-muted p-3 text-left transition-transform active:scale-[0.98]"
        >
          <Sparkles className="size-5 shrink-0" />
          <span className="flex flex-col">
            <span className="font-bold">Есть программа от тренера?</span>
            <span className="text-sm text-muted-foreground">
              Вставь её текстом — разберём и соберём за тебя
            </span>
          </span>
        </button>
      )}

      {step === 'focus' && (
        <Link
          to={routes.planExercises}
          className="self-start text-sm font-bold text-muted-foreground underline decoration-2 underline-offset-4 hover:text-card-foreground"
        >
          Уже знаю, что делать, — соберу сам
        </Link>
      )}
    </div>
  )
}

function Options({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2">{children}</div>
}

function Choice({
  label,
  hint,
  active,
  onClick,
}: {
  label: string
  hint: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex cursor-pointer flex-col gap-0.5 rounded-md border-2 p-4 text-left transition-[border-color,transform] active:scale-[0.98]',
        active
          ? 'border-ink ring-4 ring-accent'
          : 'border-input hover:border-ink',
      )}
    >
      <span className="font-bold">{label}</span>
      <span className="text-sm text-muted-foreground">{hint}</span>
    </button>
  )
}
