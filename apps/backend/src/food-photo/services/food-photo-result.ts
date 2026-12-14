/** Блюдо с фото: граммы на фото и состав на 100 г — как запись питания. */
export interface PhotoFood {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface FoodPhotoResult {
  title: string;
  items: PhotoFood[];
  note: string;
  /** Сколько позиций отброшено проверкой. */
  dropped: number;
}

const MAX_ITEMS = 12;

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? n : null;
};
const round1 = (n: number) => Math.round(n * 10) / 10;
const text = (v: unknown, max: number) =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';

/**
 * Позиция из ответа модели или null, если числа невозможные. ккал не
 * сходятся с БЖУ больше чем на четверть — считаем их по БЖУ: модель чаще
 * ошибается в сумме, чем в составе.
 */
function item(raw: unknown): PhotoFood | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = text(r.name, 120);
  const grams = num(r.grams);
  const protein = num(r.protein);
  const fat = num(r.fat);
  const carbs = num(r.carbs);
  let kcal = num(r.kcal);
  if (!name || grams === null || grams < 1 || grams > 5000) return null;
  if ([protein, fat, carbs].some((n) => n === null || n < 0 || n > 100))
    return null;
  const byMacros = 4 * protein! + 9 * fat! + 4 * carbs!;
  if (kcal === null || kcal < 0 || kcal > 950) kcal = byMacros;
  else if (Math.abs(kcal - byMacros) > Math.max(30, byMacros * 0.25))
    kcal = byMacros;
  if (kcal > 950) return null;
  return {
    name: name[0].toUpperCase() + name.slice(1),
    grams: Math.round(grams),
    kcal: round1(kcal),
    protein: round1(protein!),
    fat: round1(fat!),
    carbs: round1(carbs!),
  };
}

/** Ответ модели → блюда для карточки. Ничего не сохраняет. */
export function normalizeFoodPhoto(
  reply: Record<string, unknown>,
): FoodPhotoResult {
  const raw = Array.isArray(reply.items) ? reply.items : [];
  const items = raw
    .map(item)
    .filter((i): i is PhotoFood => i !== null)
    .slice(0, MAX_ITEMS);
  return {
    title: text(reply.title, 120),
    items,
    note: text(reply.note, 300),
    dropped: raw.length - items.length,
  };
}
