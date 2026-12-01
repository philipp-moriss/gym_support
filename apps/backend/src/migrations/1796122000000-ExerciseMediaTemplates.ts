import { MigrationInterface, QueryRunner } from 'typeorm';

/** Фото и «Как делать» упражнениям шаблонов, названным не так, как в каталоге. */
export class ExerciseMediaTemplates1796122000000 implements MigrationInterface {
  name = 'ExerciseMediaTemplates1796122000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Снимок соответствия на момент миграции (сейчас — TEMPLATE_CATALOG_SLUGS).
    const map = {
      'Ягодичный мост': 'hip-thrust',
      'Сведение ног': 'leg-adduction',
      'Тяга вертикального блока': 'lat-pulldown',
      'Тяга верхнего блока': 'lat-pulldown',
      'Сгибание ног лёжа': 'leg-curl',
      'Bird dog (птица-собака)': 'bird-dog',
      'Растяжка грудных мышц': 'doorway-chest-stretch',
      'Планка на предплечьях': 'plank',
    };
    await queryRunner.query(
      `UPDATE "exercises" e SET "images" = c."images", "howTo" = c."howTo"
         FROM "exercise_catalog" c
        WHERE NOT c."hidden" AND c."slug" = ($1::jsonb ->> e."name")
          AND e."images" = '[]'::jsonb AND e."howTo" = '[]'::jsonb`,
      [JSON.stringify(map)],
    );
  }

  public async down(): Promise<void> {
    // Заполнялись только пустые поля; откат колонок — в ExerciseMedia.
  }
}
