import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Кто завёл аккаунт (тренер — может выдать клиенту новый код) и когда принята
 * политика конфиденциальности. Старым клиентам тренеров `createdBy`
 * восстанавливаем: связь появилась в ту же минуту, что и аккаунт, и не по
 * приглашению. Политику старые аккаунты примут при следующем входе.
 */
export class AccountPrivacyCreatedBy1796109492461 implements MigrationInterface {
  name = 'AccountPrivacyCreatedBy1796109492461';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "accounts" ADD "createdBy" uuid`);
    await queryRunner.query(
      `ALTER TABLE "accounts" ADD "privacyAcceptedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" ADD CONSTRAINT "FK_accounts_created_by" FOREIGN KEY ("createdBy") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(`
            UPDATE "accounts" a SET "createdBy" = cc."coachId"
            FROM "coach_clients" cc
            WHERE cc."clientId" = a.id
              AND a.role = 'client'
              AND cc."createdAt" BETWEEN a."createdAt" AND a."createdAt" + interval '1 minute'
              AND NOT EXISTS (SELECT 1 FROM "coach_invites" ci WHERE ci."usedBy" = a.id)
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "accounts" DROP CONSTRAINT "FK_accounts_created_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" DROP COLUMN "privacyAcceptedAt"`,
    );
    await queryRunner.query(`ALTER TABLE "accounts" DROP COLUMN "createdBy"`);
  }
}
