import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity, numeric } from '../../shared';

/**
 * Вес тела: одна запись на день. По весу на дату считается расход
 * (Миффлин × активность), им же проверяем оценку «≈ −N кг жира».
 */
@Entity('body_weights')
@Index(['userId', 'date'], { unique: true })
export class BodyWeight extends BaseEntity {
  @ForeignKey('accounts', {
    name: 'FK_body_weights_account',
    onDelete: 'CASCADE',
  })
  @Column('uuid')
  userId: string;

  /** YYYY-MM-DD по часам пользователя. */
  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'numeric', precision: 5, scale: 1, transformer: numeric })
  kg: number;
}
