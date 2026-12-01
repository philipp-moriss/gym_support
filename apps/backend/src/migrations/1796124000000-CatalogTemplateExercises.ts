import { MigrationInterface, QueryRunner } from 'typeorm';
import { CATALOG_MEDIA, CATALOG_SEED } from '../program';

/** Новые записи каталога: упражнения шаблонов, которых в нём не было. */
const ADDED = [
  'single-leg-glute-bridge',
  'incline-reverse-fly',
  'dumbbell-romanian-deadlift',
  'breathing',
];

/**
 * Шаги до правки — снимок: упражнения программ, скопировавшие старый текст,
 * получают новый; переписанные пользователем не трогаем.
 */
const OLD_HOW_TO: Record<string, string[]> = {
  'cable-lateral-raise': [
    'Встань боком к нижнему блоку и возьми рукоять дальней рукой.',
    'Свободной рукой держись за стойку.',
    'Отведи руку в сторону по дуге.',
    'Медленно верни её вниз.',
  ],
  'goblet-squat': [
    'Держи гантель вертикально у груди за верхний диск.',
    'Встань, стопы чуть шире плеч.',
    'Присядь как можно глубже, корпус прямой.',
    'Встань обратно.',
  ],
  'dead-bug': [
    'Ляг на спину, руки вверх, колени над тазом под 90°.',
    'Опусти одну руку за голову, а противоположную ногу к полу.',
    'Верни их и повтори другой парой.',
  ],
  'cat-cow': [
    'Встань на четвереньки: ладони под плечами, колени под тазом.',
    'Прогни спину, грудь вперёд, взгляд вверх.',
    'Округли спину, подбородок к груди.',
  ],
};

const imagesOf = (slug: string) =>
  CATALOG_MEDIA[slug].source
    ? [0, 1].map((n) => `/exercise-images/${slug}/${n}.jpg`)
    : [];

/**
 * Ревью фото: четыре упражнения шаблонов приходят в каталог с фото и шагами,
 * у гоблет-приседа появляется фото, у четырёх упражнений поправлены шаги.
 */
export class CatalogTemplateExercises1796124000000 implements MigrationInterface {
  name = 'CatalogTemplateExercises1796124000000';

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

    for (const [slug, old] of Object.entries(OLD_HOW_TO)) {
      const images = JSON.stringify(imagesOf(slug));
      const howTo = JSON.stringify(CATALOG_MEDIA[slug].howTo);
      await queryRunner.query(
        `UPDATE "exercise_catalog" SET "images" = $2::jsonb, "howTo" = $3::jsonb WHERE "slug" = $1`,
        [slug, images, howTo],
      );
      await queryRunner.query(
        `UPDATE "exercises" SET "images" = $2::jsonb, "howTo" = $3::jsonb WHERE "howTo" = $1::jsonb`,
        [JSON.stringify(old), images, howTo],
      );
    }

    // Упражнения программ с тем же названием, что у новых записей, если пусто.
    await queryRunner.query(
      `UPDATE "exercises" e SET "images" = c."images", "howTo" = c."howTo"
         FROM "exercise_catalog" c
        WHERE c."slug" = ANY($1) AND e."name" = c."name"
          AND e."images" = '[]'::jsonb AND e."howTo" = '[]'::jsonb`,
      [ADDED],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Записи могли попасть в программы; каталог только скрываем.
    await queryRunner.query(
      `UPDATE "exercise_catalog" SET "hidden" = true WHERE "slug" = ANY($1)`,
      [ADDED],
    );
  }
}
