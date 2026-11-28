import type { DeficitStats, FoodStats, NutritionGoal } from '@/entities/food'
import { addDays, todayIso } from '@/shared/lib'

/** Итоги и серии по дням питания. Цель — для «белок по цели» и «в цели». */
export function foodStats(stats: FoodStats, goal: NutritionGoal | null) {
  const { days } = stats
  const dates = new Set(days.map((d) => d.date))

  // Серия: дни подряд с записями — до сегодня (или вчера, если сегодня ещё не ел).
  let day = todayIso()
  if (!dates.has(day)) day = addDays(day, -1)
  let streak = 0
  while (dates.has(day)) {
    streak++
    day = addDays(day, -1)
  }
  // Лучшая серия за всё время.
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of days) {
    run = prev && addDays(prev, 1) === d.date ? run + 1 : 1
    best = Math.max(best, run)
    prev = d.date
  }

  return {
    entries: stats.entries,
    days: days.length,
    streak,
    bestStreak: best,
    /** Дней, когда белка не меньше цели. */
    proteinDays: goal
      ? days.filter((d) => d.protein >= goal.protein).length
      : 0,
    /** Дней, когда калории в пределах ±10% от цели. */
    onTargetDays: goal
      ? days.filter((d) => Math.abs(d.kcal - goal.kcal) <= goal.kcal * 0.1)
          .length
      : 0,
  }
}

export type FoodTotals = ReturnType<typeof foodStats>

export type FoodBadge = {
  id: string
  emoji: string
  title: string
  text: string
  unlocked: boolean
}

/** Значки: привычка записывать, цель по БЖУ и, с анкетой, дефицит и жир. */
export function foodBadges(s: FoodTotals, d: DeficitStats | null): FoodBadge[] {
  const cut = d?.mode !== 'surplus'
  return [
    {
      id: 'first',
      emoji: '🥄',
      title: 'Первая ложка',
      text: 'Записал первую еду',
      unlocked: s.entries >= 1,
    },
    {
      id: 'week',
      emoji: '📒',
      title: 'Неделя подряд',
      text: '7 дней записей без пропусков',
      unlocked: s.bestStreak >= 7,
    },
    {
      id: 'month',
      emoji: '🗓️',
      title: 'Месяц подряд',
      text: '30 дней — это уже привычка',
      unlocked: s.bestStreak >= 30,
    },
    {
      id: 'protein',
      emoji: '🥩',
      title: 'Белковый',
      text: '7 дней белок по цели — мышцы довольны',
      unlocked: s.proteinDays >= 7,
    },
    {
      id: 'target',
      emoji: '🎯',
      title: 'Снайпер',
      text: '10 дней в цели по калориям ±10%',
      unlocked: s.onTargetDays >= 10,
    },
    {
      id: 'hundred',
      emoji: '💯',
      title: '100 записей',
      text: 'Ты точно знаешь, что ешь',
      unlocked: s.entries >= 100,
    },
    {
      id: 'streak-week',
      emoji: '🔥',
      title: cut ? 'Неделя в дефиците' : 'Неделя в профиците',
      text: '7 дней подряд в сторону цели',
      unlocked: (d?.bestStreak ?? 0) >= 7,
    },
    {
      id: 'kg-1',
      emoji: cut ? '🪶' : '💪',
      title: cut ? 'Минус килограмм' : 'Плюс килограмм',
      text: cut ? '≈ 1 кг жира ушёл' : '≈ 1 кг набран',
      unlocked: (d?.fatKg ?? 0) >= 1,
    },
    {
      id: 'kg-5',
      emoji: cut ? '🏆' : '🦍',
      title: cut ? 'Минус пять' : 'Плюс пять',
      text: cut ? '≈ 5 кг жира — серьёзно' : '≈ 5 кг — серьёзная масса',
      unlocked: (d?.fatKg ?? 0) >= 5,
    },
  ]
}
