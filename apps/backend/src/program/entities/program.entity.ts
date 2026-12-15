import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../shared';

/**
 * Программа клиента. Активна одна (частичный уникальный индекс); её
 * показывают «План» и «Сегодня». Цикл неактивной — на паузе с `pausedAt`.
 */
@Entity('programs')
@Index('IDX_programs_user', ['userId'])
@Index('IDX_programs_active', ['userId'], { unique: true, where: '"active"' })
export class Program extends BaseEntity {
  @ForeignKey('accounts', { name: 'FK_programs_account', onDelete: 'CASCADE' })
  @Column('uuid')
  userId: string;

  @Column({ type: 'varchar', length: 60 })
  title: string;

  @Column({ type: 'boolean', default: false })
  active: boolean;

  /** Когда перестала быть активной; при возврате цикл сдвигается на паузу. */
  @Column({ type: 'timestamptz', nullable: true })
  pausedAt: Date | null;
}
