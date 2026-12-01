import { MigrationInterface, QueryRunner } from 'typeorm';

/** Заметки к тренировкам по дням: одна на день, удаляются вместе с аккаунтом. */
export class DayNotes1796119201828 implements MigrationInterface {
  name = 'DayNotes1796119201828';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "day_notes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "date" date NOT NULL, "text" text NOT NULL, CONSTRAINT "PK_177213eab8addb670a389ded96c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_9aeb4ff1041f36530c1a6499b5" ON "day_notes"  ("userId", "date") `,
    );
    await queryRunner.query(
      `ALTER TABLE "day_notes" ADD CONSTRAINT "FK_day_notes_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "day_notes" DROP CONSTRAINT "FK_day_notes_account"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9aeb4ff1041f36530c1a6499b5"`,
    );
    await queryRunner.query(`DROP TABLE "day_notes"`);
  }
}
