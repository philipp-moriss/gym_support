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
  CreateFoodEntryDto,
  DayQueryDto,
  FoodProductDto,
  NutritionGoalDto,
  UpdateFoodEntryDto,
} from '../dto/nutrition.dto';
import { NutritionService } from '../services/nutrition.service';

/** Питание: что съел за день, свои продукты, цель. Тренер может читать. */
@ApiTags('nutrition')
@ApiBearerAuth()
@Controller('nutrition')
export class NutritionController {
  constructor(private nutrition: NutritionService) {}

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

  @Delete('foods/:id')
  @HttpCode(204)
  removeProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.nutrition.removeProduct(user.id, id);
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
}
