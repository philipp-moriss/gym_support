import { MigrationInterface, QueryRunner } from 'typeorm';

/** Общая база штрихкодов: Open Food Facts и внесённое пользователями. */
export class FoodBarcodes1795902949040 implements MigrationInterface {
  name = 'FoodBarcodes1795902949040';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "food_barcodes" ("code" character varying(14) NOT NULL, "name" character varying(120) NOT NULL, "kcal" numeric(5,1) NOT NULL, "protein" numeric(4,1) NOT NULL, "fat" numeric(4,1) NOT NULL, "carbs" numeric(4,1) NOT NULL, "portion" integer, "source" character varying(8) NOT NULL, "addedBy" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_9d2dfcbf32f387d2304e5de40e7" PRIMARY KEY ("code"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "food_barcodes"`);
  }
}
