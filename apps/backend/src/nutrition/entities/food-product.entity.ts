import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity, numeric } from '../../shared';

const per100 = (precision: number) =>
  ({
    type: 'numeric',
    precision,
    scale: 1,
    transformer: numeric,
  }) as const;

/** Ингредиент блюда: сколько граммов положили и состав на 100 г. */
export interface DishIngredient {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

/**
 * Свой продукт пользователя («Добавить свой»): состав на 100 г. Блюдо из
 * конструктора — тот же продукт, у которого есть ингредиенты: состав на
 * 100 г считается из них и веса готового блюда.
 */
@Entity('food_products')
@Index(['userId', 'name'], { unique: true })
export class FoodProduct extends BaseEntity {
  @ForeignKey('accounts', {
    name: 'FK_food_products_account',
    onDelete: 'CASCADE',
  })
  @Column('uuid')
  userId: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column(per100(5))
  kcal: number;

  @Column(per100(4))
  protein: number;

  @Column(per100(4))
  fat: number;

  @Column(per100(4))
  carbs: number;

  /** Из чего блюдо; null — обычный продукт с этикетки. */
  @Column({ type: 'jsonb', nullable: true })
  ingredients: DishIngredient[] | null;

  /** Вес готового блюда, г; null — сумма ингредиентов (ничего не уварилось). */
  @Column({ type: 'int', nullable: true })
  cookedGrams: number | null;
}
