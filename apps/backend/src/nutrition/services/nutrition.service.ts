import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  CreateFoodEntryDto,
  DishDto,
  FoodProductDto,
  NutritionGoalDto,
  NutritionSettingsDto,
  UpdateFoodEntryDto,
} from '../dto/nutrition.dto';
import { FoodEntry } from '../entities/food-entry.entity';
import { FoodProduct } from '../entities/food-product.entity';
import { NutritionGoal } from '../entities/nutrition-goal.entity';
import {
  DEFAULT_MEAL_TIMES,
  NutritionSettings,
} from '../entities/nutrition-settings.entity';
import { dishPer100 } from './dish';
import { FOOD_BASE } from './food-base';

/** Сколько записей смотрим, чтобы собрать «недавние». */
const RECENT_SCAN = 500;
const RECENT_LIMIT = 30;
const HISTORY_DAYS = 60;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Поля продукта-блюда: ингредиенты как прислали, состав на 100 г — из них. */
function dishRow(dto: DishDto) {
  const ingredients = dto.ingredients.map((i) => ({
    name: i.name.trim(),
    grams: i.grams,
    kcal: round1(i.kcal),
    protein: round1(i.protein),
    fat: round1(i.fat),
    carbs: round1(i.carbs),
  }));
  const cookedGrams = dto.cookedGrams ?? null;
  const per100 = dishPer100(ingredients, cookedGrams);
  // Вес готового сильно меньше сырого — на 100 г выходит невозможное.
  if (
    per100.kcal > 950 ||
    [per100.protein, per100.fat, per100.carbs].some((n) => n > 100)
  )
    throw new BadRequestException(
      'Слишком мало веса готового блюда для таких ингредиентов — проверь граммы',
    );
  return { ...per100, ingredients, cookedGrams };
}

const entryView = ({ userId: _u, updatedAt: _up, ...rest }: FoodEntry) => rest;
const productView = ({
  userId: _u,
  updatedAt: _up,
  createdAt: _c,
  ...rest
}: FoodProduct) => rest;

export interface RecentFood {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  /** Сколько грамм брал в последний раз — подставляем по умолчанию. */
  grams: number;
  times: number;
}

/**
 * Недавние продукты из записей (новые сверху): по одному на название, состав
 * и граммы — из последней записи. Сортировка — по частоте, потом по свежести.
 */
export function recentFoods(entries: FoodEntry[]): RecentFood[] {
  const byName = new Map<string, RecentFood & { order: number }>();
  entries.forEach((e, order) => {
    const key = e.name.trim().toLowerCase();
    const seen = byName.get(key);
    if (seen) {
      seen.times += 1;
      return;
    }
    byName.set(key, {
      name: e.name,
      kcal: e.kcal,
      protein: e.protein,
      fat: e.fat,
      carbs: e.carbs,
      grams: e.grams,
      times: 1,
      order,
    });
  });
  return [...byName.values()]
    .sort((a, b) => b.times - a.times || a.order - b.order)
    .slice(0, RECENT_LIMIT)
    .map(({ order: _o, ...food }) => food);
}

@Injectable()
export class NutritionService {
  constructor(
    @InjectRepository(FoodEntry) private entries: Repository<FoodEntry>,
    @InjectRepository(FoodProduct) private products: Repository<FoodProduct>,
    @InjectRepository(NutritionGoal) private goals: Repository<NutritionGoal>,
    @InjectRepository(NutritionSettings)
    private settingsRepo: Repository<NutritionSettings>,
  ) {}

  /** Записи за день в порядке, как ел. */
  async day(userId: string, date: string) {
    const rows = await this.entries.find({
      where: { userId, date },
      order: { createdAt: 'ASC' },
    });
    return rows.map(entryView);
  }

  /** История: итоги по дням, новые сверху. */
  async days(userId: string) {
    const rows = await this.entries
      .createQueryBuilder('e')
      .select('e.date::text', 'date')
      .addSelect('SUM(e.grams * e.kcal / 100)', 'kcal')
      .addSelect('SUM(e.grams * e.protein / 100)', 'protein')
      .addSelect('SUM(e.grams * e.fat / 100)', 'fat')
      .addSelect('SUM(e.grams * e.carbs / 100)', 'carbs')
      .where('e.userId = :userId', { userId })
      .groupBy('e.date')
      .orderBy('e.date', 'DESC')
      .limit(HISTORY_DAYS)
      .getRawMany<
        Record<'date' | 'kcal' | 'protein' | 'fat' | 'carbs', string>
      >();
    return rows.map((r) => ({
      date: r.date,
      kcal: Math.round(Number(r.kcal)),
      protein: round1(Number(r.protein)),
      fat: round1(Number(r.fat)),
      carbs: round1(Number(r.carbs)),
    }));
  }

  /**
   * Для наград за еду: итоги по каждому дню за всё время (старые сверху) и
   * сколько всего записей. Сравнения и значки считает клиент.
   */
  async stats(userId: string) {
    const [rows, entries] = await Promise.all([
      this.entries
        .createQueryBuilder('e')
        .select('e.date::text', 'date')
        .addSelect('SUM(e.grams)', 'grams')
        .addSelect('SUM(e.grams * e.kcal / 100)', 'kcal')
        .addSelect('SUM(e.grams * e.protein / 100)', 'protein')
        .where('e.userId = :userId', { userId })
        .groupBy('e.date')
        .orderBy('e.date', 'ASC')
        .getRawMany<Record<'date' | 'grams' | 'kcal' | 'protein', string>>(),
      this.entries.countBy({ userId }),
    ]);
    return {
      entries,
      days: rows.map((r) => ({
        date: r.date,
        grams: Math.round(Number(r.grams)),
        kcal: Math.round(Number(r.kcal)),
        protein: round1(Number(r.protein)),
      })),
    };
  }

