import { MigrationInterface, QueryRunner } from 'typeorm';
import { CATALOG_SEED } from '../program/catalog-seed';

/** Общий каталог упражнений и стартовые записи из program/catalog-seed.ts. */
export class ExerciseCatalog1796114323522 implements MigrationInterface {
  name = 'ExerciseCatalog1796114323522';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "exercise_catalog" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "slug" character varying(60), "name" character varying(120) NOT NULL, "short" character varying(60) NOT NULL, "aliases" jsonb NOT NULL DEFAULT '[]', "muscle" character varying(20) NOT NULL, "unit" character varying(5) NOT NULL, "perSide" boolean NOT NULL DEFAULT false, "weighted" boolean NOT NULL DEFAULT false, "step" numeric(5,2) NOT NULL DEFAULT '0', "targetSets" smallint NOT NULL DEFAULT '3', "repsMin" smallint NOT NULL DEFAULT '12', "repsMax" smallint NOT NULL DEFAULT '15', "tips" jsonb NOT NULL DEFAULT '[]', "hidden" boolean NOT NULL DEFAULT false, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_2563e10bd68bc4e5038eb0ce967" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_e61c372d3baddb6f82b3d0a3a9" ON "exercise_catalog"  ("slug") `,
    );
    // Стартовый каталог. Повторный запуск ничего не задваивает.
    for (const [i, e] of CATALOG_SEED.entries()) {
      await queryRunner.query(
        `INSERT INTO "exercise_catalog" ("slug", "name", "short", "aliases", "muscle", "unit", "perSide", "weighted", "step", "targetSets", "repsMin", "repsMax", "tips", "position")
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
                 ON CONFLICT ("slug") DO NOTHING`,
        [
          e.slug,
          e.name,
          e.short,
          JSON.stringify(e.aliases),
          e.muscle,
          e.unit,
          e.perSide,
          e.weighted,
          e.step,
          e.targetSets,
          e.repsMin,
          e.repsMax,
          JSON.stringify(e.tips),
          i,
        ],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e61c372d3baddb6f82b3d0a3a9"`,
    );
    await queryRunner.query(`DROP TABLE "exercise_catalog"`);
  }
}
