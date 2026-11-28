import {
  HttpException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AI_AGENT, AI_QUOTA, type AiAgent, type AiQuota } from '../../shared';
import {
  normalizeJournalImport,
  type JournalImportDraft,
} from './journal-import';

/**
 * Сделанные тренировки текстом → записи дневника через ИИ (`journal_import`).
 * Только разбор: сохраняют потом обычным импортом, после превью.
 */
@Injectable()
export class JournalImportService {
  private readonly logger = new Logger(JournalImportService.name);

  constructor(
    @Inject(AI_AGENT) private agent: AiAgent,
    @Inject(AI_QUOTA) private quota: AiQuota,
  ) {}

  /** `today` — дата клиента: «вчера» и год без даты считаются от неё. */
  async parse(
    userId: string,
    text: string,
    today: string,
  ): Promise<JournalImportDraft & { left: number }> {
    const { left } = await this.quota.assertTextImport(userId);
    const run = { userId, actorId: userId, slot: 'journal_import' as const };
    let draft: JournalImportDraft;
    try {
      const reply = await this.agent.run(
        'journal_import',
        `Сегодня: ${today}\n\n${text}`,
      );
      draft = normalizeJournalImport(reply, today);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await this.quota.record({ ...run, status: 'failed', error: message });
      if (e instanceof HttpException) throw e;
      this.logger.warn(`journal_import failed: ${message}`);
      throw new ServiceUnavailableException(
        'ИИ сейчас не отвечает. Попробуй ещё раз чуть позже.',
      );
    }
    await this.quota.record({
      ...run,
      status: 'ok',
      items: draft.entries.length,
    });
    return { ...draft, left };
  }
}
