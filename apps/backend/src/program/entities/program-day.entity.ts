import { Column, Entity, ForeignKey, PrimaryColumn } from 'typeorm';

/** «Сегодня тренируюсь по другой программе»: одна строка на аккаунт, действует только в свой день. */
@Entity('program_days')
export class ProgramDay {
  @PrimaryColumn('uuid')
  @ForeignKey('accounts', {
    name: 'FK_program_days_account',
    onDelete: 'CASCADE',
  })
  userId: string;

  /** YYYY-MM-DD в поясе клиента. */
  @Column({ type: 'date' })
  date: string;

  @ForeignKey('programs', {
    name: 'FK_program_days_program',
    onDelete: 'CASCADE',
  })
  @Column('uuid')
  programId: string;
}
