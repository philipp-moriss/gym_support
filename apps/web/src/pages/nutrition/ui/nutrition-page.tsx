import {
  BadgeQuestionMark,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  History,
  Trophy,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  entryTotal,
  groupByMeal,
  mealAt,
  useMealTimes,
  deficitStats,
  sumMacros,
  useFoodDay,
  useFoodStats,
  useWeights,
  useNutritionGoal,
  type MealKind,
} from '@/entities/food'
import { useMe } from '@/entities/session'
import { FoodAdder, GoalWizard, WeighInPrompt } from '@/features/log-food'
import { routes, useScopedRoutes } from '@/shared/config'
import { addDays, formatDay, haptic, todayIso } from '@/shared/lib'
import { Button, PageState } from '@/shared/ui'
import { DaySummary } from './day-summary'
import { MealsCard } from './meals-card'

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

function dayLabel(date: string) {
  const today = todayIso()
  const day = formatDay(date, { weekday: undefined })
  if (date === today) return `Сегодня, ${day}`
  if (date === addDays(today, -1)) return `Вчера, ${day}`
  return formatDay(date)
}

/**
 * «Питание»: сводка дня (съедено и сколько ещё), строка «Что съел?» и
 * завтрак / обед / ужин аккордеонами. Без цели — сначала анкета-калькулятор.
 * День — `?date=`, по умолчанию сегодня. Тренер видит то же у клиента,
 * но только смотрит: без ввода, правок, цели и взвешиваний.
 */
