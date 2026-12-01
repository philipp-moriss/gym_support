import { MigrationInterface, QueryRunner } from 'typeorm';
import { fillTechniqueFromCatalog } from '../program';

/** Фото и «Как делать» упражнениям шаблонов, названным не так, как в каталоге. */
export class ExerciseMediaTemplates1796122000000 implements MigrationInterface {
  name = 'ExerciseMediaTemplates1796122000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await fillTechniqueFromCatalog(queryRunner.manager);
  }

  public async down(): Promise<void> {
    // Заполнялись только пустые поля; откат колонок — в ExerciseMedia.
  }
}
