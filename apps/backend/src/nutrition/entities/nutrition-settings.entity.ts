import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../shared';

/** Начало приёмов, минуты от полуночи. До завтрака (ночью) — ещё ужин. */
export interface MealTimes {
  breakfast: number;
  lunch: number;
  dinner: number;
}

/** Как в приложении до настроек: завтрак с 5, обед с 11, ужин с 16. */
export const DEFAULT_MEAL_TIMES: MealTimes = {
  breakfast: 5 * 60,
  lunch: 11 * 60,
  dinner: 16 * 60,
};

/** Личные настройки питания. Одна строка на пользователя, нет строки — дефолты. */
@Entity('nutrition_settings')
export class NutritionSettings extends BaseEntity {
  @ForeignKey('accounts', {
    name: 'FK_nutrition_settings_account',
    onDelete: 'CASCADE',
  })
  @Index({ unique: true })
  @Column('uuid')
  userId: string;

  @Column({ type: 'jsonb' })
  mealTimes: MealTimes;
}
