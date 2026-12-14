import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository, type FindOptionsWhere } from 'typeorm';
import type {
  BarcodeFields,
  BarcodeItem,
  BarcodePage,
  BarcodeQuery,
  Barcodes,
} from '../../shared';
import type { BarcodeProductDto } from '../dto/nutrition.dto';
import { FoodBarcode } from '../entities/food-barcode.entity';
import { OPEN_FOOD_FACTS, type FoodFactsSource } from './open-food-facts';

const CODE = /^\d{8,14}$/;
/** Чего нет в Open Food Facts — не спрашиваем снова 10 минут. */
const MISS_TTL_MS = 10 * 60_000;

const view = ({
  code,
  name,
  kcal,
  protein,
  fat,
  carbs,
  portion,
  source,
}: FoodBarcode) => ({ code, name, kcal, protein, fat, carbs, portion, source });

/**
 * Продукт по штрихкоду: своя база → Open Food Facts (найденное сохраняем) →
 * не нашли: `{ product: null, name }` — человек вносит состав с этикетки.
 */
@Injectable()
export class BarcodeService implements Barcodes {
  private misses = new Map<string, { until: number; name: string | null }>();

  constructor(
    @InjectRepository(FoodBarcode) private barcodes: Repository<FoodBarcode>,
    @Inject(OPEN_FOOD_FACTS) private source: FoodFactsSource,
  ) {}

  async lookup(code: string) {
    if (!CODE.test(code))
      throw new BadRequestException('Штрихкод — от 8 до 14 цифр');
    const known = await this.barcodes.findOneBy({ code });
    if (known) return { product: view(known), name: known.name };

    const miss = this.misses.get(code);
    if (miss && miss.until > Date.now())
      return { product: null, name: miss.name };

    const found = await this.source.lookup(code);
    if (!found.found) {
      this.misses.set(code, {
        until: Date.now() + MISS_TTL_MS,
        name: found.name,
      });
      return { product: null, name: found.name };
    }
    const saved = await this.barcodes.save(
      this.barcodes.create({
        code,
        ...found.product,
        source: 'off',
        addedBy: null,
      }),
    );
    return { product: view(saved), name: saved.name };
  }

  /**
   * Состав с этикетки для кода, которого нет нигде. Уже есть — отдаём
   * существующий: чужую запись не переписываем.
   */
  async contribute(userId: string, dto: BarcodeProductDto) {
    if (!CODE.test(dto.code))
      throw new BadRequestException('Штрихкод — от 8 до 14 цифр');
    const known = await this.barcodes.findOneBy({ code: dto.code });
    if (known) return { product: view(known) };
    const round1 = (n: number) => Math.round(n * 10) / 10;
    const saved = await this.barcodes.save(
      this.barcodes.create({
        code: dto.code,
        name: dto.name.trim(),
        kcal: round1(dto.kcal),
        protein: round1(dto.protein),
        fat: round1(dto.fat),
        carbs: round1(dto.carbs),
        portion: dto.portion ?? null,
        source: 'user',
        addedBy: userId,
      }),
    );
    this.misses.delete(dto.code);
    return { product: view(saved) };
  }

  // ── Админка: просмотр и модерация общей базы (без автора) ──

  async list(query: BarcodeQuery): Promise<BarcodePage> {
    const q = query.q?.trim() ?? '';
    // Спецсимволы LIKE экранируем: ищем строку как есть.
    const like = q.replace(/[\\%_]/g, (c) => `\\${c}`);
    const search: FindOptionsWhere<FoodBarcode> = !q
      ? {}
      : /^\d+$/.test(q)
        ? { code: ILike(`${like}%`) }
        : { name: ILike(`%${like}%`) };
    const [items, total, off, user] = await Promise.all([
      this.barcodes.find({
        where: { ...search, ...(query.source && { source: query.source }) },
        order: { updatedAt: 'DESC', code: 'ASC' },
        skip: query.offset,
        take: query.limit,
      }),
      this.barcodes.countBy({
        ...search,
        ...(query.source && { source: query.source }),
      }),
      this.barcodes.countBy({ ...search, source: 'off' }),
      this.barcodes.countBy({ ...search, source: 'user' }),
    ]);
    return {
      items: items.map(adminView),
      total,
      counts: { all: off + user, off, user },
    };
  }

  async update(code: string, patch: Partial<BarcodeFields>) {
    const row = await this.barcodes.findOneBy({ code });
    if (!row) throw new NotFoundException('Штрихкода нет в базе');
    const round1 = (n: number) => Math.round(n * 10) / 10;
    if (patch.name !== undefined) row.name = patch.name.trim();
    for (const key of ['kcal', 'protein', 'fat', 'carbs'] as const)
      if (patch[key] !== undefined) row[key] = round1(patch[key]);
    if (patch.portion !== undefined) row.portion = patch.portion;
    return adminView(await this.barcodes.save(row));
  }

  async remove(code: string) {
    const res = await this.barcodes.delete({ code });
    if (!res.affected) throw new NotFoundException('Штрихкода нет в базе');
    // Следующий скан снова спросит Open Food Facts, а не вспомнит промах.
    this.misses.delete(code);
  }
}

/** Для админки: всё, кроме автора. */
const adminView = (b: FoodBarcode): BarcodeItem => ({
  code: b.code,
  name: b.name,
  kcal: b.kcal,
  protein: b.protein,
  fat: b.fat,
  carbs: b.carbs,
  portion: b.portion,
  source: b.source,
  createdAt: b.createdAt,
  updatedAt: b.updatedAt,
});
