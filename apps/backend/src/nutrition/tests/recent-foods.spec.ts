import type { FoodEntry } from '../entities/food-entry.entity';
import { recentFoods } from '../services/nutrition.service';

const entry = (name: string, grams: number, kcal = 100): FoodEntry =>
  ({ name, grams, kcal, protein: 1, fat: 1, carbs: 1 }) as FoodEntry;

describe('recentFoods', () => {
  it('one item per name, values and grams from the latest entry', () => {
    // Новые сверху: последний раз гречки было 150 г.
    const foods = recentFoods([
      entry('Гречка отварная', 150, 110),
      entry('Банан', 120),
      entry('гречка отварная', 250, 105),
    ]);
    expect(foods).toHaveLength(2);
    expect(foods[0]).toMatchObject({
      name: 'Гречка отварная',
      grams: 150,
      kcal: 110,
      times: 2,
    });
  });

  it('sorts by frequency, then by recency', () => {
    const foods = recentFoods([
      entry('Кофе', 250),
      entry('Яйцо', 55),
      entry('Творог', 180),
      entry('Яйцо', 55),
    ]);
    expect(foods.map((f) => f.name)).toEqual(['Яйцо', 'Кофе', 'Творог']);
  });
});
