import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NutritionController } from './controllers/nutrition.controller';
import { FoodEntry } from './entities/food-entry.entity';
import { FoodProduct } from './entities/food-product.entity';
import { NutritionGoal } from './entities/nutrition-goal.entity';
import { NutritionService } from './services/nutrition.service';

/** Питание: записи еды, свои продукты, дневная цель, встроенный справочник. */
@Module({
  imports: [TypeOrmModule.forFeature([FoodEntry, FoodProduct, NutritionGoal])],
  controllers: [NutritionController],
  providers: [NutritionService],
})
export class NutritionModule {}
