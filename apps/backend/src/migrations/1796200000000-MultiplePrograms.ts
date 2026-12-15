import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Несколько программ у клиента. Существующая программа каждого аккаунта
 * становится активной «Моя программа». down оставляет только активные
 * программы: неактивные удаляются вместе с упражнениями.
 */
export class MultiplePrograms1796200000000 implements MigrationInterface {
  name = 'MultiplePrograms1796200000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE TABLE "programs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "title" character varying(60) NOT NULL, "active" boolean NOT NULL DEFAULT false, "pausedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_programs" PRIMARY KEY ("id"))`,
    );
    await q.query(`CREATE INDEX "IDX_programs_user" ON "programs" ("userId")`);
    await q.query(
      `CREATE UNIQUE INDEX "IDX_programs_active" ON "programs" ("userId") WHERE "active"`,
    );
    await q.query(
      `ALTER TABLE "programs" ADD CONSTRAINT "FK_programs_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Перенос: у кого есть настройки или упражнения — активная «Моя программа».
    await q.query(
      `INSERT INTO "programs" ("userId", "title", "active")
       SELECT u."userId", 'Моя программа', true FROM (
         SELECT "userId" FROM "program_settings"
         UNION SELECT "userId" FROM "exercises"
       ) u`,
    );

    // program_settings: ПК — programId.
    await q.query(`ALTER TABLE "program_settings" ADD "programId" uuid`);
    await q.query(
      `UPDATE "program_settings" s SET "programId" = p."id" FROM "programs" p WHERE p."userId" = s."userId"`,
    );
    await q.query(
      `ALTER TABLE "program_settings" ALTER COLUMN "programId" SET NOT NULL`,
    );
    await q.query(
      `ALTER TABLE "program_settings" DROP CONSTRAINT "PK_75ed2e298000b8815669fe55758"`,
    );
    await q.query(
      `ALTER TABLE "program_settings" ADD CONSTRAINT "PK_program_settings" PRIMARY KEY ("programId")`,
    );
    await q.query(
      `CREATE INDEX "IDX_program_settings_user" ON "program_settings" ("userId")`,
    );
    await q.query(
      `ALTER TABLE "program_settings" ADD CONSTRAINT "FK_program_settings_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // exercises: ПК — (programId, id).
    await q.query(`ALTER TABLE "exercises" ADD "programId" uuid`);
    await q.query(
      `UPDATE "exercises" e SET "programId" = p."id" FROM "programs" p WHERE p."userId" = e."userId"`,
    );
    await q.query(
      `ALTER TABLE "exercises" ALTER COLUMN "programId" SET NOT NULL`,
    );
    await q.query(
      `ALTER TABLE "exercises" DROP CONSTRAINT "PK_bc20364693847216dd6e821f7ac"`,
    );
    await q.query(
      `ALTER TABLE "exercises" ADD CONSTRAINT "PK_exercises" PRIMARY KEY ("programId", "id")`,
    );
    await q.query(
      `CREATE INDEX "IDX_exercises_user" ON "exercises" ("userId")`,
    );
    await q.query(
      `ALTER TABLE "exercises" ADD CONSTRAINT "FK_exercises_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // program_changes: в какой программе правка.
    await q.query(
      `ALTER TABLE "program_changes" ADD "programId" uuid, ADD "program" character varying(60)`,
    );
    await q.query(
      `UPDATE "program_changes" c SET "programId" = p."id", "program" = p."title" FROM "programs" p WHERE p."userId" = c."userId"`,
    );
    await q.query(
      `ALTER TABLE "program_changes" ADD CONSTRAINT "FK_program_changes_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );

    // ai_analyses: правки ИИ применяются к программе, по которой строился анализ.
    await q.query(`ALTER TABLE "ai_analyses" ADD "programId" uuid`);
    // Старые анализы строились по единственной программе — она теперь активная.
    await q.query(
      `UPDATE "ai_analyses" a SET "programId" = p."id" FROM "programs" p WHERE p."userId" = a."clientId" AND p."active"`,
    );
    await q.query(
      `ALTER TABLE "ai_analyses" ADD CONSTRAINT "FK_ai_analyses_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );

    await q.query(
      `CREATE TABLE "program_days" ("userId" uuid NOT NULL, "date" date NOT NULL, "programId" uuid NOT NULL, CONSTRAINT "PK_program_days" PRIMARY KEY ("userId"))`,
    );
    await q.query(
      `ALTER TABLE "program_days" ADD CONSTRAINT "FK_program_days_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await q.query(
      `ALTER TABLE "program_days" ADD CONSTRAINT "FK_program_days_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "program_days"`);
    await q.query(
      `ALTER TABLE "ai_analyses" DROP CONSTRAINT "FK_ai_analyses_program"`,
    );
    await q.query(`ALTER TABLE "ai_analyses" DROP COLUMN "programId"`);
    // У кого нет активной — активной становится самая старая, чтобы не потерять всё.
    await q.query(
      `UPDATE "programs" SET "active" = true WHERE "id" IN (
         SELECT DISTINCT ON ("userId") "id" FROM "programs" p
          WHERE NOT EXISTS (
            SELECT 1 FROM "programs" a WHERE a."userId" = p."userId" AND a."active"
          )
          ORDER BY "userId", "createdAt"
       )`,
    );
    // Остаются только активные программы: у аккаунта снова одна.
    await q.query(`DELETE FROM "programs" WHERE NOT "active"`);

    await q.query(
      `ALTER TABLE "program_changes" DROP CONSTRAINT "FK_program_changes_program"`,
    );
    await q.query(
      `ALTER TABLE "program_changes" DROP COLUMN "program", DROP COLUMN "programId"`,
    );

    await q.query(
      `ALTER TABLE "exercises" DROP CONSTRAINT "FK_exercises_program"`,
    );
    await q.query(`DROP INDEX "IDX_exercises_user"`);
    await q.query(`ALTER TABLE "exercises" DROP CONSTRAINT "PK_exercises"`);
    await q.query(
      `ALTER TABLE "exercises" ADD CONSTRAINT "PK_bc20364693847216dd6e821f7ac" PRIMARY KEY ("userId", "id")`,
    );
    await q.query(`ALTER TABLE "exercises" DROP COLUMN "programId"`);

    await q.query(
      `ALTER TABLE "program_settings" DROP CONSTRAINT "FK_program_settings_program"`,
    );
    await q.query(`DROP INDEX "IDX_program_settings_user"`);
    await q.query(
      `ALTER TABLE "program_settings" DROP CONSTRAINT "PK_program_settings"`,
    );
    await q.query(
      `ALTER TABLE "program_settings" ADD CONSTRAINT "PK_75ed2e298000b8815669fe55758" PRIMARY KEY ("userId")`,
    );
    await q.query(`ALTER TABLE "program_settings" DROP COLUMN "programId"`);

    await q.query(`DROP TABLE "programs"`);
  }
}
