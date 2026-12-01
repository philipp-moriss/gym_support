# Карточка упражнения: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Карточка на «Сегодня» показывает между подходами только нагрузку, подходы и «Как далось?»; правка нагрузки и заметка — отдельный режим; боль в спине спрашивает «Завершить тренировку» один раз на все записи дня.

**Architecture:** Только `apps/web`, бэкенд не меняется. `widgets/workout/ui/exercise-card.tsx` (600 строк) делится на заголовок и четыре части: `card-train`, `card-edit`, `card-history`, `effort-question`. Расчёт записи из отмеченных подходов — чистая функция в `widgets/workout/model/log-values.ts`. «Завершить тренировку» (`finish-workout.tsx`) читает все сегодняшние черновики через новый `useDrafts()` из `features/edit-draft` и правит боль существующей мутацией `useUpdateEntry`.

**Tech Stack:** React 19, TanStack Query 5, Tailwind, lucide-react, FSD.

**Спека:** `docs/superpowers/specs/2026-12-01-workout-card-design.md`

**Ветка:** создать `feature/workout-card` от `main` перед Task 1.

**Проверки:** тестового раннера в web нет. После каждой задачи из `apps/web`: `npm run typecheck` и `npm run lint` — без ошибок. В конце `npm run lint:deps` и проверка в браузере (Task 8).

---

## Файлы

- Изменить `apps/web/src/features/edit-draft/use-draft.ts`: общая запись черновиков, новый хук `useDrafts()`
- Изменить `apps/web/src/features/edit-draft/index.ts`: экспорт `useDrafts`
- Создать `apps/web/src/widgets/workout/model/log-values.ts`: `LogValues`, `EFFORT_ANSWERS`, `entryFromSets`
- Создать `apps/web/src/widgets/workout/ui/effort-question.tsx`
- Создать `apps/web/src/widgets/workout/ui/card-history.tsx`
- Создать `apps/web/src/widgets/workout/ui/card-edit.tsx`
- Создать `apps/web/src/widgets/workout/ui/card-train.tsx`
- Изменить `apps/web/src/widgets/workout/ui/exercise-card.tsx`: заголовок + переключение режимов
- Создать `apps/web/src/widgets/workout/ui/finish-workout.tsx`
- Изменить `apps/web/src/widgets/workout/ui/workout.tsx`: `save`, «Завершить тренировку», баннер после завершения
- Изменить `docs/superpowers/specs/2026-12-01-workout-card-design.md`: баннер вместо конфетти при завершении

---

### Task 1: `useDrafts()` — все черновики за сегодня

**Files:**
- Modify: `apps/web/src/features/edit-draft/use-draft.ts`
- Modify: `apps/web/src/features/edit-draft/index.ts`

- [ ] **Step 1: Вынести запись черновиков из хука и добавить `useDrafts`**

Заменить содержимое `apps/web/src/features/edit-draft/use-draft.ts` целиком:

