import { addDays, todayIso } from '@/shared/lib'
import { ACTIVITIES, bmr } from './calculator'
import type { BodyWeight, FoodStats, NutritionProfile } from './types'

/** Примерно столько ккал дефицита — килограмм жира. */
export const KCAL_PER_KG_FAT = 7700

export type DayBalanceStatus =
  /** День в сторону цели: дефицит (худеем) или профицит (набираем). */
  | 'on'
  /** В другую сторону. */
  | 'off'
  /** Записано меньше половины обмена — похоже, записано не всё. */
  | 'incomplete'
  | 'empty'
  /** Сегодня ещё идёт — в итоги не берём. */
  | 'today'

export interface DayBalance {
  date: string
  kcal: number
  /** Сколько ккал в сторону цели: дефицит при похудении, профицит при наборе. */
  balance: number
  status: DayBalanceStatus
}

/** Вес на дату: последнее взвешивание не позже неё, иначе — из анкеты. */
export function weightOn(
  date: string,
  weights: BodyWeight[],
  fallback: number,
) {
  return weights.findLast((w) => w.date <= date)?.kg ?? fallback
}

/**
 * Дефицит по анкете: расход в день = обмен в покое (Миффлин) × активность,
 * обмен — по весу на эту дату (последнее взвешивание, иначе из анкеты).
 * Считаем только завершённые и «дописанные» дни: сегодня ещё идёт, а день,
 * где съедено меньше половины обмена, скорее записан не весь — иначе
 * дефицит выйдет огромным и неправдой. 7 700 ккал ≈ 1 кг жира.
 */
export function deficitStats(
  stats: FoodStats,
  profile: NutritionProfile,
  weights: BodyWeight[] = [],
  today = todayIso(),
) {
  const factor = ACTIVITIES.find((a) => a.key === profile.activity)!.factor
  // Расход и обмен — по весу на эту дату: похудел — тратит меньше.
  const restOn = (date: string) =>
    bmr({ ...profile, weightKg: weightOn(date, weights, profile.weightKg) })
  const burnOn = (date: string) => Math.round(restOn(date) * factor)
  const burn = burnOn(today)
  // Набираем массу — успех в профиците; иначе — в дефиците.
  const mode: 'deficit' | 'surplus' =
    profile.aim === 'gain' ? 'surplus' : 'deficit'
  const sign = mode === 'surplus' ? -1 : 1
  const byDate = new Map(stats.days.map((d) => [d.date, d.kcal]))

  const dayOf = (date: string): DayBalance => {
    const kcal = byDate.get(date) ?? 0
    const rest = restOn(date)
    const balance = sign * (burnOn(date) - kcal)
    const status: DayBalanceStatus =
      date === today
        ? 'today'
        : !byDate.has(date)
          ? 'empty'
          : kcal < rest * 0.5
            ? 'incomplete'
            : balance > 0
              ? 'on'
              : 'off'
    return { date, kcal, balance, status }
  }

  const counted = stats.days
    .filter((d) => d.date < today)
    .map((d) => dayOf(d.date))
    .filter((d) => d.status === 'on' || d.status === 'off')
  // Чистый итог: профицитные дни вычитаются.
  const total = counted.reduce((s, d) => s + d.balance, 0)

  // Подряд в сторону цели — со вчерашнего дня назад; пропуск или профицит рвут серию.
  let streak = 0
  for (let d = addDays(today, -1); dayOf(d).status === 'on'; d = addDays(d, -1))
    streak++
  const todayDay = dayOf(today)

  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of counted) {
    run =
      d.status === 'on'
        ? prev && addDays(prev, 1) === d.date
          ? run + 1
          : 1
        : 0
    best = Math.max(best, run)
    prev = d.status === 'on' ? d.date : null
  }

  return {
    mode,
    burn,
    total,
    /** ≈ кг жира: сброшено (дефицит) или набрано (профицит). */
    fatKg: total / KCAL_PER_KG_FAT,
    streak,
    bestStreak: best,
    /** Дней, посчитанных в итог. */
    counted: counted.length,
    onDays: counted.filter((d) => d.status === 'on').length,
    today: todayDay,
    /** Посчитанные дни (без сегодня и недописанных), старые сверху. */
    countedDays: counted,
    /** Последние 14 дней, старые слева. */
    last14: Array.from({ length: 14 }, (_, i) => dayOf(addDays(today, i - 13))),
  }
}

export type DeficitStats = ReturnType<typeof deficitStats>
