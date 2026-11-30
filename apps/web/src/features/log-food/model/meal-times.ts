import type { MealTimes } from '@/entities/food'

/** Порядок верный: завтрак раньше обеда, обед раньше ужина. */
export const mealTimesOk = (t: MealTimes) =>
  t.breakfast < t.lunch && t.lunch < t.dinner
