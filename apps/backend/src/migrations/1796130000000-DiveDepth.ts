import { MigrationInterface, QueryRunner } from 'typeorm';

/** Дайвинг: максимальная глубина погружения, м. Есть только у дайвинга, необязательна. */
export class DiveDepth1796130000000 implements MigrationInterface {
  name = 'DiveDepth1796130000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "activities" ADD "maxDepthM" smallint`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "activities" DROP COLUMN "maxDepthM"`);
  }
}
