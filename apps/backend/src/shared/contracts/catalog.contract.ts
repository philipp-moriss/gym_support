/**
 * Каталог упражнений для админки. Типы продублированы (muscle и unit — строки),
 * потому что shared не зависит от модуля `program`; значения проверяет сервис.
 */
export interface CatalogFields {
  name: string;
  short: string;
  aliases: string[];
  muscle: string;
  unit: string;
  perSide: boolean;
  weighted: boolean;
  step: number;
  targetSets: number;
  repsMin: number;
  repsMax: number;
  tips: string[];
  /** Только показываются: пути к фото из стартового каталога. */
  images: string[];
  howTo: string[];
  hidden: boolean;
  position: number;
}

export interface CatalogItem extends CatalogFields {
  id: string;
  slug: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const EXERCISE_CATALOG = Symbol('EXERCISE_CATALOG');

export interface ExerciseCatalog {
  /** Все записи, со скрытыми: для админки. */
  listAll(): Promise<CatalogItem[]>;
  create(
    fields: Partial<CatalogFields> &
      Pick<CatalogFields, 'name' | 'muscle' | 'unit'>,
  ): Promise<CatalogItem>;
  update(id: string, patch: Partial<CatalogFields>): Promise<CatalogItem>;
}
