import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts';
import { AiModule } from '../ai';
import { BARCODES } from '../shared';
import { NutritionController } from './controllers/nutrition.controller';
import { BodyWeight } from './entities/body-weight.entity';
import { FoodBarcode } from './entities/food-barcode.entity';
import { FoodEntry } from './entities/food-entry.entity';
import { FoodProduct } from './entities/food-product.entity';
import { NutritionGoal } from './entities/nutrition-goal.entity';
import { NutritionReview } from './entities/nutrition-review.entity';
import { NutritionSettings } from './entities/nutrition-settings.entity';
import { BarcodeService } from './services/barcode.service';
import { BodyWeightService } from './services/body-weight.service';
import { NutritionService } from './services/nutrition.service';
import { NutritionReviewService } from './services/review.service';
import {
  OPEN_FOOD_FACTS,
  OpenFoodFactsClient,
} from './services/open-food-facts';

/** Питание: записи еды, свои продукты, дневная цель, встроенный справочник, штрихкоды. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      FoodEntry,
      FoodProduct,
      NutritionGoal,
      FoodBarcode,
      BodyWeight,
      NutritionSettings,
      NutritionReview,
    ]),
    AiModule,
    AccountsModule,
  ],
  controllers: [NutritionController],
  providers: [
    NutritionService,
    BarcodeService,
    BodyWeightService,
    NutritionReviewService,
    { provide: OPEN_FOOD_FACTS, useClass: OpenFoodFactsClient },
    { provide: BARCODES, useExisting: BarcodeService },
  ],
  exports: [BARCODES],
})
export class NutritionModule {}