  async create(userId: string, dto: CreateFoodEntryDto) {
    const row = this.entries.create({
      userId,
      date: dto.date,
      name: dto.name.trim(),
      meal: dto.meal ?? null,
      grams: dto.grams,
      kcal: round1(dto.kcal),
      protein: round1(dto.protein),
      fat: round1(dto.fat),
      carbs: round1(dto.carbs),
    });
    return entryView(await this.entries.save(row));
  }

  async update(userId: string, id: string, dto: UpdateFoodEntryDto) {
    const cur = await this.entries.findOneBy({ userId, id });
    if (!cur) throw new NotFoundException();
    return entryView(
      await this.entries.save({
        ...cur,
        grams: dto.grams ?? cur.grams,
        date: dto.date ?? cur.date,
        meal: dto.meal !== undefined ? dto.meal : cur.meal,
      }),
    );
  }

  async remove(userId: string, id: string) {
    const { affected } = await this.entries.delete({ userId, id });
    if (!affected) throw new NotFoundException();
  }

  /**
   * Всё, из чего выбирать при вводе: свои продукты, недавние и справочник.
   * Отдаём целиком — поиск идёт на телефоне мгновенно, без запроса на букву.
   */
  async foods(userId: string) {
    const [own, last] = await Promise.all([
      this.products.find({ where: { userId }, order: { name: 'ASC' } }),
      this.entries.find({
        where: { userId },
        order: { createdAt: 'DESC' },
        take: RECENT_SCAN,
      }),
    ]);
    return {
      own: own.map(productView),
      recent: recentFoods(last),
      base: FOOD_BASE,
    };
  }

  async addProduct(userId: string, dto: FoodProductDto) {
    const name = dto.name.trim();
    await this.assertFreeName(userId, name);
    const row = this.products.create({
      userId,
      name,
      kcal: round1(dto.kcal),
      protein: round1(dto.protein),
      fat: round1(dto.fat),
      carbs: round1(dto.carbs),
    });
    return productView(await this.products.save(row));
  }

  /** Поправить свой продукт с этикетки; блюдо правится через `updateDish`. */
  async updateProduct(userId: string, id: string, dto: FoodProductDto) {
    const row = await this.products.findOneBy({ userId, id });
    if (!row || row.ingredients) throw new NotFoundException();
    const name = dto.name.trim();
    await this.assertFreeName(userId, name, id);
    return productView(
      await this.products.save({
        ...row,
        name,
        kcal: round1(dto.kcal),
        protein: round1(dto.protein),
        fat: round1(dto.fat),
        carbs: round1(dto.carbs),
      }),
    );
  }

  /** Блюдо из конструктора: свой продукт с ингредиентами, состав — из них. */
  async addDish(userId: string, dto: DishDto) {
    const name = dto.name.trim();
    await this.assertFreeName(userId, name);
    const row = this.products.create({ userId, ...dishRow(dto), name });
    return productView(await this.products.save(row));
  }

  /** Поправить блюдо: состав пересчитывается, прошлые записи не меняются. */
  async updateDish(userId: string, id: string, dto: DishDto) {
    const row = await this.products.findOneBy({ userId, id });
    if (!row?.ingredients) throw new NotFoundException();
    const name = dto.name.trim();
    await this.assertFreeName(userId, name, id);
    return productView(
      await this.products.save({ ...row, ...dishRow(dto), name }),
    );
  }

  /** Имя своего продукта уникально без учёта регистра. */
  private async assertFreeName(
    userId: string,
    name: string,
    exceptId?: string,
  ) {
    const q = this.products
      .createQueryBuilder('p')
      .where('p.userId = :userId AND lower(p.name) = lower(:name)', {
        userId,
        name,
      });
    if (exceptId) q.andWhere('p.id <> :exceptId', { exceptId });
    if (await q.getExists())
      throw new ConflictException('Такой продукт уже есть');
  }

  async removeProduct(userId: string, id: string) {
    const { affected } = await this.products.delete({ userId, id });
    if (!affected) throw new NotFoundException();
  }

  /** Цель на день; `goal: null`, если не задана. */
  async goal(userId: string) {
    const row = await this.goals.findOneBy({ userId });
    if (!row) return { goal: null };
    const { kcal, protein, fat, carbs, profile } = row;
    return { goal: { kcal, protein, fat, carbs, profile } };
  }

  async setGoal(userId: string, dto: NutritionGoalDto) {
    const cur = await this.goals.findOneBy({ userId });
    const { kcal, protein, fat, carbs, profile }: NutritionGoal =
      await this.goals.save({
        ...(cur ?? this.goals.create({ userId })),
        kcal: dto.kcal,
        protein: dto.protein,
        fat: dto.fat,
        carbs: dto.carbs,
        profile: dto.profile ?? null,
      });
    return { goal: { kcal, protein, fat, carbs, profile } };
  }

  /** Личные настройки; без строки — дефолтное время приёмов. */
  async settings(userId: string) {
    const row = await this.settingsRepo.findOneBy({ userId });
    return { mealTimes: row?.mealTimes ?? DEFAULT_MEAL_TIMES };
  }

  async setSettings(userId: string, dto: NutritionSettingsDto) {
    const { breakfast, lunch, dinner } = dto.mealTimes;
    if (!(breakfast < lunch && lunch < dinner))
      throw new BadRequestException('Завтрак раньше обеда, обед раньше ужина');
    const cur = await this.settingsRepo.findOneBy({ userId });
    const row = await this.settingsRepo.save({
      ...(cur ?? this.settingsRepo.create({ userId })),
      mealTimes: { breakfast, lunch, dinner },
    });
    return { mealTimes: row.mealTimes };
  }
}
