import { MigrationInterface, QueryRunner } from 'typeorm';
import { CATALOG_MEDIA } from '../program';

/** Фото и «Как делать»: колонки, данные стартового каталога, перенос в существующие программы по названию. */
export class ExerciseMedia1796121586412 implements MigrationInterface {
  name = 'ExerciseMedia1796121586412';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "exercises" ADD "images" jsonb NOT NULL DEFAULT '[]'`,
    );
    await queryRunner.query(
      `ALTER TABLE "exercises" ADD "howTo" jsonb NOT NULL DEFAULT '[]'`,
    );
    await queryRunner.query(
      `ALTER TABLE "exercise_catalog" ADD "images" jsonb NOT NULL DEFAULT '[]'`,
    );
    await queryRunner.query(
      `ALTER TABLE "exercise_catalog" ADD "howTo" jsonb NOT NULL DEFAULT '[]'`,
    );
    for (const [slug, m] of Object.entries(CATALOG_MEDIA)) {
      const images = m.source
        ? [0, 1].map((n) => `/exercise-images/${slug}/${n}.jpg`)
        : [];
      await queryRunner.query(
        `UPDATE "exercise_catalog" SET "images" = $2::jsonb, "howTo" = $3::jsonb WHERE "slug" = $1`,
        [slug, JSON.stringify(images), JSON.stringify(m.howTo)],
      );
    }
    // Снимок логики на момент миграции: упражнения с тем же названием, что в каталоге.
    await queryRunner.query(
      `UPDATE "exercises" e SET "images" = c."images", "howTo" = c."howTo"
         FROM "exercise_catalog" c
        WHERE e."name" = c."name" AND NOT c."hidden"
          AND e."images" = '[]'::jsonb AND e."howTo" = '[]'::jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "exercise_catalog" DROP COLUMN "howTo"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exercise_catalog" DROP COLUMN "images"`,
    );
    await queryRunner.query(`ALTER TABLE "exercises" DROP COLUMN "howTo"`);
    await queryRunner.query(`ALTER TABLE "exercises" DROP COLUMN "images"`);
  }
}
