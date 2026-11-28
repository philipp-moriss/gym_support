import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import type { AiQuota, AiRunRecord, AiSlot } from '../../shared';
import { AiRun } from '../entities/ai-run.entity';

const DAY_MS = 86_400_000;

/** Разборы текста (программа, дневник) — общий лимит на человека в сутки. */
const TEXT_SLOTS: AiSlot[] = ['program_import', 'journal_import'];

@Injectable()
export class QuotaService implements AiQuota {
  private readonly limit: number;

  constructor(
    @InjectRepository(AiRun) private runs: Repository<AiRun>,
    config: ConfigService,
  ) {
    this.limit = Number(config.get('AI_IMPORT_DAILY_LIMIT', 10));
  }

  async assertTextImport(actorId: string) {
    const recent = await this.runs.find({
      where: {
        actorId,
        slot: In(TEXT_SLOTS),
        createdAt: MoreThan(new Date(Date.now() - DAY_MS)),
      },
      order: { createdAt: 'ASC' },
      select: { id: true, createdAt: true },
    });
    if (recent.length < this.limit)
      return { left: this.limit - recent.length - 1 };
    const freeAt =
      recent[recent.length - this.limit].createdAt.getTime() + DAY_MS;
    throw new HttpException(
      {
        statusCode: 429,
        message: 'Разборы на сегодня закончились',
        retryAfterSec: Math.max(1, Math.ceil((freeAt - Date.now()) / 1000)),
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  async record(run: AiRunRecord) {
    await this.runs.insert({
      ...run,
      error: run.error?.slice(0, 1000) ?? null,
    });
  }
}
