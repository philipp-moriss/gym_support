import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity, numeric } from '../../shared';

const per100 = (precision: number) =>
  ({
    type: 'numeric',
    precision,
    scale: 1,
    transformer: numeric,
  }) as const;

/**
 * Что съел: продукт и граммы. Состав храним на 100 г — тогда граммы правятся
 * без похода в справочник, а итог считается умножением.
 */
@Entity('food_entries')
@Index(['userId', 'date'])
export class FoodEntry extends BaseEntity {
  @ForeignKey('accounts', {
    name: 'FK_food_entries_account',
    onDelete: 'CASCADE',
  })
  @Column('uuid')
  userId: string;

  /** YYYY-MM-DD по часам пользователя. */
  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'int' })
  grams: number;

  @Column(per100(5))
  kcal: number;

  @Column(per100(4))
  protein: number;

  @Column(per100(4))
  fat: number;

  @Column(per100(4))
  carbs: number;
}
