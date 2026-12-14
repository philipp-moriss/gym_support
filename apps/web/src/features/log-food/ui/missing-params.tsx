import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import {
  ACTIVITIES,
  AIMS,
  calcGoal,
  type NutritionGoal,
  useWeights,
} from '@/entities/food'
import { cn, haptic, num } from '@/shared/lib'
import { Button } from '@/shared/ui'
import { useSetGoal } from '../model/mutations'
import { parseNum } from '../model/parse'
import { draftFrom, toProfile, type Draft } from '../model/profile-draft'
import { useActivitySuggestion } from '../model/suggest-activity'
import { NumberField } from './number-field'
import { Choice } from './wizard-parts'

type Step = 'sex' | 'body' | 'activity' | 'aim' | 'done'
const STEPS: Step[] = ['sex', 'body', 'activity', 'aim', 'done']

/**
 * Норма задана вручную, а для дефицита нужен расход в день. Онбординг по
 * одному вопросу на экран — только то, чего не знаем: вес берём из
 * последнего взвешивания, активность отмечена по тренировкам, время
 * приёмов уже сохранено. Норма БЖУ не меняется.
 */
export function MissingParams({
  goal,
  onDone,
  onCancel,
}: {
  goal: NutritionGoal
  onDone: () => void
  onCancel?: () => void
}) {
  const { data: weights } = useWeights()
  const lastKg = weights?.at(-1)?.kg
  const knownKg = lastKg !== undefined
  const suggestion = useActivitySuggestion()
  const [d, setD] = useState<Draft>(() => draftFrom(goal.profile, lastKg))
  const set = (patch: Partial<Draft>) => setD((cur) => ({ ...cur, ...patch }))
  const [i, setI] = useState(0)
  const save = useSetGoal()

  const step = STEPS[i]
  const titles: Record<Step, string> = {
    sex: 'Твой пол',
    body: knownKg ? 'Возраст и рост' : 'Возраст, рост и вес',
    activity: 'Активность',
    aim: 'Цель',
    done: 'Твой расход',
  }
  // Активность по тренировкам — сразу отмечена, можно сменить.
  const activity = d.activity ?? suggestion?.activity ?? null
  const profile = toProfile({ ...d, activity })
  const burn = profile ? calcGoal(profile).tdee : null

  const bodyOk =
    parseNum(d.age) >= 14 &&
    parseNum(d.age) <= 100 &&
    parseNum(d.heightCm) >= 120 &&
    parseNum(d.heightCm) <= 230 &&
    parseNum(d.weightKg) >= 30 &&
    parseNum(d.weightKg) <= 300

  const go = (to: number) => {
    haptic()
    setI(to)
    window.scrollTo({ top: 0 })
  }
  const next = () => go(i + 1)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          {i > 0 ? (
            <button
              type="button"
              onClick={() => go(i - 1)}
              className="-ml-1 inline-flex cursor-pointer items-center gap-1 font-bold text-stage-muted transition-colors hover:text-bone-white"
            >
              <ChevronLeft className="size-5" />
              Назад
            </button>
          ) : (
            <span className="mono-label text-stage-muted">Для дефицита</span>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="cursor-pointer font-bold text-stage-muted transition-colors hover:text-bone-white"
            >
              Отмена
            </button>
          )}
        </div>
        <h1 className="display text-5xl text-accent">{titles[step]}</h1>
        <div
          className="flex gap-1.5"
          aria-label={`Шаг ${i + 1} из ${STEPS.length}`}
        >
          {STEPS.map((s, k) => (
            <span
              key={s}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors duration-300',
                k <= i ? 'bg-accent' : 'bg-stage-border',
              )}
            />
          ))}
        </div>
        {i === 0 && (
          <p className="text-stage-muted">
            Норма у тебя своя — {num(goal.kcal)} ккал, её не трогаем. Для
            дефицита и жира посчитаем расход в день: четыре коротких вопроса.
          </p>
        )}
      </header>

      {step === 'sex' && (
        <div key={step} className="rise grid grid-cols-2 gap-2">
          {(
            [
              ['male', 'Мужской'],
              ['female', 'Женский'],
            ] as const
          ).map(([key, label]) => (
            <Choice
              key={key}
              active={d.sex === key}
              onClick={() => {
                set({ sex: key })
                next()
              }}
            >
              <span className="py-4 text-center text-lg font-bold">
                {label}
              </span>
            </Choice>
          ))}
        </div>
      )}

      {step === 'body' && (
        <div key={step} className="rise flex flex-col gap-4">
          <div
            className={cn(
              'grid gap-3 rounded-md bg-card p-[17px]',
              knownKg ? 'grid-cols-2' : 'grid-cols-3',
            )}
          >
            <NumberField
              label="лет"
              value={d.age}
              onChange={(age) => set({ age })}
              autoFocus
            />
            <NumberField
              label="рост, см"
              value={d.heightCm}
              onChange={(heightCm) => set({ heightCm })}
              onEnter={knownKg && bodyOk ? next : undefined}
            />
            {!knownKg && (
              <NumberField
                label="вес, кг"
                value={d.weightKg}
                onChange={(weightKg) => set({ weightKg })}
                decimal
                onEnter={bodyOk ? next : undefined}
              />
            )}
          </div>
          <p className="text-sm text-stage-muted">
            {knownKg
              ? `Вес знаем — ${String(lastKg).replace('.', ',')} кг, из последнего взвешивания.`
              : 'Вес — утренний, на голодный желудок.'}
          </p>
          <Button className="w-full" disabled={!bodyOk} onClick={next}>
            Дальше
          </Button>
        </div>
      )}

      {step === 'activity' && (
        <div key={step} className="rise flex flex-col gap-2">
          {suggestion && (
            <p className="pb-2 text-stage-muted">
              {suggestion.reason} Отметили подходящий вариант — можешь выбрать
              другой.
            </p>
          )}
          {ACTIVITIES.map((a) => (
            <Choice
              key={a.key}
              active={activity === a.key}
              onClick={() => {
                set({ activity: a.key })
                next()
              }}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-bold">{a.label}</span>
                {suggestion?.activity === a.key && (
                  <span className="mono-label shrink-0 rounded-full bg-accent px-2 py-0.5 text-accent-foreground">
                    по тренировкам
                  </span>
                )}
              </span>
              <span className="text-sm opacity-70">{a.hint}</span>
            </Choice>
          ))}
        </div>
      )}

      {step === 'aim' && (
        <div key={step} className="rise flex flex-col gap-2">
          <p className="pb-2 text-stage-muted">
            От цели зависит, что считать успехом: дефицит или профицит.
          </p>
          {AIMS.map((a) => (
            <Choice
              key={a.key}
              active={d.aim === a.key}
              onClick={() => {
                set({ aim: a.key })
                next()
              }}
            >
              <span className="font-bold">{a.label}</span>
            </Choice>
          ))}
        </div>
      )}

      {step === 'done' && (
        <div key={step} className="rise flex flex-col gap-4">
          <section className="flex flex-col gap-2 rounded-md bg-block p-[17px] text-bone-white">
            <span className="mono-label text-bone-white/75">
              тратишь в день
            </span>
            <span className="display text-6xl text-accent tabular-nums">
              {burn !== null ? `≈ ${num(burn)}` : '—'}
              <span className="mono-label ml-2 text-bone-white/75">ккал</span>
            </span>
            <span className="text-sm text-bone-white/75">
              Твоя норма — {num(goal.kcal)} ккал, остаётся как есть. Разница с
              расходом и есть дефицит.
            </span>
          </section>
          {save.isError && (
            <span className="text-sm text-bubblegum-pink">
              Не удалось сохранить. Попробуй ещё раз.
            </span>
          )}
          <Button
            className="w-full"
            disabled={!profile || save.isPending}
            onClick={() =>
              profile &&
              save.mutate(
                {
                  kcal: goal.kcal,
                  protein: goal.protein,
                  fat: goal.fat,
                  carbs: goal.carbs,
                  profile,
                },
                { onSuccess: onDone },
              )
            }
          >
            Считать дефицит
          </Button>
        </div>
      )}
    </div>
  )
}
