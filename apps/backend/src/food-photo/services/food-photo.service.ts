import {
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ACCOUNTS,
  AI_QUOTA,
  PROMPTS,
  type Accounts,
  type AiQuota,
  type Prompts,
} from '../../shared';
import type {
  FoodPhotoDto,
  NutritionLabelDto,
  ProductCheckDto,
} from '../dto/food-photo.dto';
import { normalizeFoodPhoto, type FoodPhotoResult } from './food-photo-result';
import { FOOD_VISION, type FoodVision } from './gemini.client';
import {
  normalizeNutritionLabel,
  type NutritionLabelResult,
} from './nutrition-label-result';
import {
  normalizeProductCheck,
  type ProductCheckResult,
} from './product-check-result';

const FAILED = 'Не получилось разобрать фото. Попробуй ещё раз чуть позже.';

/**
 * Еда по фото: Gemini оценивает блюда, граммы и состав. Фото нигде не
 * сохраняется — только уходит в Gemini. Записи создаёт клиент после правки.
 */
@Injectable()
export class FoodPhotoService {
  private readonly logger = new Logger(FoodPhotoService.name);

  constructor(
    @Inject(FOOD_VISION) private vision: FoodVision,
    @Inject(AI_QUOTA) private quota: AiQuota,
    @Inject(PROMPTS) private prompts: Prompts,
    @Inject(ACCOUNTS) private accounts: Accounts,
  ) {}

  /** Анализы по фото — только с Pro (пока включает админ). */
  private async assertPro(userId: string) {
    const account = await this.accounts.findById(userId);
    if (!account?.pro)
      throw new ForbiddenException('Анализ по фото доступен в Pro');
  }

  async analyze(
    userId: string,
    dto: FoodPhotoDto,
  ): Promise<FoodPhotoResult & { left: number }> {
    await this.assertPro(userId);
    const { left } = await this.quota.assertFoodPhoto(userId);
    const run = { userId, actorId: userId, slot: 'food_photo' as const };
    let result: FoodPhotoResult;
    try {
      const reply = await this.vision.analyze({
        instruction: await this.prompts.resolve('food_photo'),
        image: dto.image,
        mimeType: dto.mimeType,
        hint: dto.hint,
      });
      result = normalizeFoodPhoto(reply);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await this.quota.record({ ...run, status: 'failed', error: message });
      if (e instanceof HttpException) throw e;
      this.logger.warn(`food_photo failed: ${message}`);
      throw new ServiceUnavailableException(FAILED);
    }
    await this.quota.record({
      ...run,
      status: 'ok',
      items: result.items.length,
    });
    return { ...result, left };
  }

  /**
   * Разбор продукта: насколько хорош один или несколько продуктов на фото,
   * с ответом на заметку человека. Лимит — общий с фото еды.
   */
  async check(
    userId: string,
    dto: ProductCheckDto,
  ): Promise<ProductCheckResult & { left: number }> {
    await this.assertPro(userId);
    const { left } = await this.quota.assertFoodPhoto(userId);
    const run = { userId, actorId: userId, slot: 'product_check' as const };
    let result: ProductCheckResult;
    try {
      const reply = await this.vision.analyze({
        instruction: await this.prompts.resolve('product_check'),
        image: dto.image,
        mimeType: dto.mimeType,
        hint: dto.note,
        hintLabel: 'Заметка или вопрос человека',
      });
      result = normalizeProductCheck(reply);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await this.quota.record({ ...run, status: 'failed', error: message });
      if (e instanceof HttpException) throw e;
      this.logger.warn(`product_check failed: ${message}`);
      throw new ServiceUnavailableException(FAILED);
    }
    await this.quota.record({
      ...run,
      status: 'ok',
      items: result.products.length,
    });
    return { ...result, left };
  }

  /**
   * Таблица КБЖУ с этикетки на любом языке → состав на 100 г. Для своего
   * продукта или штрихкода, которого нет в базе; лимит — общий с фото еды.
   */
  async label(
    userId: string,
    dto: NutritionLabelDto,
  ): Promise<NutritionLabelResult & { left: number }> {
    await this.assertPro(userId);
    const { left } = await this.quota.assertFoodPhoto(userId);
    const run = { userId, actorId: userId, slot: 'nutrition_label' as const };
    let result: NutritionLabelResult;
    try {
      const reply = await this.vision.analyze({
        instruction: await this.prompts.resolve('nutrition_label'),
        image: dto.image,
        mimeType: dto.mimeType,
        hint: dto.name,
        hintLabel: 'Название продукта',
      });
      result = normalizeNutritionLabel(reply);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await this.quota.record({ ...run, status: 'failed', error: message });
      if (e instanceof HttpException) throw e;
      this.logger.warn(`nutrition_label failed: ${message}`);
      throw new ServiceUnavailableException(FAILED);
    }
    await this.quota.record({
      ...run,
      status: 'ok',
      items: result.per100 ? 1 : 0,
    });
    return { ...result, left };
  }
}
