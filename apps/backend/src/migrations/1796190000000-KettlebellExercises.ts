import { MigrationInterface, QueryRunner } from 'typeorm';
import { CATALOG_MEDIA, CATALOG_SEED } from '../program';

/** Снимок: упражнения с гирей, добавленные в каталог вместе с шаблоном «Гиря». */
const ADDED = [
  'kettlebell-swing',
  'one-arm-kettlebell-swing',
  'kettlebell-goblet-squat',
  'kettlebell-press',
  'kettlebell-row',
  'turkish-get-up',
  'kettlebell-clean',
  'kettlebell-snatch',
  'kettlebell-deadlift',
  'kettlebell-single-leg-deadlift',
  'kettlebell-reverse-lunge',
  'kettlebell-floor-press',
  'kettlebell-halo',
  'kettlebell-windmill',
  'kettlebell-high-pull',
  'kettlebell-suitcase-carry',
];

const imagesOf = (slug: string) =>
  CATALOG_MEDIA[slug].source
    ? [0, 1].map((n) => `/exercise-images/${slug}/${n}.jpg`)
    : [];

export class KettlebellExercises1796190000000 implements MigrationInterface {
  name = 'KettlebellExercises1796190000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const slug of ADDED) {
      const i = CATALOG_SEED.findIndex((e) => e.slug === slug);
      const e = CATALOG_SEED[i];
      await queryRunner.query(
        `INSERT INTO "exercise_catalog" ("slug", "name", "short", "aliases", "muscle", "unit", "perSide", "weighted", "step", "targetSets", "repsMin", "repsMax", "tips", "position", "images", "howTo")
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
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
          JSON.stringify(imagesOf(slug)),
          JSON.stringify(CATALOG_MEDIA[slug].howTo),
        ],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Записи могли попасть в программы; каталог только скрываем.
    await queryRunner.query(
      `UPDATE "exercise_catalog" SET "hidden" = true WHERE "slug" = ANY($1)`,
      [ADDED],
    );
  }
}
