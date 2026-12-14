import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import {
  ACCOUNTS,
  AI_AGENT,
  AI_QUOTA,
  type Accounts,
  type AiAgent,
  type AiQuota,
} from '../../shared';
import { BodyWeight } from '../entities/body-weight.entity';
import { FoodEntry } from '../entities/food-entry.entity';
import { NutritionGoal } from '../entities/nutrition-goal.entity';
import { NutritionReview } from '../entities/nutrition-review.entity';
import {
  MIN_LOGGED_DAYS,
  addDays,
  buildWeekSummary,
  normalizeWeekReview,
  REVIEW_DAYS,
  type WeekReviewResult,
  type WeekSummary,
} from './week-review';

const FAILED = 'Не получилось разобрать неделю. Попробуй ещё раз чуть позже.';

export interface ReviewView {
  from: string;
  to: string;
  createdAt: Date;
  stats: NutritionReview['stats'];
  result: WeekReviewResult;
}

/**
 * ИИ-разбор недели питания (Pro): сервер считает цифры недели, агент
 * ultra-ai пишет, что хорошо и что улучшить. Хранится последний разбор.
 */
@Injectable()
export class NutritionReviewService {
  private readonly logger = new Logger(NutritionReviewService.name);

  constructor(
    @InjectRepository(FoodEntry) private entries: Repository<FoodEntry>,
    @InjectRepository(NutritionGoal) private goals: Repository<NutritionGoal>,
    @InjectRepository(BodyWeight) private weights: Repository<BodyWeight>,
    @InjectRepository(NutritionReview)
    private reviews: Repository<NutritionReview>,
    @Inject(AI_AGENT) private agent: AiAgent,
    @Inject(AI_QUOTA) private quota: AiQuota,
    @Inject(ACCOUNTS) private accounts: Accounts,
  ) {}

  /** Последний разбор; `stale` — записи той недели с тех пор менялись. */
  async latest(userId: string) {
    const row = await this.reviews.findOneBy({ userId });
    if (!row) return { review: null, stale: false };
    const summary = await this.summary(userId, row.to);
    return { review: view(row), stale: hash(summary) !== row.dataHash };
  }

  /** Разобрать 7 дней по `to` включительно (обычно — по вчера). */
  async run(userId: string, to: string) {
    const account = await this.accounts.findById(userId);
    if (!account?.pro)
      throw new ForbiddenException('Разбор недели доступен в Pro');
    const summary = await this.summary(userId, to);
    if (summary.loggedDays < MIN_LOGGED_DAYS)
      throw new BadRequestException(
        `Нужны записи хотя бы за ${MIN_LOGGED_DAYS} дня из 7 — сейчас ${summary.loggedDays}`,
      );
    const { left } = await this.quota.assertNutritionReview(userId);

    const record = { userId, actorId: userId, slot: 'nutrition_week' as const };
    let result: WeekReviewResult;
    try {
      const reply = await this.agent.run(
        'nutrition_week',
        JSON.stringify(summary),
      );
      result = normalizeWeekReview(reply, summary);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await this.quota.record({ ...record, status: 'failed', error: message });
      if (e instanceof HttpException) throw e;
      this.logger.warn(`nutrition_week failed: ${message}`);
      throw new ServiceUnavailableException(FAILED);
    }
    await this.quota.record({
      ...record,
      status: 'ok',
      items: result.good.length + result.improve.length,
    });

    const cur = await this.reviews.findOneBy({ userId });
    const row = await this.reviews.save({
      ...(cur ?? this.reviews.create({ userId })),
      from: summary.from,
      to: summary.to,
      stats: statsOf(summary),
      result,
      dataHash: hash(summary),
    });
    return { review: view(row), stale: false, left };
  }

  private async summary(userId: string, to: string): Promise<WeekSummary> {
    const from = addDays(to, -(REVIEW_DAYS - 1));
    const [entries, goal, weights] = await Promise.all([
      this.entries.find({
        where: { userId, date: Between(from, to) },
        order: { date: 'ASC', createdAt: 'ASC' },
      }),
      this.goals.findOneBy({ userId }),
      this.weights.find({ where: { userId, date: Between(from, to) } }),
    ]);
    return buildWeekSummary({
      to,
      entries,
      goal: goal
        ? {
            kcal: goal.kcal,
            protein: goal.protein,
            fat: goal.fat,
            carbs: goal.carbs,
            aim: goal.profile?.aim ?? null,
          }
        : null,
      weights: weights.map((w) => ({ date: w.date, kg: w.kg })),
    });
  }
}

/** Цифры недели без списка еды: их и храним. */
const statsOf = ({ days: _d, topFoods: _t, ...stats }: WeekSummary) => stats;

const hash = (summary: WeekSummary) =>
  createHash('sha256').update(JSON.stringify(summary)).digest('hex');

const view = (row: NutritionReview): ReviewView => ({
  from: row.from,
  to: row.to,
  createdAt: row.updatedAt,
  stats: row.stats,
  result: row.result,
});
