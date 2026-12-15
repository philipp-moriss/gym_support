import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { ProgramActor, ProgramTemplate } from '../../shared';
import { ProgramDay } from '../entities/program-day.entity';
import { Program } from '../entities/program.entity';
import { templates } from '../templates';
import { foreign, logChanges } from './change-log';
import { MAX_PROGRAMS, normalizeTitle } from './programs';
import { ProgramService } from './program.service';

/** Правки программ одного аккаунта — по очереди (до конца транзакции). */
const lockAccount = (m: EntityManager, userId: string) =>
  m.query('SELECT pg_advisory_xact_lock(hashtext($1))', [userId]);

/** Программа в списке: без упражнений, только их число. */
export interface SummaryRow {
  id: string;
  title: string;
  active: boolean;
  createdAt: Date;
  exercises: number;
}

/**
 * Программы клиента: список, новая из шаблона, название, активная,
 * удаление, «на сегодня». Действия тренера пишутся в журнал правок.
 */
@Injectable()
export class ProgramsService {
  constructor(
    @InjectRepository(ProgramDay) private days: Repository<ProgramDay>,
    @InjectDataSource() private db: DataSource,
    private program: ProgramService,
  ) {}

  async list(userId: string) {
    // Аккаунт без программ получает пустую — как GET /program.
    await this.program.programOf(userId);
    const programs: SummaryRow[] = await this.db.query(
      `SELECT p."id", p."title", p."active", p."createdAt",
              (count(e."id") FILTER (WHERE e."alternativeOf" IS NULL))::int AS "exercises"
         FROM "programs" p
         LEFT JOIN "exercises" e ON e."programId" = p."id"
        WHERE p."userId" = $1
        GROUP BY p."id"
        ORDER BY p."createdAt", p."id"`,
      [userId],
    );
    const day = await this.days.findOneBy({ userId });
    return {
      programs,
      today: day ? { date: day.date, programId: day.programId } : null,
    };
  }

  async create(
    userId: string,
    dto: { title: string; template: ProgramTemplate },
    actor?: ProgramActor,
  ): Promise<SummaryRow> {
    const title = normalizeTitle(dto.title);
    await this.program.programOf(userId);
    return this.db.transaction(async (m) => {
      await lockAccount(m, userId);
      if ((await m.countBy(Program, { userId })) >= MAX_PROGRAMS)
        throw new ConflictException(`Не больше ${MAX_PROGRAMS} программ`);
      const p = await this.program.createProgram(
        m,
        userId,
        title,
        dto.template,
        false,
      );
      if (foreign(userId, actor))
        await logChanges(m, userId, p, actor, null, [
          { field: 'program-added', before: null, after: title },
        ]);
      return {
        id: p.id,
        title: p.title,
        active: p.active,
        createdAt: p.createdAt,
        exercises: templates[dto.template].exercises.filter(
          (e) => !e.alternativeOf,
        ).length,
      };
    });
  }

  async rename(userId: string, id: string, raw: string, actor?: ProgramActor) {
    await this.program.programOf(userId, id);
    const title = normalizeTitle(raw);
    return this.db.transaction(async (m) => {
      const p = await this.lockedProgram(m, userId, id);
      await m.update(Program, p.id, { title });
      if (foreign(userId, actor) && title !== p.title)
        await logChanges(m, userId, { id: p.id, title }, actor, null, [
          { field: 'program-title', before: p.title, after: title },
        ]);
      return { id: p.id, title, active: p.active };
    });
  }

  /**
   * Сделать активной. Прежняя активная встаёт на паузу; у новой цикл
   * сдвигается на целые недели паузы. «На сегодня» сбрасывается.
   */
  async activate(userId: string, id: string, actor?: ProgramActor) {
    await this.program.programOf(userId, id);
    await this.db.transaction(async (m) => {
      // Решаем по данным под блокировкой: повторная активация ничего не сдвигает.
      const target = await this.lockedProgram(m, userId, id);
      if (target.active) return;
      const now = new Date();
      const current = await m.findOneBy(Program, { userId, active: true });
      if (current)
        await m.update(Program, current.id, { active: false, pausedAt: now });
      await this.program.resumeCycle(m, target, now);
      await m.update(Program, target.id, { active: true, pausedAt: null });
      await m.delete(ProgramDay, { userId });
      if (foreign(userId, actor))
        await logChanges(m, userId, target, actor, null, [
          {
            field: 'program-active',
            before: current?.title ?? null,
            after: target.title,
          },
        ]);
    });
    return this.program.get(userId, id);
  }

  async remove(userId: string, id: string, actor?: ProgramActor) {
    await this.program.programOf(userId, id);
    await this.db.transaction(async (m) => {
      const p = await this.lockedProgram(m, userId, id);
      if (p.active)
        throw new ConflictException('Активную программу удалить нельзя');
      await m.delete(Program, p.id);
      if (foreign(userId, actor))
        await logChanges(m, userId, { id: null, title: p.title }, actor, null, [
          { field: 'program-removed', before: p.title, after: null },
        ]);
    });
  }

  /**
   * Программы аккаунта меняются по одной: блокировка до конца транзакции,
   * затем свежая строка программы (удалили параллельно — 404).
   */
  private async lockedProgram(m: EntityManager, userId: string, id: string) {
    await lockAccount(m, userId);
    const p = await m.findOneBy(Program, { id, userId });
    if (!p) throw new NotFoundException('Программа не найдена');
    return p;
  }

  /** «Сегодня по другой программе»; null или активная — убрать. */
  async setToday(userId: string, date: string, programId: string | null) {
    const p = programId
      ? await this.program.programOf(userId, programId)
      : null;
    if (!p || p.active) {
      await this.days.delete({ userId });
      return { today: null };
    }
    await this.days.upsert({ userId, date, programId: p.id }, ['userId']);
    return { today: { date, programId: p.id } };
  }
}
