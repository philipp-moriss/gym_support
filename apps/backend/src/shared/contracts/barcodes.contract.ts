/**
 * Общая база штрихкодов для админки: просмотр, правка ошибок, удаление.
 * Автора (`addedBy`) админка не видит — только откуда запись.
 */
export type BarcodeSource = 'off' | 'user';

export interface BarcodeFields {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  portion: number | null;
}

export interface BarcodeItem extends BarcodeFields {
  code: string;
  source: BarcodeSource;
  createdAt: Date;
  updatedAt: Date;
}

export interface BarcodeQuery {
  /** Цифры — по началу кода; иначе — по названию */
  q?: string;
  source?: BarcodeSource;
  offset: number;
  limit: number;
}

export interface BarcodePage {
  items: BarcodeItem[];
  /** Сколько подходит под поиск и фильтр */
  total: number;
  /** Сколько всего по источникам — для чипов фильтра (с учётом поиска) */
  counts: { all: number; off: number; user: number };
}

export const BARCODES = Symbol('BARCODES');

export interface Barcodes {
  list(query: BarcodeQuery): Promise<BarcodePage>;
  /** Нет такого кода — 404 */
  update(code: string, patch: Partial<BarcodeFields>): Promise<BarcodeItem>;
  /** Нет такого кода — 404 */
  remove(code: string): Promise<void>;
}
