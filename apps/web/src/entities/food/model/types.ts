/** ккал и БЖУ: у продукта — на 100 г, у итогов — сколько съедено. */
export interface Macros {
  kcal: number
  protein: number
  fat: number
  carbs: number
}

export type MealKind = 'breakfast' | 'lunch' | 'dinner'

/** Начало приёмов, минуты от полуночи. До завтрака (ночью) — ещё ужин. */
export type MealTimes = Record<MealKind, number>

/** `/nutrition/settings`: личные настройки питания. */
export interface NutritionSettings {
  mealTimes: MealTimes
}

/** Запись «что съел»: состав на 100 г и граммы. */
export interface FoodEntry extends Macros {
  id: string
  createdAt: string
  date: string
  name: string
  grams: number
  /** null — старая запись: приём по времени записи */
  meal?: MealKind | null
}

export type FoodEntryInput = Macros & {
  date: string
  name: string
  grams: number
  meal: MealKind
}

/** Ингредиент блюда: сколько граммов положили и состав на 100 г. */
export interface DishIngredient extends Macros {
  name: string
  grams: number
}

/** Свой продукт (на 100 г). С ингредиентами — блюдо из конструктора. */
export interface OwnProduct extends Macros {
  id: string
  name: string
  /** Из чего блюдо; null — продукт с этикетки */
  ingredients?: DishIngredient[] | null
  /** Вес готового блюда, г; null — сумма ингредиентов */
  cookedGrams?: number | null
}

export interface RecentFood extends Macros {
  name: string
  grams: number
  times: number
}

export interface BaseFood extends Macros {
  name: string
  portion: number | null
}

/** Ответ `/nutrition/foods`: из чего выбирать при вводе. */
export interface Foods {
  own: OwnProduct[]
  recent: RecentFood[]
  base: BaseFood[]
}

export type FoodSource = 'recent' | 'own' | 'base' | 'barcode'

/** Вариант в подсказках: состав на 100 г и граммы по умолчанию. */
export interface FoodOption extends Macros {
  name: string
  source: FoodSource
  /** Сколько грамм подставить: в прошлый раз или одна порция. */
  grams: number | null
  /** Вес одной штуки/порции, если известен. */
  portion: number | null
  /** Своё блюдо из конструктора — его можно поправить */
  dish?: OwnProduct
}

/** `/nutrition/stats`: итоги по дням за всё время, старые сверху. */
export interface FoodStats {
  entries: number
  days: { date: string; grams: number; kcal: number; protein: number }[]
}

export interface DayTotal extends Macros {
  date: string
}

export interface NutritionGoal extends Macros {
  /** Анкета калькулятора; `null` — цель задана вручную. */
  profile: NutritionProfile | null
}

export type Sex = 'male' | 'female'
export type Activity = 'sedentary' | 'light' | 'moderate' | 'high' | 'extreme'
export type Aim = 'lose' | 'keep' | 'gain'

/** Анкета калькулятора, хранится вместе с целью. */
export interface NutritionProfile {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  activity: Activity
  aim: Aim
}

/** Взвешивание: одна запись на день. */
export interface BodyWeight {
  date: string
  kg: number
}
