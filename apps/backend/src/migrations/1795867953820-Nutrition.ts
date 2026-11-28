import { MigrationInterface, QueryRunner } from 'typeorm';

export class Nutrition1795867953820 implements MigrationInterface {
  name = 'Nutrition1795867953820';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "food_entries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "date" date NOT NULL, "name" character varying(120) NOT NULL, "grams" integer NOT NULL, "kcal" numeric(5,1) NOT NULL, "protein" numeric(4,1) NOT NULL, "fat" numeric(4,1) NOT NULL, "carbs" numeric(4,1) NOT NULL, CONSTRAINT "PK_9ff4018d66bc4142ac2222a3ad0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2e74a8457e1b9e2fc57c3d23b2" ON "food_entries"  ("userId", "date") `,
    );
    await queryRunner.query(
      `CREATE TABLE "nutrition_goals" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "kcal" integer NOT NULL, "protein" integer NOT NULL, "fat" integer NOT NULL, "carbs" integer NOT NULL, "profile" jsonb, CONSTRAINT "PK_843d6ec58065c4f34aabc9052a3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_38c293dfb926e977aa2303fb32" ON "nutrition_goals"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "food_products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "name" character varying(120) NOT NULL, "kcal" numeric(5,1) NOT NULL, "protein" numeric(4,1) NOT NULL, "fat" numeric(4,1) NOT NULL, "carbs" numeric(4,1) NOT NULL, CONSTRAINT "PK_3aca8796e89325904061ed18b12" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_e8b2fc4b7118b6d96793a7b43c" ON "food_products"  ("userId", "name") `,
    );
    await queryRunner.query(
      `ALTER TABLE "food_entries" ADD CONSTRAINT "FK_food_entries_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "nutrition_goals" ADD CONSTRAINT "FK_nutrition_goals_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "food_products" ADD CONSTRAINT "FK_food_products_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "food_products" DROP CONSTRAINT "FK_food_products_account"`,
    );
    await queryRunner.query(
      `ALTER TABLE "nutrition_goals" DROP CONSTRAINT "FK_nutrition_goals_account"`,
    );
    await queryRunner.query(
      `ALTER TABLE "food_entries" DROP CONSTRAINT "FK_food_entries_account"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e8b2fc4b7118b6d96793a7b43c"`,
    );
    await queryRunner.query(`DROP TABLE "food_products"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_38c293dfb926e977aa2303fb32"`,
    );
    await queryRunner.query(`DROP TABLE "nutrition_goals"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2e74a8457e1b9e2fc57c3d23b2"`,
    );
    await queryRunner.query(`DROP TABLE "food_entries"`);
  }
}
