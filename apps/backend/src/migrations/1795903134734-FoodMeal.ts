import { MigrationInterface, QueryRunner } from 'typeorm';

/** Завтрак / обед / ужин у записи еды; старые — null, клиент берёт по времени. */
export class FoodMeal1795903134734 implements MigrationInterface {
  name = 'FoodMeal1795903134734';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "food_entries" ADD "meal" character varying(10)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "food_entries" DROP COLUMN "meal"`);
  }
}
