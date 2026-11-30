import { ChevronLeft } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  ACTIVITIES,
  AIMS,
  calcGoal,
  type NutritionGoal,
  type NutritionProfile,
  type MealTimes,
  type Sex,
  useMealTimes,
  useWeights,
} from '@/entities/food'
import { cn, haptic } from '@/shared/lib'
import { Button, Card } from '@/shared/ui'
import { useMacroInputs } from '../model/macro-inputs'
import { useSetGoal, useSetMealTimes } from '../model/mutations'
import { parseNum } from '../model/parse'
import { useActivitySuggestion } from '../model/suggest-activity'
import { MacroFields } from './macro-fields'
import { mealTimesOk } from '../model/meal-times'
import { MealTimesFields } from './meal-times-fields'
import { NumberField } from './number-field'

type Draft = {
  sex: Sex | null
  age: string
  heightCm: string
  weightKg: string
  activity: NutritionProfile['activity'] | null
  aim: NutritionProfile['aim'] | null
}

const STEPS = [
  'Пол и возраст',
  'Рост и вес',
  'Активность',
  'Цель',
  'Приёмы пищи',
  'Твоя норма',
]
const MEALS_STEP = 4
const LAST = STEPS.length - 1

/** Вес — последнее взвешивание, если есть: оно свежее анкеты. */
const draftFrom = (
  p: NutritionProfile | null | undefined,
  lastKg?: number,
): Draft => ({
  sex: p?.sex ?? null,
  age: p ? String(p.age) : '',
  heightCm: p ? String(p.heightCm) : '',
  weightKg:
    (lastKg ?? p?.weightKg) !== undefined
      ? String(lastKg ?? p!.weightKg).replace('.', ',')
      : '',
  activity: p?.activity ?? null,
  aim: p?.aim ?? null,
})

/** Анкета целиком или `null`, если чего-то не хватает / вне границ. */
function toProfile(d: Draft): NutritionProfile | null {
  const age = Math.round(parseNum(d.age))
  const heightCm = Math.round(parseNum(d.heightCm))
  const weightKg = Math.round(parseNum(d.weightKg) * 10) / 10
  if (!d.sex || !d.activity || !d.aim) return null
  if (!(age >= 14 && age <= 100)) return null
  if (!(heightCm >= 120 && heightCm <= 230)) return null
  if (!(weightKg >= 30 && weightKg <= 300)) return null
  return {
    sex: d.sex,
    age,
    heightCm,
    weightKg,
    activity: d.activity,
    aim: d.aim,
  }
}

/**
 * Настройка питания по шагам: пол и возраст → рост и вес → активность →
 * цель → норма калорий и БЖУ (её можно поправить). «Своя цель» пропускает
 * анкету и сразу открывает поля. `goal` — прежняя цель, если меняем.
 */
