import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ACCOUNTS,
  PROGRAM_SEEDER,
  type AccountRecord,
  type Accounts,
  type AuthUser,
  type ProgramSeeder,
  type ProgramTemplate,
} from '../../shared';
import { SessionsService } from './sessions.service';

/** Полезная нагрузка access-токена. */
export interface AccessTokenPayload {
  sub: string;
  /** AccountRecord.sessionsVersion на момент выдачи. */
  ver: number;
}

export const toMe = ({
  id,
  login,
  role,
  name,
  codeDigits,
  privacyAcceptedAt,
  pro,
  createdAt,
}: AccountRecord) => ({
  id,
  login,
  role,
  name,
  codeDigits,
  /** false — показать политику и попросить согласие (старые и заведённые тренером). */
  privacyAccepted: privacyAcceptedAt != null,
  /** Pro: анализы по фото — без него клиент их не показывает. */
  pro,
  createdAt,
});

const tooManyAttempts = (retryAfterSec: number) =>
  new HttpException(
    { statusCode: 429, message: 'Too many attempts', retryAfterSec },
    HttpStatus.TOO_MANY_REQUESTS,
  );

/**
 * Регистрация и вход. Ошибка неверного кода всегда одна и та же, чтобы не
 * подсказывать, существует ли логин; блокировка отвечает 429 со сроком.
 */
@Injectable()
export class AuthService {
  constructor(
    @Inject(ACCOUNTS) private accounts: Accounts,
    @Inject(PROGRAM_SEEDER) private program: ProgramSeeder,
    private sessions: SessionsService,
    private jwt: JwtService,
  ) {}

  async register(
    template: ProgramTemplate = 'back',
    userAgent?: string,
    name?: string | null,
  ) {
    const { account, code } = await this.accounts.create({
      privacyAccepted: true,
      name: name?.trim() || null,
    });
    await this.program.seed(account.id, template);
    return { ...(await this.issue(account, userAgent)), code };
  }

  async loginWithCode(login: string, code: string, userAgent?: string) {
    const check = await this.accounts.verifyCode(login, code);
    if (check.ok) return this.issue(check.account, userAgent);
    if (check.reason === 'locked') throw tooManyAttempts(check.retryAfterSec);
    throw new UnauthorizedException('Invalid login or code');
  }

  /** Вход одним 8-значным кодом, без логина. */
  async loginByCode(code: string, userAgent?: string) {
    const check = await this.accounts.findByCode(code);
    if (check.ok) return this.issue(check.account, userAgent);
    if (check.reason === 'locked') throw tooManyAttempts(check.retryAfterSec);
    throw new UnauthorizedException('Invalid code');
  }

  /**
   * Смена кода вошедшим пользователем. Неверный текущий код — 403, а не 401:
   * токен при этом в порядке, клиенту не нужно его обновлять и повторять запрос.
   * Старые токены (и этого устройства) больше не работают — отдаём новую пару.
   */
  async changeCode(current: AuthUser, currentCode: string, userAgent?: string) {
    const change = await this.accounts.changeCode(current.id, currentCode);
    if (change.ok) {
      return {
        ...(await this.issue(change.account, userAgent)),
        code: change.code,
      };
    }
    if (change.reason === 'locked') throw tooManyAttempts(change.retryAfterSec);
    throw new ForbiddenException('Invalid code');
  }

  async refresh(refreshToken: string, userAgent?: string) {
    const session = await this.sessions.consume(refreshToken);
    const account = await this.accounts.findById(session.userId);
    if (
      !account ||
      account.disabled ||
      account.sessionsVersion !== session.userSessionsVersion
    ) {
      throw new UnauthorizedException();
    }
    return this.issue(account, userAgent);
  }

  logout(refreshToken: string) {
    return this.sessions.revoke(refreshToken);
  }

  async acceptPrivacy(current: AuthUser) {
    return toMe(await this.accounts.acceptPrivacy(current.id));
  }

  /**
   * Удаление своего аккаунта со всеми данными. Нужен текущий код: токен мог
   * остаться на чужом телефоне. Неверный код — 403, как при смене кода.
   */
  async deleteAccount(current: AuthUser, code: string) {
    const check = await this.accounts.remove(current.id, code);
    if (check.ok) return;
    if (check.reason === 'locked') throw tooManyAttempts(check.retryAfterSec);
    throw new ForbiddenException('Invalid code');
  }

  /** Своё имя; пустое — убрать (останется логин). */
  async rename(current: AuthUser, name: string | null) {
    return toMe(await this.accounts.update(current.id, { name }));
  }

  async me(current: AuthUser) {
    const account = await this.accounts.findById(current.id);
    if (!account) throw new UnauthorizedException();
    return toMe(account);
  }

  private async issue(account: AccountRecord, userAgent?: string) {
    const payload: AccessTokenPayload = {
      sub: account.id,
      ver: account.sessionsVersion,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      refreshToken: await this.sessions.create(
        account.id,
        account.sessionsVersion,
        userAgent,
      ),
      user: toMe(account),
    };
  }
}
