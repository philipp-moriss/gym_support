import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { CatalogFields, CatalogItem, ExerciseCatalog } from '../../shared';
import { CatalogExercise } from '../entities/catalog-exercise.entity';
import { MUSCLES, UNITS, type Muscle, type Unit } from '../program.types';

/** Проверка и уборка полей записи каталога: из админки приходят строки. */
export function normalizeCatalog(f: CatalogFields): CatalogFields {
  if (!(MUSCLES as readonly string[]).includes(f.muscle))
    throw new BadRequestException(`Неизвестная мышца: ${f.muscle}`);
  if (!(UNITS as readonly string[]).includes(f.unit))
    throw new BadRequestException(`Неизвестная единица: ${f.unit}`);
  if (f.repsMax < f.repsMin)
    throw new BadRequestException('Верх диапазона меньше низа');
  const clean = (list: string[]) => list.map((t) => t.trim()).filter(Boolean);
  const name = f.name.trim();
  return {
    ...f,
    name,
    short: f.short.trim() || name,
    aliases: clean(f.aliases),
    tips: clean(f.tips),
    howTo: clean(f.howTo),
    step: f.weighted ? f.step || 2.5 : 0,
  };
}

/**
 * DTO приходит с явными `undefined` у пропущенных полей (поля класса при ES2022+):
 * без чистки они затирают значения по умолчанию и текущие.
 */
const defined = <T extends object>(o: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined),
  ) as Partial<T>;

const DEFAULTS: Omit<CatalogFields, 'name' | 'muscle' | 'unit'> = {
  short: '',
  aliases: [],
  perSide: false,
  weighted: false,
  step: 0,
  targetSets: 3,
  repsMin: 12,
  repsMax: 15,
  tips: [],
  images: [],
  howTo: [],
  hidden: false,
  position: 0,
};

const fieldsOf = (e: CatalogExercise): CatalogFields => ({
  name: e.name,
  short: e.short,
  aliases: e.aliases,
  muscle: e.muscle,
  unit: e.unit,
  perSide: e.perSide,
  weighted: e.weighted,
  step: e.step,
  targetSets: e.targetSets,
  repsMin: e.repsMin,
  repsMax: e.repsMax,
  tips: e.tips,
  images: e.images,
  howTo: e.howTo,
  hidden: e.hidden,
  position: e.position,
});

/** Каталог упражнений: видимое — пользователям, всё и правка — админке. */
@Injectable()
export class CatalogService implements ExerciseCatalog {
  constructor(
    @InjectRepository(CatalogExercise)
    private repo: Repository<CatalogExercise>,
  ) {}

  /** Видимые записи по мышцам и порядку. */
  listVisible(): Promise<CatalogExercise[]> {
    return this.repo.find({
      where: { hidden: false },
      order: { muscle: 'ASC', position: 'ASC', name: 'ASC' },
    });
  }

  listAll(): Promise<CatalogItem[]> {
    return this.repo.find({
      order: { muscle: 'ASC', position: 'ASC', name: 'ASC' },
    });
  }

  async create(
    fields: Partial<CatalogFields> &
      Pick<CatalogFields, 'name' | 'muscle' | 'unit'>,
  ): Promise<CatalogItem> {
    const clean = normalizeCatalog({
      ...DEFAULTS,
      ...defined(fields),
    } as CatalogFields);
    return this.repo.save(
      this.repo.create({
        ...clean,
        muscle: clean.muscle as Muscle,
        unit: clean.unit as Unit,
        slug: null,
      }),
    );
  }

  async update(
    id: string,
    patch: Partial<CatalogFields>,
  ): Promise<CatalogItem> {
    const row = await this.repo.findOneBy({ id });
    if (!row) throw new NotFoundException('Упражнение каталога не найдено');
    const clean = normalizeCatalog({ ...fieldsOf(row), ...defined(patch) });
    Object.assign(row, clean, {
      muscle: clean.muscle as Muscle,
      unit: clean.unit as Unit,
    });
    return this.repo.save(row);
  }
}
