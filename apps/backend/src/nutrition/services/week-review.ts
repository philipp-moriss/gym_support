import type { FoodEntry, Meal } from '../entities/food-entry.entity';

/** Сколько дней с записями нужно, чтобы разбор был по делу. */
export const MIN_LOGGED_DAYS = 4;
export const REVIEW_DAYS = 7;

const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const round = (n: number) => Math.round(n);
const round1 = (n: number) => Math.round(n * 10) / 10;

export interface WeekGoal {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  /** lose / keep / gain — если цель считали по анкете */
  aim: string | null;
}

interface Totals {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface WeekDay extends Totals {
  date: string;
  weekday: string;
  logged: boolean;
  /** Ккал по приёмам; `other` — старые записи без приёма */
  meals: Record<Meal | 'other', number>;
  /** «Овсянка 60 г — 210 ккал», по порядку записи */
  foods: string[];
}

/**
 * Неделя в цифрах. Всё арифметическое считает сервер — ИИ получает готовые
 * числа и только объясняет. Эти же числа показывает карточка разбора.
 */
export interface WeekSummary {
  from: string;
  to: string;
  goal: WeekGoal | null;
  loggedDays: number;
  /** Среднее по дням с записями */
  average: Totals;
  /** Дни с записями, где белок ниже 80% цели / ккал выше цели на 10%+ / ниже на 25%+ */
  counts: { proteinLow: number; kcalOver: number; kcalUnder: number } | null;
  weight: { first: number; last: number; change: number } | null;
  /** Что ел чаще всего и что дало больше всего ккал за неделю */
  topFoods: { name: string; times: number; kcal: number }[];
  days: WeekDay[];
}

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const amount = (e: FoodEntry, key: keyof Totals) => (e.grams * e[key]) / 100;

export function buildWeekSummary(input: {
  to: string;
  entries: FoodEntry[];
  goal: WeekGoal | null;
  weights: { date: string; kg: number }[];
}): WeekSummary {
  const from = addDays(input.to, -(REVIEW_DAYS - 1));
  const days: WeekDay[] = Array.from({ length: REVIEW_DAYS }, (_, i) => {
    const date = addDays(from, i);
    const list = input.entries.filter((e) => e.date === date);
    const sum = (key: keyof Totals) =>
      list.reduce((s, e) => s + amount(e, key), 0);
    const meals = { breakfast: 0, lunch: 0, dinner: 0, other: 0 };
    for (const e of list) meals[e.meal ?? 'other'] += amount(e, 'kcal');
    return {
      date,
      weekday: WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()],
      logged: list.length > 0,
      kcal: round(sum('kcal')),
      protein: round1(sum('protein')),
      fat: round1(sum('fat')),
      carbs: round1(sum('carbs')),
      meals: {
        breakfast: round(meals.breakfast),
        lunch: round(meals.lunch),
        dinner: round(meals.dinner),
        other: round(meals.other),
      },
      foods: list.map(
        (e) => `${e.name} ${e.grams} г — ${round(amount(e, 'kcal'))} ккал`,
      ),
    };
  });

  const logged = days.filter((d) => d.logged);
  const avg = (key: keyof Totals) =>
    logged.length ? logged.reduce((s, d) => s + d[key], 0) / logged.length : 0;
  const goal = input.goal;

  const foods = new Map<
    string,
    { name: string; times: number; kcal: number }
  >();
  for (const e of input.entries) {
    if (e.date < from || e.date > input.to) continue;
    const key = e.name.trim().toLowerCase();
    const cur = foods.get(key) ?? { name: e.name.trim(), times: 0, kcal: 0 };
    cur.times += 1;
    cur.kcal += amount(e, 'kcal');
    foods.set(key, cur);
  }

  const weights = input.weights
    .filter((w) => w.date >= from && w.date <= input.to)
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    from,
    to: input.to,
    goal,
    loggedDays: logged.length,
    average: {
      kcal: round(avg('kcal')),
      protein: round1(avg('protein')),
      fat: round1(avg('fat')),
      carbs: round1(avg('carbs')),
    },
    counts: goal
      ? {
          proteinLow: logged.filter((d) => d.protein < goal.protein * 0.8)
            .length,
          kcalOver: logged.filter((d) => d.kcal > goal.kcal * 1.1).length,
          kcalUnder: logged.filter((d) => d.kcal < goal.kcal * 0.75).length,
        }
      : null,
    weight:
      weights.length >= 2
        ? {
            first: weights[0].kg,
            last: weights[weights.length - 1].kg,
            change: round1(weights[weights.length - 1].kg - weights[0].kg),
          }
        : null,
    topFoods: [...foods.values()]
      .sort((a, b) => b.kcal - a.kcal)
      .slice(0, 8)
      .map((f) => ({ ...f, kcal: round(f.kcal) })),
    days,
  };
}

/** Ответ ИИ после проверки. */
export interface WeekReviewResult {
  summary: string;
  good: string[];
  improve: string[];
  /** Дни, которые выбились, с пояснением; только из этой недели */
  days: { date: string; note: string }[];
}

const text = (v: unknown, max = 400) =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';
const list = (v: unknown, max: number) =>
  (Array.isArray(v) ? v : [])
    .map((x) => text(x))
    .filter(Boolean)
    .slice(0, max);

/** Разобрать ответ агента; без итога — ошибка (разбор не удался). */
export function normalizeWeekReview(
  reply: Record<string, unknown>,
  summary: WeekSummary,
): WeekReviewResult {
  const result: WeekReviewResult = {
    summary: text(reply.summary, 600),
    good: list(reply.good, 4),
    improve: list(reply.improve, 4),
    days: (Array.isArray(reply.days) ? reply.days : [])
      .map((d: unknown) => {
        const o = (d ?? {}) as Record<string, unknown>;
        return { date: text(o.date, 10), note: text(o.note, 300) };
      })
      .filter(
        (d) =>
          d.note && summary.days.some((x) => x.date === d.date && x.logged),
      )
      .slice(0, 3),
  };
  if (!result.summary) throw new Error('AI reply has no summary');
  return result;
}
