import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Автор штрихкода — внешний ключ на аккаунт с SET NULL: удалили аккаунт —
 * продукт остаётся в общей базе без автора. Авторов уже удалённых аккаунтов
 * стираем сразу.
 */
export class FoodBarcodeAuthor1796170000000 implements MigrationInterface {
  name = 'FoodBarcodeAuthor1796170000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "food_barcodes" b SET "addedBy" = NULL WHERE "addedBy" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "accounts" a WHERE a.id = b."addedBy")`,
    );
    await queryRunner.query(
      `ALTER TABLE "food_barcodes" ADD CONSTRAINT "FK_food_barcodes_added_by" FOREIGN KEY ("addedBy") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "food_barcodes" DROP CONSTRAINT "FK_food_barcodes_added_by"`,
    );
  }
}
