import { Column, Entity, Index } from 'typeorm';
import { BaseEntity, numeric } from '../../shared';
import type { Muscle, Unit } from '../program.types';

/**
 * Упражнение общего каталога. Не принадлежит аккаунту: при выборе копируется
 * в программу пользователя и дальше с каталогом не связано.
 */
@Entity('exercise_catalog')
export class CatalogExercise extends BaseEntity {
  /** Ключ стартовой записи из `catalog-seed.ts`; у добавленных в админке — null. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 60, nullable: true })
  slug: string | null;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 60 })
  short: string;

  /** Другие названия для поиска: «жим лежа», «bench press». */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  aliases: string[];

  @Column({ type: 'varchar', length: 20 })
  muscle: Muscle;

  @Column({ type: 'varchar', length: 5 })
  unit: Unit;

  @Column({ type: 'boolean', default: false })
  perSide: boolean;

  /** С внешним весом: в программе — рабочий вес и двойная прогрессия. */
  @Column({ type: 'boolean', default: false })
  weighted: boolean;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: numeric,
  })
  step: number;

  @Column({ type: 'smallint', default: 3 })
  targetSets: number;

  @Column({ type: 'smallint', default: 12 })
  repsMin: number;

  @Column({ type: 'smallint', default: 15 })
  repsMax: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  tips: string[];

  /** Фото «начало → конец»: /exercise-images/<slug>/0.jpg, 1.jpg. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  images: string[];

  /** «Как делать»: 2–4 коротких шага. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  howTo: string[];

  /** Скрыто из каталога; у тех, кто уже добавил, ничего не меняется. */
  @Column({ type: 'boolean', default: false })
  hidden: boolean;

  @Column({ type: 'int', default: 0 })
  position: number;
}
