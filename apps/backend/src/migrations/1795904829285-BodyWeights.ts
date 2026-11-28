import { MigrationInterface, QueryRunner } from 'typeorm';

/** Вес тела по дням: одна запись на день. */
export class BodyWeights1795904829285 implements MigrationInterface {
  name = 'BodyWeights1795904829285';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "body_weights" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "date" date NOT NULL, "kg" numeric(5,1) NOT NULL, CONSTRAINT "PK_0bae3fe8a604443f746bfb37b6b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_65f07c38e77b741a814bd2840b" ON "body_weights" ("userId", "date")`,
    );
    await queryRunner.query(
      `ALTER TABLE "body_weights" ADD CONSTRAINT "FK_body_weights_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "body_weights" DROP CONSTRAINT "FK_body_weights_account"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_65f07c38e77b741a814bd2840b"`,
    );
    await queryRunner.query(`DROP TABLE "body_weights"`);
  }
}
