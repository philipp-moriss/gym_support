/** Состав на 100 г, если его видно или можно оценить. */
export interface Per100 {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** Продукт с фото: оценка 1–5, главное, плюсы и минусы. */
export interface CheckedProduct {
  name: string;
  score: number;
  verdict: string;
  pros: string[];
  cons: string[];
  per100: Per100 | null;
}

export interface ProductCheckResult {
  title: string;
  products: CheckedProduct[];
  /** Индекс лучшего, если продуктов больше одного */
  best: number | null;
  /** Ответ на заметку-вопрос человека */
  answer: string;
  note: string;
}

const MAX_PRODUCTS = 6;
const MAX_POINTS = 4;

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? n : null;
};
const round1 = (n: number) => Math.round(n * 10) / 10;
const text = (v: unknown, max: number) =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';
const points = (v: unknown) =>
  (Array.isArray(v) ? v : [])
    .map((p) => text(p, 120))
    .filter(Boolean)
    .slice(0, MAX_POINTS);

/** Состав на 100 г или null, если числа невозможные. */
function per100(raw: unknown): Per100 | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const [protein, fat, carbs] = [num(r.protein), num(r.fat), num(r.carbs)];
  if ([protein, fat, carbs].some((n) => n === null || n < 0 || n > 100))
    return null;
  const byMacros = 4 * protein! + 9 * fat! + 4 * carbs!;
  let kcal = num(r.kcal);
  if (kcal === null || kcal < 0 || kcal > 950) kcal = byMacros;
  if (kcal > 950) return null;
  return {
    kcal: Math.round(kcal),
    protein: round1(protein!),
    fat: round1(fat!),
    carbs: round1(carbs!),
  };
}

function product(raw: unknown): CheckedProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = text(r.name, 120);
  const score = num(r.score);
  if (!name || score === null) return null;
  return {
    name: name[0].toUpperCase() + name.slice(1),
    score: Math.min(5, Math.max(1, Math.round(score))),
    verdict: text(r.verdict, 200),
    pros: points(r.pros),
    cons: points(r.cons),
    per100: per100(r.per100),
  };
}

/**
 * Ответ модели → разбор для экрана. Продукты без названия или оценки
 * отбрасываются; лучший — только если продуктов несколько и индекс
 * указывает на оставшийся.
 */
export function normalizeProductCheck(
  reply: Record<string, unknown>,
): ProductCheckResult {
  const raw = Array.isArray(reply.products) ? reply.products : [];
  const kept = raw.map((p, i) => ({ p: product(p), i }));
  const products = kept
    .filter((k): k is { p: CheckedProduct; i: number } => k.p !== null)
    .slice(0, MAX_PRODUCTS);
  const bestRaw = num(reply.best);
  const best =
    products.length > 1 && bestRaw !== null
      ? products.findIndex((k) => k.i === bestRaw)
      : -1;
  return {
    title: text(reply.title, 120),
    products: products.map((k) => k.p),
    best: best >= 0 ? best : null,
    answer: text(reply.answer, 600),
    note: text(reply.note, 300),
  };
}