```ts
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import {
  draftsKey,
  draftsQuery,
  type Draft,
  type Drafts,
} from '@/entities/entry'
import { api } from '@/shared/api'
import { todayIso } from '@/shared/lib'

/**
 * Черновики правок формы хранятся на сервере. Правка сразу попадает в кэш,
 * а на сервер уходит одним запросом через полсекунды после последнего касания.
 */
let timer: ReturnType<typeof setTimeout> | undefined
let pending: Drafts | null = null

function flush() {
  clearTimeout(timer)
  if (!pending) return
  const body = pending
  pending = null
  void api.put('/journal/drafts', body).catch(() => undefined)
}

// Уход со страницы не теряет последнюю правку.
if (typeof window !== 'undefined') window.addEventListener('pagehide', flush)

/** Черновики живут только в свой день: вчерашние правки сегодня не подставляем. */
const todays = (d: Drafts | undefined) =>
  d?.date === todayIso() ? d.items : {}

const without = (items: Record<string, Draft>, ids: string[]) =>
  Object.fromEntries(Object.entries(items).filter(([id]) => !ids.includes(id)))

function writeDrafts(
  queryClient: QueryClient,
  update: (items: Record<string, Draft>) => Record<string, Draft>,
) {
  const items = update(todays(queryClient.getQueryData<Drafts>(draftsKey)))
  const next: Drafts = { date: todayIso(), items }
  queryClient.setQueryData(draftsKey, next)
  pending = next
  clearTimeout(timer)
  timer = setTimeout(flush, 500)
}

export function useDraft(exerciseId: string) {
  const queryClient = useQueryClient()
  const { data } = useQuery(draftsQuery())
  const draft = todays(data)[exerciseId] as Draft | undefined

  useEffect(() => flush, [])

  const save = useCallback(
    (d: Draft) =>
      writeDrafts(queryClient, (items) => ({ ...items, [exerciseId]: d })),
    [exerciseId, queryClient],
  )
  const clear = useCallback(
    () => writeDrafts(queryClient, (items) => without(items, [exerciseId])),
    [exerciseId, queryClient],
  )

  return { draft, save, clear }
}

/** Все черновики за сегодня: «Завершить тренировку» дописывает начатые упражнения. */
export function useDrafts() {
  const queryClient = useQueryClient()
  const { data } = useQuery(draftsQuery())

  useEffect(() => flush, [])

  const clearMany = useCallback(
    (ids: string[]) => writeDrafts(queryClient, (items) => without(items, ids)),
    [queryClient],
  )

  return { drafts: todays(data), clearMany }
}
```

- [ ] **Step 2: Экспорт**

`apps/web/src/features/edit-draft/index.ts`:

```ts
export { useDraft, useDrafts } from './use-draft'
```

- [ ] **Step 3: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/edit-draft
git commit -m "Drafts: useDrafts reads all of today's drafts and clears several"
```

---

### Task 2: Запись из подходов и ответы «Как далось?»

**Files:**
- Create: `apps/web/src/widgets/workout/model/log-values.ts`

- [ ] **Step 1: Создать модуль**

```ts
import type { Draft, EntryInput } from '@/entities/entry'
import type { Exercise } from '@/entities/program'

/** Что карточка отдаёт в запись дневника. */
export type LogValues = Pick<
  EntryInput,
  'weight' | 'sets' | 'reps' | 'setReps' | 'pain' | 'effort' | 'notes'
>

/**
 * «Как далось?» → сложность 0–10 для прогрессии
 * (entities/program/model/progression.ts):
 * 4 ≤ EASY_EFFORT — добираем по 2 повтора; 8 ≤ PROGRESS_MAX_EFFORT — вес ещё
 * растёт; 10 ≥ HARD_EFFORT — дважды подряд повторяем нагрузку.
 */
export const EFFORT_ANSWERS = [
  { label: 'Легко', effort: 4 },
  { label: 'Норм', effort: 6 },
  { label: 'Тяжело', effort: 8 },
  { label: 'До отказа', effort: 10 },
] as const

/**
 * Запись из отмеченных подходов (их должно быть больше нуля). Боль — 0:
 * её спрашивает «Завершить тренировку» сразу для всех записей дня.
 */
export function entryFromSets(
  ex: Pick<Exercise, 'step'>,
  values: Draft,
  effort: number | null,
): LogValues {
  const done = values.setsDone ?? []
  return {
    weight: ex.step > 0 ? values.weight : 0,
    sets: done.length,
    reps: Math.round(done.reduce((a, r) => a + r, 0) / done.length),
    setReps: done,
    pain: 0,
    effort,
    notes: values.notes.trim(),
  }
}
```

- [ ] **Step 2: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/widgets/workout/model/log-values.ts
git commit -m "Workout: entry from marked sets and effort answers"
```

---

### Task 3: `EffortQuestion`

