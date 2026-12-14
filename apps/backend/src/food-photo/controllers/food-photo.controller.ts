import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../shared';
import {
  FoodPhotoDto,
  NutritionLabelDto,
  ProductCheckDto,
} from '../dto/food-photo.dto';
import { FoodPhotoService } from '../services/food-photo.service';

@ApiTags('food-photo')
@ApiBearerAuth()
@Controller('food-photo')
export class FoodPhotoController {
  constructor(private photos: FoodPhotoService) {}

  /**
   * Фото еды → `{ title, items: [{ name, grams, kcal, protein, fat, carbs }], note, dropped, left }`,
   * состав — на 100 г. Ничего не сохраняет; лимит — AI_PHOTO_DAILY_LIMIT в сутки.
   */
  @Post()
  @HttpCode(200)
  analyze(@CurrentUser() user: AuthUser, @Body() dto: FoodPhotoDto) {
    return this.photos.analyze(user.id, dto);
  }

  /**
   * Фото продукта (или нескольких) и необязательная заметка → оценка 1–5,
   * главное, плюсы и минусы, состав на 100 г, лучший из нескольких, ответ на
   * вопрос. Ничего не сохраняет; лимит общий с фото еды.
   */
  @Post('check')
  @HttpCode(200)
  check(@CurrentUser() user: AuthUser, @Body() dto: ProductCheckDto) {
    return this.photos.check(user.id, dto);
  }

  /**
   * Фото таблицы КБЖУ (любой язык) → `{ name, per100, basis, portion, read, note, left }`:
   * состав пересчитан на 100 г. Для своего продукта или штрихкода, которого нет в базе; ничего не
   * сохраняет — продукт сохраняет клиент после проверки. Лимит общий с фото еды.
   */
  @Post('label')
  @HttpCode(200)
  label(@CurrentUser() user: AuthUser, @Body() dto: NutritionLabelDto) {
    return this.photos.label(user.id, dto);
  }
}
