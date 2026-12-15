import {
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { DayPlan, WorkoutType } from '../program.types';

/** Цикл, расписание и правила программы: одна строка на программу. */
@Entity('program_settings')
export class ProgramSettings {
  @PrimaryColumn('uuid')
  @ForeignKey('programs', {
    name: 'FK_program_settings_program',
    onDelete: 'CASCADE',
  })
  programId: string;

  @Index('IDX_program_settings_user')
  @Column('uuid')
  @ForeignKey('accounts', {
    name: 'FK_program_settings_account',
    onDelete: 'CASCADE',
  })
  userId: string;

  /** Понедельник первой недели цикла, YYYY-MM-DD. */
  @Column({ type: 'date' })
  startDate: string;

  /**
   * Когда цикл начался: первая тренировка или старт, заданный руками. Пока
   * `null`, неделя всегда 1-я — иначе вес, настроенный на неделю 1, на первой
   * тренировке пришёл бы из недели, прошедшей с регистрации.
   */
  @Column({ type: 'timestamptz', nullable: true })
  cycleStartedAt: Date | null;

  /** Упражнение заменено альтернативой: bridge → bridge1. */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  swaps: Record<string, string>;

  /** С этой даты записи снова влияют на подстройку весов. */
  @Column({ type: 'date', nullable: true })
  resetAt: string | null;

  /** 7 дней, 0 — понедельник. */
  @Column({ type: 'jsonb' })
  schedule: DayPlan[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  rules: string[];

  /** Тренировки сплита: «Верх», «Низ». Пусто — без сплита, все упражнения в каждый день. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  workouts: WorkoutType[];

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
