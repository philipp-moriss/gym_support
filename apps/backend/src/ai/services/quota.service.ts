import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import type { AiQuota, AiRunRecord, AiSlot } from '../../shared';
import { AiRun } from '../entities/ai-run.entity';

const DAY_MS = 86_400_000;

/** Разборы текста (программа, дневник) — общий лимит на человека в сутки. */
const TEXT_SLOTS: AiSlot[] = ['program_import', 'journal_import'];
/**
 * Фото (еда, разбор продукта, этикетка) — отдельно и общим счётом: их делают каждый
 * день, по нескольку раз, и стоят они одинаково.
 */
const PHOTO_SLOTS: AiSlot[] = [
  'food_photo',
  'product_check',
  'nutrition_label',
];

@Injectable()
export class QuotaService implements AiQuota {
  private readonly limit: number;
  private readonly photoLimit: number;
  private readonly reviewLimit: number;

  constructor(
    @InjectRepository(AiRun) private runs: Repository<AiRun>,
    config: ConfigService,
  ) {
    this.limit = Number(config.get('AI_IMPORT_DAILY_LIMIT', 10));
    this.photoLimit = Number(config.get('AI_PHOTO_DAILY_LIMIT', 30));
    // Разбор недели: обычно раз в день; второй — на случай сбоя агента.
    this.reviewLimit = Number(config.get('AI_NUTRITION_REVIEW_DAILY_LIMIT', 2));
  }

  assertTextImport(actorId: string) {
    return this.assertDaily(actorId, TEXT_SLOTS, this.limit);
  }

  assertFoodPhoto(actorId: string) {
    return this.assertDaily(
      actorId,
      PHOTO_SLOTS,
      this.photoLimit,
      'Фото на сегодня закончились',
    );
  }

  assertNutritionReview(actorId: string) {
    return this.assertDaily(
      actorId,
      ['nutrition_week'],
      this.reviewLimit,
      'Разбор недели на сегодня уже был — загляни завтра',
    );
  }

  /** Сколько запусков этих слотов за сутки; лимит исчерпан — 429 со сроком. */
  private async assertDaily(
    actorId: string,
    slots: AiSlot[],
    limit: number,
    message = 'Разборы на сегодня закончились',
  ) {
    const recent = await this.runs.find({
      where: {
        actorId,
        slot: In(slots),
        createdAt: MoreThan(new Date(Date.now() - DAY_MS)),
      },
      order: { createdAt: 'ASC' },
      select: { id: true, createdAt: true },
    });
    if (recent.length < limit) return { left: limit - recent.length - 1 };
    const freeAt = recent[recent.length - limit].createdAt.getTime() + DAY_MS;
    throw new HttpException(
      {
        statusCode: 429,
        message,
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
