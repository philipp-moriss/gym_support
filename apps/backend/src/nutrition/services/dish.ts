import type { DishIngredient } from '../entities/food-product.entity';

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Состав блюда на 100 г: сумма ингредиентов (граммы × состав на 100 г),
 * делённая на вес готового блюда. Без веса готового — на сумму граммов:
 * суп уварился — калорий на 100 г больше, макароны набрали воды — меньше.
 */
export function dishPer100(
  ingredients: Pick<
    DishIngredient,
    'grams' | 'kcal' | 'protein' | 'fat' | 'carbs'
  >[],
  cookedGrams: number | null,
) {
  const raw = ingredients.reduce((s, i) => s + i.grams, 0);
  const weight = cookedGrams ?? raw;
  const total = (k: 'kcal' | 'protein' | 'fat' | 'carbs') =>
    ingredients.reduce((s, i) => s + (i.grams * i[k]) / 100, 0);
  return {
    kcal: round1((total('kcal') / weight) * 100),
    protein: round1((total('protein') / weight) * 100),
    fat: round1((total('fat') / weight) * 100),
    carbs: round1((total('carbs') / weight) * 100),
  };
}
