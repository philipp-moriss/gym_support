import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  PickType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { ISO_DATE } from '../../shared';
import { MEALS, type Meal } from '../entities/food-entry.entity';
import {
  ACTIVITIES,
  AIMS,
  SEXES,
  type NutritionProfile,
} from '../entities/nutrition-goal.entity';
import type { MealTimes } from '../entities/nutrition-settings.entity';

/** Состав на 100 г. */
export class FoodProductDto {
  @ApiProperty({ example: 'Овсянка на воде' })
  @Length(1, 120)
  name: string;

  @ApiProperty({ description: 'ккал на 100 г' })
  @IsNumber()
  @Min(0)
  @Max(950)
  kcal: number;

  @ApiProperty({ description: 'белки, г на 100 г' })
  @IsNumber()
  @Min(0)
  @Max(100)
  protein: number;

  @ApiProperty({ description: 'жиры, г на 100 г' })
  @IsNumber()
  @Min(0)
  @Max(100)
  fat: number;

  @ApiProperty({ description: 'углеводы, г на 100 г' })
  @IsNumber()
  @Min(0)
  @Max(100)
  carbs: number;
}

export class DishIngredientDto extends FoodProductDto {
  @ApiProperty({ description: 'Сколько положили, г' })
  @IsInt()
  @Min(1)
  @Max(5000)
  grams: number;
}

/** Блюдо из ингредиентов: состав на 100 г считает сервер. */
export class DishDto {
  @ApiProperty({ example: 'Борщ' })
  @Length(1, 120)
  name: string;

  @ApiProperty({ type: [DishIngredientDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => DishIngredientDto)
  ingredients: DishIngredientDto[];

  @ApiPropertyOptional({
    nullable: true,
    description: 'Вес готового блюда, г; нет — сумма ингредиентов',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50_000)
  cookedGrams?: number | null;
}

export class CreateFoodEntryDto extends FoodProductDto {
  @ApiProperty({ example: '2026-11-28' }) @Matches(ISO_DATE) date: string;

  @ApiPropertyOptional({ enum: MEALS, nullable: true })
  @IsOptional()
  @IsIn(MEALS)
  meal?: Meal | null;

  @ApiProperty({ description: 'Сколько съел, г' })
  @IsInt()
  @Min(1)
  @Max(5000)
  grams: number;
}

/** Правка записи: обычно только граммы. */
export class UpdateFoodEntryDto extends PartialType(
  PickType(CreateFoodEntryDto, ['grams', 'date', 'meal'] as const),
) {}

export class WeekReviewDto {
  @ApiProperty({
    example: '2026-12-13',
    description:
      'Последний день недели (обычно вчера); разбор — 7 дней по него',
  })
  @Matches(ISO_DATE)
  to: string;
}

export class DayQueryDto {
  @ApiProperty({ example: '2026-11-28' }) @Matches(ISO_DATE) date: string;
}

export class NutritionProfileDto implements NutritionProfile {
  @ApiProperty({ enum: SEXES }) @IsIn(SEXES) sex: NutritionProfile['sex'];
  @ApiProperty() @IsInt() @Min(14) @Max(100) age: number;
  @ApiProperty() @IsInt() @Min(120) @Max(230) heightCm: number;
  @ApiProperty() @IsNumber() @Min(30) @Max(300) weightKg: number;
  @ApiProperty({ enum: ACTIVITIES })
  @IsIn(ACTIVITIES)
  activity: NutritionProfile['activity'];
  @ApiProperty({ enum: AIMS }) @IsIn(AIMS) aim: NutritionProfile['aim'];
}

export class NutritionGoalDto {
  @ApiProperty() @IsInt() @Min(500) @Max(10_000) kcal: number;
  @ApiProperty() @IsInt() @Min(0) @Max(1000) protein: number;
  @ApiProperty() @IsInt() @Min(0) @Max(1000) fat: number;
  @ApiProperty() @IsInt() @Min(0) @Max(2000) carbs: number;

  @ApiPropertyOptional({
    type: NutritionProfileDto,
    nullable: true,
    description: 'Анкета калькулятора; без неё — цель вручную',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => NutritionProfileDto)
  profile?: NutritionProfileDto | null;
}

export class BarcodeProductDto extends FoodProductDto {
  @ApiProperty({ example: '4600000000000' })
  @Matches(/^\d{8,14}$/)
  code: string;

  @ApiProperty({ required: false, description: 'Вес порции/упаковки, г' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5000)
  portion?: number;
}

export class BodyWeightDto {
  @ApiProperty({ example: 79.4, description: 'Вес тела, кг' })
  @IsNumber()
  @Min(30)
  @Max(300)
  kg: number;
}

export class DateParamDto {
  @ApiProperty({ example: '2026-11-29' }) @Matches(ISO_DATE) date: string;
}

const DAY_MINUTES = 24 * 60 - 1;

/** Начало приёма в минутах от полуночи: 660 — 11:00. */
export class MealTimesDto implements MealTimes {
  @ApiProperty({ example: 300 })
  @IsInt()
  @Min(0)
  @Max(DAY_MINUTES)
  breakfast: number;
  @ApiProperty({ example: 660 })
  @IsInt()
  @Min(0)
  @Max(DAY_MINUTES)
  lunch: number;
  @ApiProperty({ example: 960 })
  @IsInt()
  @Min(0)
  @Max(DAY_MINUTES)
  dinner: number;
}

export class NutritionSettingsDto {
  @ApiProperty({
    type: MealTimesDto,
    description: 'Завтрак < обед < ужин; до завтрака — ещё ужин',
  })
  @ValidateNested()
  @Type(() => MealTimesDto)
  mealTimes: MealTimesDto;
}
