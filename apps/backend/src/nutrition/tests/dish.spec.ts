import { dishPer100 } from '../services/dish';

describe('dishPer100', () => {
  const rice = { grams: 100, kcal: 350, protein: 7, fat: 1, carbs: 78 };
  const oil = { grams: 10, kcal: 900, protein: 0, fat: 100, carbs: 0 };

  it('without cooked weight — per sum of ingredients', () => {
    // (350 + 90) ккал на 110 г.
    expect(dishPer100([rice, oil], null)).toEqual({
      kcal: 400,
      protein: 6.4,
      fat: 10,
      carbs: 70.9,
    });
  });

  it('rice soaked up water: 110 g raw → 300 g cooked, fewer kcal per 100 g', () => {
    expect(dishPer100([rice, oil], 300)).toEqual({
      kcal: 146.7,
      protein: 2.3,
      fat: 3.7,
      carbs: 26,
    });
  });
});
