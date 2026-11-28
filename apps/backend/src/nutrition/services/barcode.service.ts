import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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
export class BarcodeService {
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
}