**Files:**
- Create: `apps/web/src/widgets/workout/ui/effort-question.tsx`

- [ ] **Step 1: Создать компонент**

```tsx
import { Button, HapticOverlay } from '@/shared/ui'
import { EFFORT_ANSWERS } from '../model/log-values'

/** После последнего подхода: одно касание вместо слайдера. Ответ сохраняет запись. */
export function EffortQuestion({
  onAnswer,
}: {
  onAnswer: (effort: number) => void
}) {
  return (
    <div className="pop-in flex flex-col gap-3">
      <span className="mono-label text-muted-foreground">Как далось?</span>
      <div className="grid grid-cols-2 gap-2">
        {EFFORT_ANSWERS.map((a) => (
          <Button
            key={a.effort}
            variant="outline"
            className="relative"
            onClick={() => onAnswer(a.effort)}
          >
            {a.label}
            <HapticOverlay />
          </Button>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок (компонент пока нигде не используется — это нормально).

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/widgets/workout/ui/effort-question.tsx
git commit -m "Workout: «Как далось?» buttons"
```

---

### Task 4: `CardHistory` — «История и техника»

**Files:**
- Create: `apps/web/src/widgets/workout/ui/card-history.tsx`

Содержимое перенесено из `Details` в `exercise-card.tsx` (блок с `Sparkles`, «Нюансы» со сменой упражнения, «Прошлые разы») и свёрнуто под одну строку.

- [ ] **Step 1: Создать компонент**

```tsx
import clsx from 'clsx'
import { ChevronRight, Repeat2, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { PainDot, repsText, type Entry } from '@/entities/entry'
import { setsReps, weightText, type Exercise } from '@/entities/program'
import { formatDay } from '@/shared/lib'
import { Button, Collapse, NumberedList } from '@/shared/ui'
import type { Suggestion } from '../model/suggest'

/** Почему такая нагрузка, нюансы, замена и прошлые разы — свёрнуто, пока не нужно. */
export function CardHistory({
  ex,
  suggestion,
  history,
  swap,
}: {
  ex: Exercise
  suggestion: Suggestion
  /** Прошлые записи, новые сверху */
  history: Entry[]
  swap?: { label: string; onSwap: () => void }
}) {
  const [open, setOpen] = useState(false)

  return (
    <section className="flex flex-col gap-3 border-t border-border pt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex cursor-pointer items-center justify-between gap-2 text-left text-sm font-semibold"
      >
        История и техника
        <ChevronRight
          className={clsx(
            'size-4 text-muted-foreground transition-transform duration-300',
            open && 'rotate-90',
          )}
        />
      </button>

      <Collapse open={open}>
        {open && (
          <div className="flex flex-col gap-4 pt-1">
            <div className="flex items-start gap-2 rounded-md bg-muted p-3 text-sm">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-[var(--magenta-punch)]" />
              <span>
                <b>{suggestion.reason}.</b>{' '}
                {suggestion.label && (
                  <span className="text-muted-foreground">
                    {suggestion.label}.
                  </span>
                )}
              </span>
            </div>

            {(ex.tips.length > 0 || swap) && (
              <div className="flex flex-col gap-2">
                {ex.tips.length > 0 && (
                  <h3 className="mono-label text-muted-foreground">Нюансы</h3>
                )}
                <NumberedList items={ex.tips} />
                {swap && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-1 max-w-full self-start"
                    onClick={swap.onSwap}
                  >
                    <Repeat2 />
                    <span className="truncate">{swap.label}</span>
                  </Button>
                )}
              </div>
            )}

            {history.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="mono-label text-muted-foreground">
                  Прошлые разы
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {history.slice(0, 3).map((e) => (
                    <li
                      key={e.id}
                      className="flex items-center justify-between gap-3 font-mono text-sm"
                    >
                      <span className="text-muted-foreground">
                        {formatDay(e.date, {
                          weekday: undefined,
                          month: 'short',
                        })}
                      </span>
                      <span className="flex-1 truncate text-right">
                        {ex.step > 0 && `${weightText(e.weight)} · `}
                        {e.setReps?.length
                          ? repsText(e)
                          : setsReps(ex, e.sets, e.reps)}
                      </span>
                      <PainDot pain={e.pain} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Collapse>
    </section>
  )
}
```

