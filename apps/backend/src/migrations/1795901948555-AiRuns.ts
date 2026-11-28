import { MigrationInterface, QueryRunner } from 'typeorm';

/** Запуски ИИ по запросу человека (разбор текста): лимит в сутки и ошибки. */
export class AiRuns1795901948555 implements MigrationInterface {
  name = 'AiRuns1795901948555';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "ai_runs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "actorId" uuid NOT NULL, "slot" character varying(40) NOT NULL, "status" character varying(10) NOT NULL, "items" integer NOT NULL DEFAULT '0', "error" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d0d414ef82612836bf9d68248f0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9c183fb6ba5002d6f018974161" ON "ai_runs" ("actorId", "createdAt")`,
    );
    await queryRunner.query(
      `ALTER TABLE "ai_runs" ADD CONSTRAINT "FK_ai_runs_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ai_runs" DROP CONSTRAINT "FK_ai_runs_account"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9c183fb6ba5002d6f018974161"`,
    );
    await queryRunner.query(`DROP TABLE "ai_runs"`);
  }
}
