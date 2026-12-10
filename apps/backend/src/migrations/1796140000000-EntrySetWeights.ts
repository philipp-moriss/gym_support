import { MigrationInterface, QueryRunner } from 'typeorm';

/** Вес по подходам: [40, 40, 35]. Только вместе с setReps той же длины. */
export class EntrySetWeights1796140000000 implements MigrationInterface {
  name = 'EntrySetWeights1796140000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "entries" ADD "setWeights" jsonb`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "entries" DROP COLUMN "setWeights"`);
  }
}
