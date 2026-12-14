import type { FoodOption } from '@/entities/food'

/**
 * Сопоставление блюд с фото с тем, что человек уже ел: ИИ говорит
 * «Ветчина варёная», а у человека есть «Ветчина Клинская» с точным
 * составом. Всё считается на телефоне — в Gemini ничего лишнего не уходит.
 *
 * Два уровня уверенности:
 * - `sure` — все слова короткого названия есть в длинном («Хлеб» и «Хлеб
 *   белый», «Гречка отварная» и «Гречка»): подставляем сразу;
 * - `maybe` — общее только часть значимых слов («Ветчина варёная» и
 *   «Ветчина Клинская»): предлагаем одним тапом, но не подставляем сами.
 * Слова-«жанры» («салат», «суп», «каша») сами по себе не совпадение.
 */
export type MatchLevel = 'sure' | 'maybe'

export interface PhotoMatch {
  option: FoodOption
  level: MatchLevel
}

/** Слова, которые ничего не говорят о продукте. */
const STOP = new Set([
  'с',
  'со',
  'и',
  'в',
  'на',
  'из',
  'без',
  'по',
  'для',
  'кусок',
  'кусочек',
  'ломтик',
  'порция',
  'тарелка',
])

/**
 * Основа слова: первые 5 букв — грубо, но падежи и роды сходятся
 * («ветчины» / «ветчина», «отварная» / «отварной»).
 */
const stem = (w: string) => w.slice(0, Math.min(5, w.length))

export function stems(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/[^a-zа-я0-9]+/)
    .filter((w) => w.length >= 2 && !STOP.has(w))
    .map(stem)
}

/**
 * Общие слова-«жанры»: по ним «Салат оливье» не равен «Салату цезарь».
 * Основы — как после `stem`.
 */
const GENERIC = new Set(
  [
    'салат',
    'суп',
    'каша',
    'соус',
    'бутерброд',
    'сэндвич',
    'напиток',
    'десерт',
    'блюдо',
    'гарнир',
    'запеканка',
    'жареный',
    'вареный',
    'отварной',
    'свежий',
    'домашний',
  ].map(stem),
)

/** Уровень совпадения и сколько значимых слов общих (для выбора лучшего). */
function compare(a: string[], b: string[]) {
  if (!a.length || !b.length) return null
  const shared = a.filter((w) => b.includes(w) && !GENERIC.has(w)).length
  if (!shared) return null
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  const level: MatchLevel = short.every((w) => long.includes(w))
    ? 'sure'
    : 'maybe'
  return { level, shared }
}

/**
 * Лучшее «своё» для названия с фото: только недавнее и свои продукты —
 * справочник и так близок к оценке ИИ. Порядок `options` — приоритет
 * (недавнее раньше своего), уверенное совпадение важнее «может быть».
 */
export function matchPhotoFood(
  name: string,
  options: FoodOption[],
): PhotoMatch | null {
  const a = stems(name)
  let best: (PhotoMatch & { shared: number }) | null = null
  for (const option of options) {
    if (option.source !== 'recent' && option.source !== 'own') continue
    const c = compare(a, stems(option.name))
    if (!c) continue
    // Уверенное важнее; дальше — больше общих слов; дальше — порядок.
    const better =
      !best ||
      (c.level === 'sure' && best.level !== 'sure') ||
      (c.level === best.level && c.shared > best.shared)
    if (better) best = { option, ...c }
  }
  return best && { option: best.option, level: best.level }
}
