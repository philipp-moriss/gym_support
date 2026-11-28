import {
  HttpException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AI_AGENT, AI_QUOTA, type AiAgent, type AiQuota } from '../../shared';
import { normalizeImport, type ImportDraft } from './program-import';

/**
 * Тренировки текстом → черновик программы через ИИ (слот `program_import`).
 * Только разбор: сохраняет потом человек, после превью.
 */
@Injectable()
export class ProgramImportService {
  private readonly logger = new Logger(ProgramImportService.name);

  constructor(
    @Inject(AI_AGENT) private agent: AiAgent,
    @Inject(AI_QUOTA) private quota: AiQuota,
  ) {}

  async parse(
    userId: string,
    actorId: string,
    text: string,
  ): Promise<ImportDraft & { left: number }> {
    const { left } = await this.quota.assertTextImport(actorId);
    const run = { userId, actorId, slot: 'program_import' as const };
    let draft: ImportDraft;
    try {
      draft = normalizeImport(await this.agent.run('program_import', text));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await this.quota.record({ ...run, status: 'failed', error: message });
      if (e instanceof HttpException) throw e;
      this.logger.warn(`program_import failed: ${message}`);
      throw new ServiceUnavailableException(
        'ИИ сейчас не отвечает. Попробуй ещё раз чуть позже.',
      );
    }
    await this.quota.record({
      ...run,
      status: 'ok',
      items: draft.workouts.reduce((s, w) => s + w.exercises.length, 0),
    });
    return { ...draft, left };
  }
}