- [ ] **Step 2: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/widgets/workout/ui/card-history.tsx
git commit -m "Workout: history and technique fold"
```

---

### Task 5: `CardEdit` — режим правки

**Files:**
- Create: `apps/web/src/widgets/workout/ui/card-edit.tsx`

Степперы перенесены из ветки `editLoad` в `Details`; «Вернуть по умолчанию» — из плашки `modified`; заметка — из поля `notes`.

- [ ] **Step 1: Создать компонент**

```tsx
import clsx from 'clsx'
import { Check, RotateCcw } from 'lucide-react'
import type { Draft } from '@/entities/entry'
import {
  setsReps,
  unitShort,
  weightText,
  type Exercise,
} from '@/entities/program'
import { Button, Input, Stepper } from '@/shared/ui'

/** Режим правки: нагрузка на сегодня, возврат к предложенной и заметка. Подходы в это время скрыты. */
export function CardEdit({
  ex,
  values,
  defaults,
  modified,
  onChange,
  onReset,
  onDone,
}: {
  ex: Exercise
  values: Draft
  defaults: Draft
  modified: boolean
  onChange: (patch: Partial<Draft>) => void
  onReset: () => void
  onDone: () => void
}) {
  const repsStep = ex.unit === 'sec' ? 5 : 1

  return (
    <div className="flex flex-col gap-4">
      <div
        className={clsx(
          'grid gap-3',
          ex.step > 0 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2',
        )}
      >
        {ex.step > 0 && (
          <Stepper
            label="Вес"
            unit="кг"
            value={values.weight}
            step={ex.step}
            onChange={(v) => onChange({ weight: v })}
          />
        )}
        <Stepper
          label="Подходы"
          value={values.sets}
          min={1}
          decimals={false}
          onChange={(v) => onChange({ sets: v })}
        />
        <Stepper
          label={
            ex.unit === 'reps'
              ? ex.perSide
                ? 'Повторы / сторона'
                : 'Повторы'
              : 'Время'
          }
          unit={ex.unit === 'reps' ? undefined : unitShort[ex.unit]}
          value={values.reps}
          min={1}
          step={repsStep}
          decimals={false}
          onChange={(v) => onChange({ reps: v })}
        />
      </div>

      {modified && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted p-2 pl-3">
          <span className="text-sm">
            По умолчанию:{' '}
            <b className="font-mono whitespace-nowrap">
              {ex.step > 0 && `${weightText(defaults.weight)} · `}
              {setsReps(ex, defaults.sets, defaults.reps)}
            </b>
          </span>
          <Button variant="outline" size="sm" onClick={onReset}>
            <RotateCcw />
            Вернуть по умолчанию
          </Button>
        </div>
      )}

      <Input
        placeholder="Заметка: техника, самочувствие…"
        value={values.notes}
        onChange={(e) => onChange({ notes: e.target.value })}
      />

      <Button variant="ink" className="w-full" onClick={onDone}>
        <Check strokeWidth={3} />
        Готово
      </Button>
    </div>
  )
}
```

- [ ] **Step 2: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/widgets/workout/ui/card-edit.tsx
git commit -m "Workout: card edit mode"
```

---

### Task 6: `CardTrain` — режим тренировки

**Files:**
- Create: `apps/web/src/widgets/workout/ui/card-train.tsx`

- [ ] **Step 1: Создать компонент**

