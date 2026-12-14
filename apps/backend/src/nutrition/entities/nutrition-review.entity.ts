import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../shared';
import type { WeekReviewResult, WeekSummary } from '../services/week-review';

/**
 * Последний ИИ-разбор недели питания (Pro): одна строка на человека,
 * новый разбор её заменяет. Повторный просмотр — без нового вызова ИИ.
 */
@Entity('nutrition_reviews')
export class NutritionReview extends BaseEntity {
  @ForeignKey('accounts', {
    name: 'FK_nutrition_reviews_account',
    onDelete: 'CASCADE',
  })
  @Index({ unique: true })
  @Column('uuid')
  userId: string;

  /** Неделя: 7 дней по `to` включительно, YYYY-MM-DD */
  @Column({ type: 'date' })
  from: string;

  @Column({ type: 'date' })
  to: string;

  /** Цифры недели, по которым писал ИИ (без списка еды) */
  @Column({ type: 'jsonb' })
  stats: Omit<WeekSummary, 'days' | 'topFoods'>;

  @Column({ type: 'jsonb' })
  result: WeekReviewResult;

  /** Отпечаток данных недели: изменились записи — разбор устарел */
  @Column({ type: 'varchar', length: 64 })
  dataHash: string;
}