export function GoalWizard({
  goal,
  onDone,
  onCancel,
}: {
  goal: NutritionGoal | null
  onDone: () => void
  onCancel?: () => void
}) {
  const [step, setStep] = useState(0)
  const { data: weights } = useWeights()
  const [d, setD] = useState<Draft>(() =>
    draftFrom(goal?.profile, weights?.at(-1)?.kg),
  )
  const [manual, setManual] = useState(false)
  const set = (patch: Partial<Draft>) => setD((cur) => ({ ...cur, ...patch }))
  const profile = toProfile(d)
  const suggestion = useActivitySuggestion()
  const savedTimes = useMealTimes()
  const [times, setTimes] = useState<MealTimes | null>(null)
  const mealTimes = times ?? savedTimes
  const saveTimes = useSetMealTimes()

  const stepOk = [
    d.sex != null && parseNum(d.age) >= 14 && parseNum(d.age) <= 100,
    parseNum(d.heightCm) >= 120 &&
      parseNum(d.heightCm) <= 230 &&
      parseNum(d.weightKg) >= 30 &&
      parseNum(d.weightKg) <= 300,
    d.activity != null,
    d.aim != null,
    mealTimesOk(mealTimes),
  ]

  const go = (to: number) => {
    haptic()
    setStep(to)
    window.scrollTo({ top: 0 })
  }
  const next = () => {
    if (!stepOk[step]) return
    // Время приёмов сохраняем сразу: оно не зависит от нормы.
    if (step === MEALS_STEP && times) saveTimes.mutate(times)
    go(step + 1)
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          {step > 0 || manual ? (
            <button
              type="button"
              onClick={() => (manual ? setManual(false) : go(step - 1))}
              className="-ml-1 inline-flex cursor-pointer items-center gap-1 font-bold text-stage-muted transition-colors hover:text-bone-white"
            >
              <ChevronLeft className="size-5" />
              Назад
            </button>
          ) : (
            <span className="mono-label text-stage-muted">Питание</span>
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
        <h1 className="display text-5xl text-accent">
          {manual ? 'Своя цель' : STEPS[step]}
        </h1>
        {!manual && (
          <div
            className="flex gap-1.5"
            aria-label={`Шаг ${step + 1} из ${STEPS.length}`}
          >
            {STEPS.map((s, i) => (
              <span
                key={s}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors duration-300',
                  i <= step ? 'bg-accent' : 'bg-stage-border',
                )}
              />
            ))}
          </div>
        )}
        {step === 0 && !manual && (
          <p className="text-stage-muted">
            Посчитаем, сколько калорий, белков, жиров и углеводов тебе нужно в
            день. Шесть коротких шагов.
          </p>
        )}
      </header>

      {manual ? (
        <ResultStep goal={goal} profile={null} onDone={onDone} />
      ) : (
        <>
          {step === 0 && (
            <Card className="rise">
              <Label>Пол</Label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['male', 'Мужской'],
                    ['female', 'Женский'],
                  ] as const
                ).map(([key, label]) => (
                  <Choice
                    key={key}
                    active={d.sex === key}
                    onClick={() => set({ sex: key })}
                  >
                    <span className="font-bold">{label}</span>
                  </Choice>
                ))}
              </div>
              <Label>Возраст</Label>
              <NumberField
                label="лет"
                value={d.age}
                onChange={(age) => set({ age })}
                onEnter={next}
                className="w-28"
              />
            </Card>
          )}

          {step === 1 && (
            <Card className="rise">
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="рост, см"
                  value={d.heightCm}
                  onChange={(heightCm) => set({ heightCm })}
                  autoFocus
                />
                <NumberField
                  label="вес, кг"
                  value={d.weightKg}
                  onChange={(weightKg) => set({ weightKg })}
                  decimal
                  onEnter={next}
                />
              </div>
              <span className="text-sm text-muted-foreground">
                Вес — утренний, на голодный желудок. Потом его можно обновить и
                пересчитать норму.
              </span>
            </Card>
          )}

          {step === 2 && (
            <div className="rise flex flex-col gap-2">
              {suggestion && (
                <p className="pb-2 text-stage-muted">
                  {suggestion.reason} Отметили подходящий вариант — можешь
                  выбрать другой.
                </p>
              )}
              {ACTIVITIES.map((a) => (
                <Choice
                  key={a.key}
                  active={d.activity === a.key}
                  onClick={() => {
                    set({ activity: a.key })
                    go(3)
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

          {step === 3 && (
            <div className="rise flex flex-col gap-2">
              {AIMS.map((a) => (
                <Choice
                  key={a.key}
                  active={d.aim === a.key}
                  onClick={() => {
                    set({ aim: a.key })
                    go(4)
                  }}
                >
                  <span className="font-bold">{a.label}</span>
                  <span className="text-sm opacity-70">{a.hint}</span>
                </Choice>
              ))}
            </div>
          )}

          {step === MEALS_STEP && (
            <Card className="rise">
              <span className="-mb-1 text-sm text-muted-foreground">
                С какого времени у тебя завтрак, обед и ужин. Так еда сама
                попадёт в нужный приём. Поменять можно в профиле.
              </span>
              <MealTimesFields value={mealTimes} onChange={setTimes} />
            </Card>
          )}

          {step === LAST && profile && (
            <ResultStep goal={goal} profile={profile} onDone={onDone} />
          )}

          {(step < 2 || step === MEALS_STEP) && (
            <div className="flex flex-col items-center gap-4">
              <Button
                className="w-full"
                disabled={!stepOk[step]}
                onClick={next}
              >
                Дальше
              </Button>
              {step === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    haptic()
                    setManual(true)
                  }}
                  className="cursor-pointer text-sm font-bold text-stage-muted underline decoration-2 underline-offset-4 hover:text-bone-white"
                >
                  Знаю свою норму — введу сам
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Итог: крупно калории и как они получились, ниже — БЖУ, которые можно
 * поправить. Сохраняется вместе с анкетой.
 */
function ResultStep({
  goal,
  profile,
  onDone,
}: {
  goal: NutritionGoal | null
  profile: NutritionProfile | null
  onDone: () => void
}) {
  const calc = profile ? calcGoal(profile) : null
  const m = useMacroInputs(calc ?? goal)
  const save = useSetGoal()
  const v = m.values
  const kcal = Math.round(v.kcal)
  const ok = Number.isFinite(kcal) && kcal >= 500 && kcal <= 10_000
  const activity = ACTIVITIES.find((a) => a.key === profile?.activity)
  const aim = AIMS.find((a) => a.key === profile?.aim)

  return (
    <div className="rise flex flex-col gap-4">
      {calc && (
        <section className="flex flex-col gap-2 rounded-md bg-block p-[17px] text-bone-white">
          <span className="mono-label text-bone-white/75">в день</span>
          <span className="display text-6xl text-accent tabular-nums">
            {Number.isFinite(kcal) ? kcal.toLocaleString('ru-RU') : '—'}
            <span className="mono-label ml-2 text-bone-white/75">ккал</span>
          </span>
          <ul className="flex flex-col gap-1 font-mono text-xs text-bone-white/75 tabular-nums">
            <li>Обмен в покое: {calc.bmr.toLocaleString('ru-RU')} ккал</li>
            <li>
              С активностью (×{activity?.factor.toLocaleString('ru-RU')}):{' '}
              {calc.tdee.toLocaleString('ru-RU')} ккал
            </li>
            {aim && aim.factor !== 1 && (
              <li>
                {aim.label}: {aim.factor < 1 ? '−' : '+'}
                {Math.round(Math.abs(1 - aim.factor) * 100)}%
              </li>
            )}
          </ul>
        </section>
      )}
      <Card>
        <span className="text-lg font-bold">
          {calc ? 'Белки, жиры, углеводы' : 'Норма на день'}
        </span>
        {calc && aim && (
          <span className="-mt-2 text-sm text-muted-foreground">
            Белок {aim.proteinPerKg.toLocaleString('ru-RU')} г на кг — чтобы
            тренировки шли в мышцы. Жиры — четверть калорий, углеводы —
            остальное. Цифры можно поправить.
          </span>
        )}
        <MacroFields m={m} />
      </Card>
      {save.isError && (
        <span className="text-sm text-bubblegum-pink">
          Не удалось сохранить. Попробуй ещё раз.
        </span>
      )}
      <Button
        className="w-full"
        disabled={!ok || save.isPending}
        onClick={() =>
          save.mutate(
            {
              kcal,
              protein: Math.round(v.protein),
              fat: Math.round(v.fat),
              carbs: Math.round(v.carbs),
              profile,
            },
            { onSuccess: onDone },
          )
        }
      >
        {calc ? 'Начать считать' : 'Сохранить'}
      </Button>
    </div>
  )
}

function Label({ children }: { children: ReactNode }) {
  return <span className="mono-label text-muted-foreground">{children}</span>
}

/** Большая карточка-выбор: на сцене — кремовая, выбранная — с жёлтым контуром. */
function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => {
        haptic()
        onClick()
      }}
      className={cn(
        'flex cursor-pointer flex-col gap-0.5 rounded-md border-2 bg-card p-4 text-left text-card-foreground transition-[border-color,transform] active:scale-[0.98]',
        active
          ? 'border-ink ring-4 ring-accent'
          : 'border-input hover:border-ink',
      )}
    >
      {children}
    </button>
  )
}