```tsx
import { Check, Pencil } from 'lucide-react'
import type { Draft } from '@/entities/entry'
import { setsReps, weightText, type Exercise } from '@/entities/program'
import { restTimer } from '@/features/rest-timer'
import { haptic } from '@/shared/lib'
import { Button, HapticOverlay } from '@/shared/ui'
import { EffortQuestion } from './effort-question'
import { SetTracker } from './set-tracker'

/** Между подходами: нагрузка одной строкой, подходы, а после последнего — «Как далось?». */
export function CardTrain({
  ex,
  values,
  onChange,
  onEdit,
  onAnswer,
}: {
  ex: Exercise
  values: Draft
  onChange: (patch: Partial<Draft>) => void
  onEdit: () => void
  /** Ответ на «Как далось?» — сложность 0–10, сохраняет запись. */
  onAnswer: (effort: number) => void
}) {
  const { weight, sets, reps } = values
  const setsDone = values.setsDone ?? []
  const allSetsDone = setsDone.length > 0 && setsDone.length >= sets

  return (
    <div className="flex flex-col gap-4">
      {/* Не влезает «7,5 кг · 4 × 15 на сторону» — переносится, карандаш остаётся справа. */}
      <div className="flex items-center justify-between gap-2">
        <b className="font-mono">
          {ex.step > 0 && (
            <span className="whitespace-nowrap">{weightText(weight)} · </span>
          )}
          <span className="whitespace-nowrap">{setsReps(ex, sets, reps)}</span>
        </b>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Изменить нагрузку и заметку"
          className="size-9 shrink-0"
          onClick={onEdit}
        >
          <Pencil />
        </Button>
      </div>

      <SetTracker
        planned={sets}
        reps={reps}
        repsLabel={ex.unit === 'reps' ? 'Повторы' : 'Время'}
        done={setsDone}
        onChange={(next) => onChange({ setsDone: next })}
        onSetDone={() => restTimer.start()}
      />

      {allSetsDone ? (
        <EffortQuestion onAnswer={onAnswer} />
      ) : (
        <Button
          variant="ink"
          className="relative w-full"
          onClick={() => {
            haptic()
            onChange({ setsDone: [...setsDone, reps] })
            restTimer.start()
          }}
        >
          <Check strokeWidth={3} />
          Подход {setsDone.length + 1} из {sets} сделан
          <HapticOverlay />
        </Button>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/widgets/workout/ui/card-train.tsx
git commit -m "Workout: card train mode"
```

---

### Task 7: `ExerciseCard` собирает режимы

**Files:**
- Modify: `apps/web/src/widgets/workout/ui/exercise-card.tsx`

Заголовок (`<button>` с иконкой, названием, бейджами, весом и схемой), `ProgressOffer`, `Confetti`, скролл в кадр и `useDraft` не меняются. Меняются импорты, `defaults.pain`, тип `onLog` и функция `Details` целиком.

- [ ] **Step 1: Импорты и тип**

Заменить строки 1–53 (импорты и `type LogValues`) на:

```tsx
import clsx from 'clsx'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Equal,
  Pencil,
  Plus,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { repsText, type Draft, type Entry } from '@/entities/entry'
import { ExerciseIcon, muscles, setsReps, type Exercise } from '@/entities/program'
import { useDraft } from '@/features/edit-draft'
import { num } from '@/shared/lib'
import { Button, Collapse } from '@/shared/ui'
import { entryFromSets, type LogValues } from '../model/log-values'
import type { Suggestion, Tone } from '../model/suggest'
import { CardEdit } from './card-edit'
import { CardHistory } from './card-history'
import { CardTrain } from './card-train'
import { Confetti } from './confetti'
import { ProgressOffer } from './progress-offer'
```

- [ ] **Step 2: Боль больше не берётся из прошлой записи**

В `ExerciseCard` в объекте `defaults` заменить строку

```tsx
    pain: history[0]?.pain ?? 0,
```

на

```tsx
    // Боль спрашивает «Завершить тренировку» — одна на все записи дня.
    pain: 0,
```

