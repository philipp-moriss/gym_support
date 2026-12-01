import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../shared';

/** Заметка к тренировке дня («плохо спал, спина ныла с утра»). Одна на день. */
@Entity('day_notes')
@Index(['userId', 'date'], { unique: true })
export class DayNote extends BaseEntity {
  @ForeignKey('accounts', {
    name: 'FK_day_notes_account',
    onDelete: 'CASCADE',
  })
  @Column('uuid')
  userId: string;

  /** YYYY-MM-DD по часам пользователя. */
  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'text' })
  text: string;
}
