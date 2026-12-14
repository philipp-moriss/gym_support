import { MigrationInterface, QueryRunner } from 'typeorm';

/** Конструктор блюда: ингредиенты и вес готового блюда у своего продукта. */
export class DishRecipes1796150000000 implements MigrationInterface {
  name = 'DishRecipes1796150000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "food_products" ADD "ingredients" jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "food_products" ADD "cookedGrams" integer`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "food_products" DROP COLUMN "cookedGrams"`,
    );
    await queryRunner.query(
      `ALTER TABLE "food_products" DROP COLUMN "ingredients"`,
    );
  }
}
