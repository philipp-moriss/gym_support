import {
  useActivities,
  type Activity as ExtraWorkout,
} from '@/entities/activity'
import { useEntries, type Entry } from '@/entities/entry'
import type { Activity } from '@/entities/food'
import { useProgram, type Program } from '@/entities/program'
import { addDays, plural, todayIso } from '@/shared/lib'

const WEEKS = 4

export interface ActivitySuggestion {
  activity: Activity
  /** Тренировок в неделю, с одной цифрой после запятой. */
  perWeek: number
  /** Откуда цифра: «За 4 недели: 12 дней в зале и 4 доп. тренировки». */
  reason: string
}

/** Тренировок в неделю → уровень активности калькулятора. */
export function activityFor(perWeek: number): Activity {
  if (perWeek < 0.75) return 'sedentary'
  if (perWeek < 2.75) return 'light'
  if (perWeek < 5.5) return 'moderate'
  if (perWeek < 8) return 'high'
  return 'extreme'
}

/**
 * Активность по нашим данным: сначала факт за 4 недели (дни в зале из
 * дневника плюс бассейн, велик, пилатес и дайвинг), а если тренировок ещё не было —
 * дни зала по расписанию программы. Нечего взять — `null`.
 */
export function suggestActivity(
  entries: Entry[],
  extras: ExtraWorkout[],
  program: Program | undefined,
  today = todayIso(),
): ActivitySuggestion | null {
  const from = addDays(today, -WEEKS * 7)
  const inWindow = (date: string) => date > from && date <= today
  const gymDays = new Set(
    entries.filter((e) => inWindow(e.date)).map((e) => e.date),
  ).size
  const extraCount = extras.filter((a) => inWindow(a.date)).length
  const sessions = gymDays + extraCount

  if (sessions >= 2) {
    const perWeek = Math.round((sessions / WEEKS) * 10) / 10
    const parts = [
      gymDays &&
        `${gymDays} ${plural(gymDays, ['день', 'дня', 'дней'])} в зале`,
      extraCount &&
        `${extraCount} ${plural(extraCount, ['доп. тренировка', 'доп. тренировки', 'доп. тренировок'])}`,
    ].filter(Boolean)
    return {
      activity: activityFor(perWeek),
      perWeek,
      reason: `За ${WEEKS} недели: ${parts.join(' и ')} — примерно ${perWeek.toLocaleString('ru-RU')} в неделю.`,
    }
  }

  if (!program?.exercises.length) return null
  const planned = program.settings.schedule.filter(
    (d) => d.gym === 'yes',
  ).length
  if (!planned) return null
  return {
    activity: activityFor(planned),
    perWeek: planned,
    reason: `По расписанию программы: ${planned} ${plural(planned, ['день', 'дня', 'дней'])} зала в неделю.`,
  }
}

/** Подсказка активности из дневника, доп. тренировок и программы. */
export function useActivitySuggestion() {
  const entries = useEntries()
  const extras = useActivities()
  const program = useProgram()
  if (entries.isPending || extras.isPending || program.isPending) return null
  return suggestActivity(entries.entries, extras.data ?? [], program.data)
}
