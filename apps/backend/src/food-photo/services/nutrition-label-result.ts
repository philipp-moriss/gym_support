import type { Per100 } from './product-check-result';

/** Таблица с этикетки, пересчитанная на 100 г. */
export interface NutritionLabelResult {
  name: string;
  /** Состав на 100 г; null — таблицу не прочитали. */
  per100: Per100 | null;
  /** На сколько были даны цифры на этикетке: 100 — уже на 100 г. */
  basis: number | null;
  /**
   * Порция для «1 шт»: порция с этикетки, иначе вся упаковка (банка 330 мл).
   */
  portion: number | null;
  /** Что прочитано: «Chất đạm 3,2 g → белки 3,2 г» — для проверки. */
  read: string[];
  note: string;
}

const MAX_READ = 6;

const num = (v: unknown) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? n : null;
};
const round1 = (n: number) => Math.round(n * 10) / 10;
const text = (v: unknown, max: number) =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';

/**
 * Ответ модели → состав на 100 г. Цифры на порцию пересчитываются; ккал,
 * которые не сходятся с БЖУ больше чем на треть, — считаются по БЖУ
 * (модель чаще путает кДж, чем граммы). Невозможное — null, человек введёт
 * сам.
 */
export function normalizeNutritionLabel(
  reply: Record<string, unknown>,
): NutritionLabelResult {
  const basisRaw = num(reply.basis);
  const basis =
    basisRaw !== null && basisRaw > 0 && basisRaw <= 5000 ? basisRaw : null;
  const grams = (v: unknown) => {
    const n = num(v);
    return n !== null && n > 0 && n <= 5000 ? Math.round(n) : null;
  };
  // Порция с этикетки; цифры даны на порцию — это она; иначе вся упаковка.
  const portion =
    grams(reply.serving) ??
    (basis !== null && basis !== 100 ? grams(basis) : null) ??
    grams(reply.package ?? reply.portion);
  const base = {
    name: text(reply.name, 120),
    basis,
    portion,
    read: (Array.isArray(reply.read) ? reply.read : [])
      .map((r) => text(r, 120))
      .filter(Boolean)
      .slice(0, MAX_READ),
    note: text(reply.note, 300),
  };
  if (base.name) base.name = base.name[0].toUpperCase() + base.name.slice(1);

  const raw = [reply.protein, reply.fat, reply.carbs].map(num);
  if (basis === null || raw.some((n) => n === null || n < 0))
    return { ...base, per100: null };
  const k = 100 / basis;
  const [protein, fat, carbs] = raw.map((n) => n! * k);
  if ([protein, fat, carbs].some((n) => n > 100) || protein + fat + carbs > 105)
    return { ...base, per100: null };
  const byMacros = 4 * protein + 9 * fat + 4 * carbs;
  const kcalRaw = num(reply.kcal);
  let kcal = kcalRaw === null ? byMacros : kcalRaw * k;
  if (kcal < 0 || kcal > 950) kcal = byMacros;
  // Сильно не сходится с БЖУ — скорее всего кДж или не та строка.
  if (byMacros > 20 && Math.abs(kcal - byMacros) > byMacros / 3)
    kcal = byMacros;
  return {
    ...base,
    per100: {
      kcal: Math.round(kcal),
      protein: round1(protein),
      fat: round1(fat),
      carbs: round1(carbs),
    },
  };
}
