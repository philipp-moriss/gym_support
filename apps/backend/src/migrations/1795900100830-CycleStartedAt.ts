import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Неделя 1 — с первой тренировки. У кого тренировки уже есть, цикл считаем
 * начатым с прежним стартом: их недели не сдвигаются. Остальные начнут цикл
 * первой записью.
 */
export class CycleStartedAt1795900100830 implements MigrationInterface {
  name = 'CycleStartedAt1795900100830';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "program_settings" ADD "cycleStartedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `UPDATE "program_settings" s SET "cycleStartedAt" = now() WHERE EXISTS (SELECT 1 FROM "entries" e WHERE e."userId" = s."userId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "program_settings" DROP COLUMN "cycleStartedAt"`,
    );
  }
}