- [ ] **Step 3: Заменить `Details`**

Заменить функцию `Details` (от `function Details({` до конца файла) на:

```tsx
function Details({
  ex,
  suggestion,
  today,
  history,
  swap,
  values,
  defaults,
  modified,
  onChange,
  onReset,
  onLog,
}: {
  ex: Exercise
  suggestion: Suggestion
  today: Entry[]
  history: Entry[]
  swap?: { label: string; onSwap: () => void }
  values: Draft
  defaults: Draft
  modified: boolean
  onChange: (patch: Partial<Draft>) => void
  onReset: () => void
  onLog: (values: LogValues) => void
}) {
  // Карандаш переключает карточку в правку: подходы скрыты, случайный тап не сдвинет вес.
  const [editing, setEditing] = useState(false)
  // Упражнение уже записано: форма скрыта, пока не нажали «Записать ещё раз».
  const [again, setAgain] = useState(false)
  const showForm = today.length === 0 || again

  return (
    <div className="flex flex-col gap-4 px-[17px] pb-[17px]">
      {today.length > 0 && (
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Check className="size-4" strokeWidth={3} />
          Сегодня записано:{' '}
          {today
            .map(
              (e) =>
                `${ex.step > 0 ? `${num(e.weight)} кг · ` : ''}${repsText(e)}`,
            )
            .join(', ')}
        </p>
      )}

      {!showForm ? (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setAgain(true)}
        >
          <Plus />
          Записать ещё раз
        </Button>
      ) : editing ? (
        <CardEdit
          ex={ex}
          values={values}
          defaults={defaults}
          modified={modified}
          onChange={onChange}
          onReset={onReset}
          onDone={() => setEditing(false)}
        />
      ) : (
        <CardTrain
          ex={ex}
          values={values}
          onChange={onChange}
          onEdit={() => setEditing(true)}
          onAnswer={(effort) => {
            onLog(entryFromSets(ex, values, effort))
            setAgain(false)
          }}
        />
      )}

      <CardHistory
        ex={ex}
        suggestion={suggestion}
        history={history}
        swap={swap}
      />
    </div>
  )
}
```

- [ ] **Step 4: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок. `workout.tsx` передаёт в `onLog` функцию с узким `Pick` без `setReps` — если typecheck на это ругается, это чинит Task 8, Step 1; тогда сразу переходи к нему и коммить обе задачи вместе.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/widgets/workout/ui/exercise-card.tsx
git commit -m "Workout: card split into train, edit and history"
```

---

### Task 8: «Завершить тренировку»

**Files:**
- Create: `apps/web/src/widgets/workout/ui/finish-workout.tsx`
- Modify: `apps/web/src/widgets/workout/ui/workout.tsx`
- Modify: `docs/superpowers/specs/2026-12-01-workout-card-design.md`

- [ ] **Step 1: Компонент**

`apps/web/src/widgets/workout/ui/finish-workout.tsx`:

```tsx
import { Check, Flag } from 'lucide-react'
import { useState } from 'react'
import { PAIN_LIMIT, type Entry } from '@/entities/entry'
import type { Exercise } from '@/entities/program'
import { useDrafts } from '@/features/edit-draft'
import { useUpdateEntry } from '@/features/edit-entry'
import { Button, Sheet } from '@/shared/ui'
import { entryFromSets, type LogValues } from '../model/log-values'

/**
 * Итоги дня и боль в спине — одна на все сегодняшние записи. Начатые
 * упражнения записываются с фактическими подходами, нетронутые пропускаются.
 * Можно открыть ещё раз и поправить боль.
 */
