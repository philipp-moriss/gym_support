import {
  Column,
  CreateDateColumn,
  Entity,
  ForeignKey,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { AiSlot } from '../../shared';

/**
 * Запуск ИИ по запросу человека (разбор текста): для лимита в сутки и
 * разбора ошибок. Сам текст не храним — там чужие заметки.
 */
@Entity('ai_runs')
@Index(['actorId', 'createdAt'])
export class AiRun {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Чьи данные: программа или дневник этого аккаунта. */
  @ForeignKey('accounts', { name: 'FK_ai_runs_account', onDelete: 'CASCADE' })
  @Column('uuid')
  userId: string;

  /** Кто запускал: сам клиент или тренер от его имени. Лимит — на него. */
  @Column('uuid')
  actorId: string;

  @Column({ type: 'varchar', length: 40 })
  slot: AiSlot;

  @Column({ type: 'varchar', length: 10 })
  status: 'ok' | 'failed';

  /** Сколько всего разобрали (упражнений, записей). */
  @Column({ type: 'int', default: 0 })
  items: number;

  @Column({ type: 'text', nullable: true })
  error: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
