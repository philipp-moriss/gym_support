import {
  HttpException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AI_QUOTA, PROMPTS, type AiQuota, type Prompts } from '../../shared';
import type { FoodPhotoDto } from '../dto/food-photo.dto';
import { normalizeFoodPhoto, type FoodPhotoResult } from './food-photo-result';
import { FOOD_VISION, type FoodVision } from './gemini.client';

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
  ) {}

  async analyze(
    userId: string,
    dto: FoodPhotoDto,
  ): Promise<FoodPhotoResult & { left: number }> {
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
      throw new ServiceUnavailableException(
        'Не получилось разобрать фото. Попробуй ещё раз чуть позже.',
      );
    }
    await this.quota.record({
      ...run,
      status: 'ok',
      items: result.items.length,
    });
    return { ...result, left };
  }
}
