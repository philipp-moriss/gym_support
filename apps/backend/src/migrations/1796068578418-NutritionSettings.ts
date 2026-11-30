import { MigrationInterface, QueryRunner } from 'typeorm';

/** Личные настройки питания: время начала завтрака, обеда и ужина. */
export class NutritionSettings1796068578418 implements MigrationInterface {
  name = 'NutritionSettings1796068578418';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "nutrition_settings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "mealTimes" jsonb NOT NULL, CONSTRAINT "PK_909d4035d6d18f5a62af2c950c0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_d60e8dced103ac8196fc711f55" ON "nutrition_settings"  ("userId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "nutrition_settings" ADD CONSTRAINT "FK_nutrition_settings_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "nutrition_settings" DROP CONSTRAINT "FK_nutrition_settings_account"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d60e8dced103ac8196fc711f55"`,
    );
    await queryRunner.query(`DROP TABLE "nutrition_settings"`);
  }
}
