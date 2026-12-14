import type { FoodEntry } from '../entities/food-entry.entity';
import { buildWeekSummary, normalizeWeekReview } from '../services/week-review';

const entry = (
  date: string,
  name: string,
  grams: number,
  per100: { kcal: number; protein: number; fat?: number; carbs?: number },
  meal: FoodEntry['meal'] = 'lunch',
) =>
  ({
    date,
    name,
    grams,
    meal,
    kcal: per100.kcal,
    protein: per100.protein,
    fat: per100.fat ?? 0,
    carbs: per100.carbs ?? 0,
  }) as FoodEntry;

const goal = { kcal: 2000, protein: 120, fat: 70, carbs: 200, aim: 'lose' };

describe('buildWeekSummary', () => {
  const entries = [
    // 7 дек — пн… 13 дек — вс; 9 и 11 дек без записей.
    entry('2026-12-07', 'Курица', 500, { kcal: 165, protein: 31 }),
    entry('2026-12-08', 'Пицца', 900, { kcal: 270, protein: 11 }, 'dinner'),
    entry('2026-12-10', 'Овсянка', 200, { kcal: 350, protein: 12 }, null),
    entry('2026-12-12', 'Курица', 400, { kcal: 165, protein: 31 }),
    entry('2026-12-13', 'Курица', 400, { kcal: 165, protein: 31 }),
    // Вне недели — не считается.
    entry('2026-12-06', 'Торт', 500, { kcal: 400, protein: 5 }),
  ];
  const s = buildWeekSummary({
    to: '2026-12-13',
    entries,
    goal,
    weights: [
      { date: '2026-12-13', kg: 80.4 },
      { date: '2026-12-07', kg: 81 },
      { date: '2026-12-01', kg: 90 },
    ],
  });

  it('takes 7 days ending on `to`, marks days without entries', () => {
    expect(s.from).toBe('2026-12-07');
    expect(s.days.map((d) => d.weekday)).toEqual([
      'пн',
      'вт',
      'ср',
      'чт',
      'пт',
      'сб',
      'вс',
    ]);
    expect(s.days.map((d) => d.logged)).toEqual([
      true,
      true,
      false,
      true,
      false,
      true,
      true,
    ]);
    expect(s.loggedDays).toBe(5);
  });

  it('totals per day and per meal; entries without a meal go to `other`', () => {
    expect(s.days[1]).toMatchObject({
      kcal: 2430,
      protein: 99,
      meals: { breakfast: 0, lunch: 0, dinner: 2430, other: 0 },
      foods: ['Пицца 900 г — 2430 ккал'],
    });
    expect(s.days[3].meals.other).toBe(700);
  });

  it('averages over logged days and counts days against the goal', () => {
    // (825 + 2430 + 700 + 660 + 660) / 5
    expect(s.average.kcal).toBe(1055);
    expect(s.counts).toEqual({ proteinLow: 1, kcalOver: 1, kcalUnder: 4 });
  });

  it('weight change within the week only; top foods by kcal', () => {
    expect(s.weight).toEqual({ first: 81, last: 80.4, change: -0.6 });
    expect(s.topFoods[0]).toEqual({ name: 'Пицца', times: 1, kcal: 2430 });
    expect(s.topFoods[1]).toEqual({ name: 'Курица', times: 3, kcal: 2145 });
    expect(s.topFoods.some((f) => f.name === 'Торт')).toBe(false);
  });

  it('without a goal — no counts', () => {
    const noGoal = buildWeekSummary({
      to: '2026-12-13',
      entries,
      goal: null,
      weights: [],
    });
    expect(noGoal.counts).toBeNull();
    expect(noGoal.weight).toBeNull();
  });
});

describe('normalizeWeekReview', () => {
  const summary = buildWeekSummary({
    to: '2026-12-13',
    entries: [entry('2026-12-08', 'Пицца', 800, { kcal: 270, protein: 11 })],
    goal,
    weights: [],
  });

  it('keeps text, trims lists, drops days outside the week or without entries', () => {
    expect(
      normalizeWeekReview(
        {
          summary: '  Неделя ровная.  ',
          good: ['Белок', '', 5, 'a', 'b', 'c', 'd'],
          improve: 'не массив',
          days: [
            { date: '2026-12-08', note: 'Пицца на ужин' },
            { date: '2026-12-09', note: 'День без записей' },
            { date: '2026-11-01', note: 'Не эта неделя' },
            { date: '2026-12-08' },
          ],
        },
        summary,
      ),
    ).toEqual({
      summary: 'Неделя ровная.',
      good: ['Белок', 'a', 'b', 'c'],
      improve: [],
      days: [{ date: '2026-12-08', note: 'Пицца на ужин' }],
    });
  });

  it('no summary — error', () => {
    expect(() => normalizeWeekReview({ good: ['x'] }, summary)).toThrow();
  });
});
