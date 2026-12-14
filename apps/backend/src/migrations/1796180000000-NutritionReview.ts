import { MigrationInterface, QueryRunner } from 'typeorm';

/** ИИ-разбор недели питания: последний на человека, удаляется с аккаунтом. */
export class NutritionReview1796180000000 implements MigrationInterface {
  name = 'NutritionReview1796180000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "nutrition_reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "from" date NOT NULL, "to" date NOT NULL, "stats" jsonb NOT NULL, "result" jsonb NOT NULL, "dataHash" character varying(64) NOT NULL, CONSTRAINT "PK_nutrition_reviews" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_nutrition_reviews_user" ON "nutrition_reviews" ("userId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "nutrition_reviews" ADD CONSTRAINT "FK_nutrition_reviews_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "nutrition_reviews"`);
  }
}
