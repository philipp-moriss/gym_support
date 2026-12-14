import type { Role } from '../auth';

/**
 * Аккаунт: логин генерируется автоматически. Новые аккаунты входят 8-значным
 * кодом без логина; старые — логином и своим 6-значным кодом, как паролем.
 * Сменой кода старый аккаунт переходит на 8 цифр.
 */
export interface AccountRecord {
  id: string;
  login: string;
  role: Role;
  /** Имя для тренера и админки; у клиентов, зарегистрировавшихся сами, — null. */
  name: string | null;
  /** Заблокирован админом: войти нельзя, выданные токены не работают. */
  disabled: boolean;
  /** Анализов ИИ в день (для тренера); null — значение по умолчанию. */
  aiDailyLimit: number | null;
  /** Pro: анализы по фото. Пока включает админ, потом — подписка. */
  pro: boolean;
  /** Растёт при смене кода: токены со старой версией перестают работать. */
  sessionsVersion: number;
  /** 8 — можно входить одним кодом, 6 — старый код, нужен логин. */
  codeDigits: 6 | 8;
  /** Тренер, который завёл аккаунт; null — зарегистрировался сам или завёл админ. */
  createdBy: string | null;
  /** Когда принята политика конфиденциальности; null — ещё не принята. */
  privacyAcceptedAt: Date | null;
  createdAt: Date;
}

export type CodeCheck =
  | { ok: true; account: AccountRecord }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'locked'; retryAfterSec: number };

/** Смена кода: при успехе новый код в открытом виде — показывается один раз. */
export type CodeChange =
  | { ok: true; account: AccountRecord; code: string }
  | Exclude<CodeCheck, { ok: true }>;

export interface AccountPatch {
  name?: string | null;
  disabled?: boolean;
  aiDailyLimit?: number | null;
  pro?: boolean;
}

export const ACCOUNTS = Symbol('ACCOUNTS');

export interface Accounts {
  /** Новый аккаунт. Код в открытом виде возвращается только здесь. */
  create(options?: {
    role?: Role;
    name?: string | null;
    /** Тренер, который заводит клиента. */
    createdBy?: string | null;
    /** Политика принята при регистрации. */
    privacyAccepted?: boolean;
  }): Promise<{ account: AccountRecord; code: string }>;
  /** Проверка кода с ограничением попыток. Неизвестный логин — тот же 'invalid'. */
  verifyCode(login: string, code: string): Promise<CodeCheck>;
  /**
   * Вход одним кодом: аккаунт ищется по HMAC кода. Счётчика попыток нет —
   * неверный код ни к какому аккаунту не относится; подбор режет лимит по IP.
   */
  findByCode(code: string): Promise<CodeCheck>;
  /**
   * Новый код после проверки текущего (тот же лимит попыток, что и при входе).
   * Новый код всегда 8-значный: после смены старый аккаунт входит без логина.
   * sessionsVersion растёт: все выданные токены перестают работать.
   */
  changeCode(id: string, currentCode: string): Promise<CodeChange>;
  /** Новый код без проверки старого — для админки. Токены аккаунта перестают работать. */
  resetCode(id: string): Promise<{ account: AccountRecord; code: string }>;
  /** Политика конфиденциальности принята сейчас. */
  acceptPrivacy(id: string): Promise<AccountRecord>;
  /**
   * Удаление аккаунта после проверки кода (тот же лимит попыток). Всё, что
   * ссылается на аккаунт, удаляется каскадом.
   */
  remove(id: string, code: string): Promise<CodeCheck>;
  findById(id: string): Promise<AccountRecord | null>;
  findByIds(ids: string[]): Promise<AccountRecord[]>;
  list(role: Role): Promise<AccountRecord[]>;
  update(id: string, patch: AccountPatch): Promise<AccountRecord>;
}