export function FinishWorkout({
  items,
  todayEntries,
  onSave,
  onFinished,
}: {
  /** Упражнения тренировки дня */
  items: Exercise[]
  /** Все записи за сегодня */
  todayEntries: Entry[]
  /** Записать упражнение без побочных эффектов (таймер, раскрытие следующего) */
  onSave: (ex: Exercise, values: LogValues) => void
  onFinished: () => void
}) {
  const { drafts, clearMany } = useDrafts()
  const updateEntry = useUpdateEntry()
  const [open, setOpen] = useState(false)
  const [pain, setPain] = useState(0)

  const doneIds = new Set(todayEntries.map((e) => e.exerciseId))
  const done = items.filter((ex) => doneIds.has(ex.id))
  const started = items.filter(
    (ex) => !doneIds.has(ex.id) && (drafts[ex.id]?.setsDone?.length ?? 0) > 0,
  )
  const skipped = items.filter(
    (ex) => !doneIds.has(ex.id) && !started.includes(ex),
  )

  if (todayEntries.length === 0 && started.length === 0) return null

  const openSheet = () => {
    setPain(Math.max(0, ...todayEntries.map((e) => e.pain ?? 0)))
    setOpen(true)
  }

  const finish = () => {
    for (const e of todayEntries)
      if ((e.pain ?? 0) !== pain)
        updateEntry.mutate({ id: e.id, patch: { pain } })
    for (const ex of started)
      // Черновик старого формата мог быть без заметки.
      onSave(ex, {
        ...entryFromSets(ex, { ...drafts[ex.id], notes: drafts[ex.id].notes ?? '' }, null),
        pain,
      })
    clearMany(started.map((ex) => ex.id))
    setOpen(false)
    onFinished()
  }

  return (
    <>
      <Button variant="highlight" className="self-center" onClick={openSheet}>
        <Flag />
        Завершить тренировку
      </Button>

      {open && (
        <Sheet label="Завершить тренировку" onClose={() => setOpen(false)}>
          <h2 className="display text-2xl">Завершить тренировку</h2>
          <div className="flex flex-col gap-1 text-[15px]">
            <p>
              Сделано <b>{done.length}</b> из {items.length}.
            </p>
            {started.length > 0 && (
              <p>
                Начато: {started.map((ex) => ex.short).join(', ')} — запишем
                сделанные подходы.
              </p>
            )}
            {skipped.length > 0 && (
              <p className="text-muted-foreground">
                Пропущено: {skipped.map((ex) => ex.short).join(', ')}
              </p>
            )}
          </div>

          <label className="flex flex-col gap-3">
            <span className="flex items-baseline justify-between gap-2">
              <span className="mono-label text-muted-foreground">
                Боль в спине
              </span>
              <span className="font-mono text-sm whitespace-nowrap">
                <b className="text-lg">{pain}</b>/10
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={10}
              value={pain}
              onChange={(e) => setPain(Number(e.target.value))}
              className="pain-range"
            />
            <span className="h-5 truncate text-sm text-destructive">
              {pain >= PAIN_LIMIT ? 'Снизим нагрузку в следующий раз' : ''}
            </span>
          </label>

          <Button variant="ink" className="w-full" onClick={finish}>
            <Check strokeWidth={3} />
            Готово
          </Button>
        </Sheet>
      )}
    </>
  )
}
```

- [ ] **Step 2: Подключить в `workout.tsx`**

1. Импорты: добавить

```tsx
import type { LogValues } from '../model/log-values'
import { FinishWorkout } from './finish-workout'
```

и убрать `type EntryInput` из импорта `@/entities/entry`.

2. После `const [importing, setImporting] = useState(false)` добавить:

```tsx
  // Нажали «Готово» в «Завершить тренировку» — день закрыт, даже если что-то пропущено.
  const [finished, setFinished] = useState(false)
