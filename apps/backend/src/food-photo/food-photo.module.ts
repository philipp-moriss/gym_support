import { Module } from '@nestjs/common';
import { AiModule } from '../ai';
import { FoodPhotoController } from './controllers/food-photo.controller';
import { FoodPhotoService } from './services/food-photo.service';
import { FOOD_VISION, GeminiClient } from './services/gemini.client';

/**
 * Еда по фото через Google Gemini (свой ключ, не ultra-ai: тому нужны
 * картинки). Промпт и лимит — общие механизмы модуля ai.
 */
@Module({
  imports: [AiModule],
  controllers: [FoodPhotoController],
  providers: [
    FoodPhotoService,
    GeminiClient,
    { provide: FOOD_VISION, useExisting: GeminiClient },
  ],
})
export class FoodPhotoModule {}