export function NutritionPage() {
  const [params, setParams] = useSearchParams()
  const today = todayIso()
  const raw = params.get('date')
  const date = raw && ISO_DAY.test(raw) && raw <= today ? raw : today
  const scoped = useScopedRoutes()
  const { readOnly } = scoped
  // Анализы по фото — только с Pro (пока включает админ).
  const pro = useMe().data?.pro === true
  const day = useFoodDay(date)
  // Прошлый день — для «как вчера» в пустых приёмах.
  const prev = useFoodDay(addDays(date, -1))
  const mealTimes = useMealTimes()
  const yesterday = useMemo(
    () =>
      Object.fromEntries(
        groupByMeal(prev.entries, mealTimes)
          .filter((m) => m.entries.length)
          .map((m) => [m.key, m.entries]),
      ),
    [prev.entries, mealTimes],
  )
  const goalQuery = useNutritionGoal()
  const goal = goalQuery.data
  const foodStats = useFoodStats()
  const weights = useWeights()
  const deficit = useMemo(
    () =>
      foodStats.data && goal?.profile
        ? deficitStats(foodStats.data, goal.profile, weights.data)
        : null,
    [foodStats.data, goal, weights.data],
  )
  // `?setup=1` — пришли заполнить параметры (например, из «Дефицита»);
  // `?setup=profile` — только анкета, своя норма БЖУ остаётся.
  const [editingGoal, setEditing] = useState(() => params.has('setup'))
  const [keepNorm] = useState(() => params.get('setup') === 'profile')
  const setEditingGoal = (on: boolean) => {
    setEditing(on)
    if (!on && params.has('setup')) setParams({}, { replace: true })
  }

  const entries = day.entries
  const meals = groupByMeal(entries, mealTimes)
  // Текущий приём — по личному времени приёмов при открытии страницы.
  const [openedAt] = useState(() => Date.now())
  const nowMeal = useMemo(
    () => mealAt(new Date(openedAt), mealTimes),
    [openedAt, mealTimes],
  )
  const now = date === today ? nowMeal : null
  // Открытые приёмы — свои у каждого дня: сегодня текущий, в другие дни — где есть еда.
  const [openByDay, setOpenByDay] = useState<Record<string, MealKind[]>>({})
  const opened =
    openByDay[date] ??
    (now ? [now] : meals.filter((m) => m.entries.length).map((m) => m.key))
  const toggle = (key: MealKind) =>
    setOpenByDay((cur) => ({
      ...cur,
      [date]: opened.includes(key)
        ? opened.filter((k) => k !== key)
        : [...opened, key],
    }))
  const total = sumMacros(entries.map(entryTotal))

  const go = (d: string) => {
    haptic()
    setParams(d === today ? {} : { date: d }, { replace: true })
  }

  // Первый заход: цели ещё нет — сначала короткая анкета, потом трекер.
  if (goalQuery.isPending) return <PageState />
  if (!readOnly && (editingGoal || goal === null))
    return (
      <GoalWizard
        goal={goal ?? null}
        keepNorm={keepNorm && !!goal && !goal.profile}
        onDone={() => setEditingGoal(false)}
        onCancel={goal ? () => setEditingGoal(false) : undefined}
      />
    )

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4">
        {scoped.clientId && (
          <Link
            to={routes.coachClient(scoped.clientId)}
            className="-ml-1 inline-flex items-center gap-1 self-start font-bold text-stage-muted transition-colors hover:text-bone-white"
          >
            <ChevronLeft className="size-5" />
            Клиент
          </Link>
        )}
        <div className="flex items-center justify-between gap-3">
          <span className="mono-label text-stage-muted">Питание</span>
          <div className="-mr-2 flex">
            {!readOnly && pro && (
              <Link
                to={routes.foodCheck}
                aria-label="Разбор продукта по фото"
                className="grid size-10 place-items-center rounded-full text-bone-white transition-colors hover:bg-bone-white/10"
              >
                <BadgeQuestionMark className="size-5" />
              </Link>
            )}
            {!readOnly && (
              <Link
                to={routes.foodMine}
                aria-label="Мои блюда и продукты"
                className="grid size-10 place-items-center rounded-full text-bone-white transition-colors hover:bg-bone-white/10"
              >
                <ChefHat className="size-5" />
              </Link>
            )}
            <Link
              to={scoped.foodAwards}
              aria-label="Дефицит и награды"
              className="grid size-10 place-items-center rounded-full text-bone-white transition-colors hover:bg-bone-white/10"
            >
              <Trophy className="size-5" />
            </Link>
            <Link
              to={scoped.foodHistory}
              aria-label="История"
              className="grid size-10 place-items-center rounded-full text-bone-white transition-colors hover:bg-bone-white/10"
            >
              <History className="size-5" />
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Предыдущий день"
            onClick={() => go(addDays(date, -1))}
          >
            <ChevronLeft className="size-6!" />
          </Button>
          <span className="font-bold first-letter:uppercase">
            {dayLabel(date)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Следующий день"
            disabled={date >= today}
            onClick={() => go(addDays(date, 1))}
          >
            <ChevronRight className="size-6!" />
          </Button>
        </div>

        <DaySummary
          total={total}
          goal={goal ?? null}
          onEditGoal={readOnly ? undefined : () => setEditingGoal(true)}
          awardsTo={scoped.foodAwards}
          deficit={date === today ? deficit : null}
        />
      </header>

      {!readOnly && <FoodAdder date={date} />}

      {!day.ready && !day.isError && <PageState />}
      {day.offline && (
        <p className="text-center text-sm text-stage-muted">
          Нет сети — показываем то, что записано на телефоне. Новое уйдёт само,
          когда сеть появится.
        </p>
      )}
      {day.isError && !day.data && !entries.length && (
        <div className="flex items-center gap-3 text-sm text-stage-muted">
          Не удалось загрузить день — нет связи. Записывать можно: уйдёт, когда
          связь появится.
          <Button variant="ghost" size="sm" onClick={() => void day.refetch()}>
            Повторить
          </Button>
        </div>
      )}
      {day.ready && !entries.length && (date !== today || readOnly) && (
        <p className="text-center text-stage-muted">В этот день записей нет.</p>
      )}

      {(day.ready || entries.length > 0) &&
        ((now && !readOnly) || entries.length > 0) && (
          <MealsCard
            // В прошлые дни пустые приёмы не показываем — только то, что ели.
            meals={meals.filter((m) => now || m.entries.length)}
            opened={opened}
            now={now}
            onToggle={toggle}
            date={date}
            yesterday={yesterday}
            readOnly={readOnly}
          />
        )}

      {date === today && !readOnly && <WeighInPrompt />}
    </div>
  )
}