```

3. Заменить функцию `log` целиком на две:

```tsx
  function save(ex: Exercise, values: LogValues) {
    logEntry.mutate({
      ...values,
      date,
      week,
      exerciseId: ex.id,
      exercise: ex.name,
    })
  }

  function log(ex: Exercise, values: LogValues) {
    // Последнее невыполненное упражнение закрывает тренировку — «победная» серия.
    const closesWorkout = list.all.every(
      (e) => e.id === ex.id || doneIds.has(e.id),
    )
    const finishing = closesWorkout && !doneIds.has(ex.id)
    haptic(finishing ? 'success' : 'tap')
    // Дальше следующее упражнение — сначала отдых. Последнее — отдыхать незачем.
    if (finishing) restTimer.stop()
    else restTimer.start()
    save(ex, values)
    // Следующее невыполненное раскрывается само
    const next = list.all.find((e) => e.id !== ex.id && !doneIds.has(e.id))
    setTimeout(() => setOpenId(next?.id ?? null), 650)
  }
```

4. Баннер «Тренировка закрыта!»: условие `{doneCount === list.all.length && (` заменить на

```tsx
          {(finished || doneCount === list.all.length) && (
```

5. После блока с кнопкой «Дальше: …» (перед закрывающим `</>`) добавить:

```tsx
          <FinishWorkout
            items={list.all}
            todayEntries={todayEntries}
            onSave={save}
            onFinished={() => {
              haptic('success')
              restTimer.stop()
              setOpenId(null)
              setFinished(true)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
```

- [ ] **Step 3: Поправить спеку**

В `docs/superpowers/specs/2026-12-01-workout-card-design.md`, раздел 3, пункт 4 заменить «Конфетти, таймер отдыха останавливается.» на «Таймер отдыха останавливается, экран прокручивается наверх к баннеру «Тренировка закрыта!» (конфетти живёт внутри карточки, а не на экране). Кнопку можно нажать снова, чтобы поправить боль.»

- [ ] **Step 4: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок, без нарушений зависимостей (виджет импортирует только features и entities через `index.ts`).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/widgets/workout docs/superpowers/specs/2026-12-01-workout-card-design.md
git commit -m "Workout: finish workout sheet with one back-pain answer for the day"
```

---

### Task 9: Проверка в браузере

**Files:** нет изменений, только проверка.

- [ ] **Step 1: Запустить**

Бэкенд и база — по `README.md`. Web — `preview_start` с именем `web` из `.claude/launch.json`. Ширина телефона: `resize_window` preset `mobile`. Войти клиентом с программой (зарегистрировать нового на шаблоне «Для спины», если тестового аккаунта нет).

- [ ] **Step 2: Сценарии**

1. Раскрыть упражнение: видны строка нагрузки с карандашом, кружки подходов, кнопка «Подход 1 из 3 сделан», строка «История и техника». Нет слайдеров и поля заметки.
2. Отметить три подхода → появляется «Как далось?» → «Тяжело». В «Дневнике» запись с `effort` 8 (`read_network_requests` по `/journal/entries`: в теле `"effort":8`, `"pain":0`).
3. Карандаш → вес +2,5 → в заголовке метка «изменено», в правке «Вернуть по умолчанию» → метка пропадает. Ввести заметку → «Готово» → пройти подходы → в записи `notes` с текстом.
4. «История и техника ›» раскрывает причину нагрузки, нюансы и прошлые разы; повторное нажатие сворачивает.
5. Одно упражнение закончить, во втором отметить 1 подход из 3, третье не трогать → «Завершить тренировку» → в шторке «Сделано 1», «Начато: …», «Пропущено: …» → боль 5 → «Готово». В сети: `PATCH /journal/entries/:id` с `"pain":5` для первой записи и `POST /journal/entries` для второй с `"sets":1`, `"effort":null`, `"pain":5`. Наверху баннер «Тренировка закрыта!».
6. Открыть «Завершить тренировку» ещё раз: слайдер стоит на 5.
7. Отметить подход и перезагрузить страницу — отметка на месте.
8. `read_console_messages` с `onlyErrors` — пусто.

- [ ] **Step 3: Скриншоты**

Скриншоты раскрытой карточки (тренировка, «Как далось?», правка) и шторки завершения — показать пользователю.
