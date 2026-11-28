import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../shared';

export const SEXES = ['male', 'female'] as const;
export const ACTIVITIES = [
  'sedentary',
  'light',
  'moderate',
  'high',
  'extreme',
] as const;
export const AIMS = ['lose', 'keep', 'gain'] as const;

/** Анкета, по которой считали цель: чтобы пересчитать, не спрашивая заново. */
export interface NutritionProfile {
  sex: (typeof SEXES)[number];
  age: number;
  heightCm: number;
  weightKg: number;
  activity: (typeof ACTIVITIES)[number];
  aim: (typeof AIMS)[number];
}

/** Дневная цель: калории и БЖУ в граммах. Одна на пользователя. */
@Entity('nutrition_goals')
export class NutritionGoal extends BaseEntity {
  @ForeignKey('accounts', {
    name: 'FK_nutrition_goals_account',
    onDelete: 'CASCADE',
  })
  @Index({ unique: true })
  @Column('uuid')
  userId: string;

  @Column({ type: 'int' })
  kcal: number;

  @Column({ type: 'int' })
  protein: number;

  @Column({ type: 'int' })
  fat: number;

  @Column({ type: 'int' })
  carbs: number;

  /** `null` — цель задана вручную, без анкеты. */
  @Column({ type: 'jsonb', nullable: true })
  profile: NutritionProfile | null;
}
