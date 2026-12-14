import { MigrationInterface, QueryRunner } from 'typeorm';

/** Pro у аккаунта: анализы по фото. Пока включает админ. */
export class AccountPro1796160000000 implements MigrationInterface {
  name = 'AccountPro1796160000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "accounts" ADD "pro" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "accounts" DROP COLUMN "pro"`);
  }
}
