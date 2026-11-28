import { Injectable, Logger } from '@nestjs/common';

/** Продукт по штрихкоду, состав на 100 г. */
export interface BarcodeProduct {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  portion: number | null;
}

/** Ответ Open Food Facts: продукт без КБЖУ, но с названием — тоже польза. */
export type OffLookup =
  | { found: true; product: BarcodeProduct }
  | { found: false; name: string | null };

export const OPEN_FOOD_FACTS = Symbol('OPEN_FOOD_FACTS');

export interface FoodFactsSource {
  lookup(code: string): Promise<OffLookup>;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

/**
 * `product` из Open Food Facts → наш продукт. Ккал: energy-kcal_100g, а если
 * есть только кДж — делим на 4,184. Нет ккал — не годится (вернём только имя).
 */
export function fromOpenFoodFacts(product: unknown): OffLookup {
  if (!product || typeof product !== 'object')
    return { found: false, name: null };
  const p = product as Record<string, unknown>;
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const rawName =
    [p.product_name_ru, p.product_name, p.generic_name_ru, p.generic_name]
      .map((v) => (typeof v === 'string' ? v.trim() : ''))
      .find(Boolean) ?? '';
  const brand =
    typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : '';
  // «Coca Cola» и бренд «COCA-COLA SERVICES SA/NV» — бренд уже в названии.
  const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const brandWord = brand.split(/\s+/)[0] ?? '';
  const hasBrand = !brandWord || letters(rawName).includes(letters(brandWord));
  const name =
    (rawName && brand && !hasBrand
      ? `${rawName}, ${brand}`
      : rawName || brand
    ).slice(0, 120) || null;

  const kj = num(n['energy-kj_100g']) ?? num(n.energy_100g);
  const kcal = num(n['energy-kcal_100g']) ?? (kj !== null ? kj / 4.184 : null);
  if (!name || kcal === null || kcal < 0 || kcal > 950)
    return { found: false, name };
  const macro = (key: string) => {
    const v = num(n[key]);
    return v === null ? 0 : Math.min(100, Math.max(0, round1(v)));
  };
  const portion = num(p.serving_quantity);
  return {
    found: true,
    product: {
      name,
      kcal: round1(kcal),
      protein: macro('proteins_100g'),
      fat: macro('fat_100g'),
      carbs: macro('carbohydrates_100g'),
      portion:
        portion !== null && portion > 0 && portion <= 5000
          ? Math.round(portion)
          : null,
    },
  };
}

/** Open Food Facts по HTTP: бесплатная открытая база, без ключа. */
@Injectable()
export class OpenFoodFactsClient implements FoodFactsSource {
  private readonly logger = new Logger(OpenFoodFactsClient.name);

  async lookup(code: string): Promise<OffLookup> {
    const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ru,generic_name,generic_name_ru,brands,serving_quantity,nutriments`;
    try {
      const res = await fetch(url, {
        // OFF просит представляться; контакт не передаём — это приватные данные.
        headers: { 'User-Agent': 'TrainingJournal/1.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return { found: false, name: null };
      const body = (await res.json()) as { status?: number; product?: unknown };
      return body.status === 1
        ? fromOpenFoodFacts(body.product)
        : { found: false, name: null };
    } catch (e) {
      this.logger.warn(
        `Open Food Facts ${code}: ${e instanceof Error ? e.message : String(e)}`,
      );
      return { found: false, name: null };
    }
  }
}
