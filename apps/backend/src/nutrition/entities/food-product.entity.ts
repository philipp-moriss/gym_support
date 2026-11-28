import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity, numeric } from '../../shared';

const per100 = (precision: number) =>
  ({
    type: 'numeric',
    precision,
    scale: 1,
    transformer: numeric,
  }) as const;

/** Свой продукт пользователя («Добавить свой»): состав на 100 г. */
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
}
