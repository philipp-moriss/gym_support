import {
  Column,
  CreateDateColumn,
  Entity,
  ForeignKey,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { numeric } from '../../shared';

const per100 = (precision: number) =>
  ({
    type: 'numeric',
    precision,
    scale: 1,
    transformer: numeric,
  }) as const;

/**
 * Общая база штрихкодов: состав на 100 г. Найденное в Open Food Facts
 * сохраняем, чтобы второй раз не ходить наружу; чего там нет — вносят
 * пользователи с этикетки. Не личные данные, видна всем.
 */
@Entity('food_barcodes')
export class FoodBarcode {
  /** EAN-8 / EAN-13 / UPC — только цифры. */
  @PrimaryColumn({ type: 'varchar', length: 14 })
  code: string;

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

  /** Вес порции/упаковки, г — для «1 шт». */
  @Column({ type: 'int', nullable: true })
  portion: number | null;

  /** off — Open Food Facts, user — внёс пользователь. */
  @Column({ type: 'varchar', length: 8 })
  source: 'off' | 'user';

  /**
   * Кто внёс (source user). Удалили аккаунт — продукт остаётся в общей базе,
   * а автор стирается (SET NULL): состав не личные данные, автор — да.
   */
  @ForeignKey('accounts', {
    name: 'FK_food_barcodes_added_by',
    onDelete: 'SET NULL',
  })
  @Column({ type: 'uuid', nullable: true })
  addedBy: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
