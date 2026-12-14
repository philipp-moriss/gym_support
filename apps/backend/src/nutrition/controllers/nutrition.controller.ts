import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CoachAccess, CurrentUser, type AuthUser } from '../../shared';
import {
  BarcodeProductDto,
  BodyWeightDto,
  DateParamDto,
  CreateFoodEntryDto,
  DayQueryDto,
  WeekReviewDto,
  DishDto,
  FoodProductDto,
  NutritionGoalDto,
  NutritionSettingsDto,
  UpdateFoodEntryDto,
} from '../dto/nutrition.dto';
import { BarcodeService } from '../services/barcode.service';
import { BodyWeightService } from '../services/body-weight.service';
import { NutritionService } from '../services/nutrition.service';
import { NutritionReviewService } from '../services/review.service';

/** Питание: что съел за день, свои продукты, цель. Тренер может читать. */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('nutrition')
export class NutritionController {
  constructor(
    private nutrition: NutritionService,
    private barcodes: BarcodeService,
    private weights: BodyWeightService,
    private reviews: NutritionReviewService,
  ) {}

  /** Записи за день (`?date=YYYY-MM-DD`) в порядке, как ел. */
  @CoachAccess('read')
  @Get('entries')
  day(@CurrentUser() user: AuthUser, @Query() q: DayQueryDto) {
    return this.nutrition.day(user.id, q.date);
  }

  /** Итоги по дням за последние 60 дней с записями, новые сверху. */
  @CoachAccess('read')
  @Get('days')
  days(@CurrentUser() user: AuthUser) {
    return this.nutrition.days(user.id);
  }

  /** Вес тела по дням, старые сверху. Тренер может читать. */
  @CoachAccess('read')
  @Get('weights')
  weightsList(@CurrentUser() user: AuthUser) {
    return this.weights.list(user.id);
  }

  /** Вес за день; повторно за тот же день — перезапись. */
  @Put('weights/:date')
  setWeight(
    @CurrentUser() user: AuthUser,
    @Param() { date }: DateParamDto,
    @Body() dto: BodyWeightDto,
  ) {
    return this.weights.set(user.id, date, dto.kg);
  }

  @Delete('weights/:date')
  @HttpCode(204)
  removeWeight(@CurrentUser() user: AuthUser, @Param() { date }: DateParamDto) {
    return this.weights.remove(user.id, date);
  }

  /** Для дефицита и наград: итоги по дням за всё время и число записей. */
  @CoachAccess('read')
  @Get('stats')
  stats(@CurrentUser() user: AuthUser) {
    return this.nutrition.stats(user.id);
  }

  @Post('entries')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateFoodEntryDto) {
    return this.nutrition.create(user.id, dto);
  }

  @Patch('entries/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFoodEntryDto,
  ) {
    return this.nutrition.update(user.id, id, dto);
  }

  @Delete('entries/:id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.nutrition.remove(user.id, id);
  }

  /** Из чего выбирать: `{ own, recent, base }`, поиск — на клиенте. */
  @Get('foods')
  foods(@CurrentUser() user: AuthUser) {
    return this.nutrition.foods(user.id);
  }

  @Post('foods')
  addProduct(@CurrentUser() user: AuthUser, @Body() dto: FoodProductDto) {
    return this.nutrition.addProduct(user.id, dto);
  }

  /** Поправить свой продукт (не блюдо). Прошлые записи не меняются. */
  @Put('foods/:id')
  updateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FoodProductDto,
  ) {
    return this.nutrition.updateProduct(user.id, id, dto);
  }

  /** Блюдо из ингредиентов: сохраняется своим продуктом, состав на 100 г — от сервера. */
  @Post('dishes')
  addDish(@CurrentUser() user: AuthUser, @Body() dto: DishDto) {
    return this.nutrition.addDish(user.id, dto);
  }

  @Put('dishes/:id')
  updateDish(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DishDto,
  ) {
    return this.nutrition.updateDish(user.id, id, dto);
  }

  @Delete('foods/:id')
  @HttpCode(204)
  removeProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.nutrition.removeProduct(user.id, id);
  }

  /**
   * Продукт по штрихкоду: своя база, затем Open Food Facts.
   * `{ product | null, name }` — без продукта, но с названием, если нашли только его.
   */
  @Get('barcode/:code')
  barcode(@Param('code') code: string) {
    return this.barcodes.lookup(code);
  }

  /** Состав с этикетки для кода, которого нет нигде: пополняет общую базу. */
  @Post('barcode')
  addBarcode(@CurrentUser() user: AuthUser, @Body() dto: BarcodeProductDto) {
    return this.barcodes.contribute(user.id, dto);
  }

  /** `{ goal: { kcal, protein, fat, carbs } | null }`. */
  @CoachAccess('read')
  @Get('goal')
  goal(@CurrentUser() user: AuthUser) {
    return this.nutrition.goal(user.id);
  }

  @Put('goal')
  setGoal(@CurrentUser() user: AuthUser, @Body() dto: NutritionGoalDto) {
    return this.nutrition.setGoal(user.id, dto);
  }

  /** `{ mealTimes: { breakfast, lunch, dinner } }` — начало приёмов, минуты. */
  @CoachAccess('read')
  @Get('settings')
  settings(@CurrentUser() user: AuthUser) {
    return this.nutrition.settings(user.id);
  }

  @Put('settings')
  setSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: NutritionSettingsDto,
  ) {
    return this.nutrition.setSettings(user.id, dto);
  }

  /**
   * Последний ИИ-разбор недели: `{ review | null, stale }`; `stale` — записи
   * той недели менялись после разбора. Тренер может читать.
   */
  @CoachAccess('read')
  @Get('review')
  review(@CurrentUser() user: AuthUser) {
    return this.reviews.latest(user.id);
  }

  /**
   * Разобрать 7 дней по `to` включительно (Pro): что хорошо, что улучшить,
   * какие дни выбились. Нужны записи хотя бы за 4 дня; лимит —
   * AI_NUTRITION_REVIEW_DAILY_LIMIT (2) в сутки. Тренеру закрыто.
   */
  @Post('review')
  @HttpCode(200)
  runReview(@CurrentUser() user: AuthUser, @Body() dto: WeekReviewDto) {
    return this.reviews.run(user.id, dto.to);
  }
}
