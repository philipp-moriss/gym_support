import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { ProgramActor, ProgramTemplate } from '../../shared';
import { ProgramDay } from '../entities/program-day.entity';
import { ProgramSettings } from '../entities/program-settings.entity';
import { Program } from '../entities/program.entity';
import { templates } from '../templates';
import { foreign, logChanges } from './change-log';
import { MAX_PROGRAMS, normalizeTitle, resumeStartDate } from './programs';
import { ProgramService } from './program.service';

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
    @InjectRepository(Program) private programs: Repository<Program>,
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
    const p = await this.program.programOf(userId, id);
    const title = normalizeTitle(raw);
    await this.programs.update(p.id, { title });
    if (foreign(userId, actor) && title !== p.title)
      await logChanges(
        this.db.manager,
        userId,
        { id: p.id, title },
        actor,
        null,
        [{ field: 'program-title', before: p.title, after: title }],
      );
    return { id: p.id, title, active: p.active };
  }

  /**
   * Сделать активной. Прежняя активная встаёт на паузу; у новой цикл
   * сдвигается на целые недели паузы. «На сегодня» сбрасывается.
   */
  async activate(userId: string, id: string, actor?: ProgramActor) {
    const target = await this.program.programOf(userId, id);
    if (!target.active)
      await this.db.transaction(async (m) => {
        const now = new Date();
        const current = await m.findOneBy(Program, { userId, active: true });
        if (current)
          await m.update(Program, current.id, { active: false, pausedAt: now });
        const settings = await m.findOneBy(ProgramSettings, {
          programId: target.id,
        });
        if (settings?.cycleStartedAt && target.pausedAt)
          await m.update(
            ProgramSettings,
            { programId: target.id },
            {
              startDate: resumeStartDate(
                settings.startDate,
                target.pausedAt,
                now,
              ),
            },
          );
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
    return this.program.get(userId, target.id);
  }

  async remove(userId: string, id: string, actor?: ProgramActor) {
    const p = await this.program.programOf(userId, id);
    if (p.active)
      throw new ConflictException('Активную программу удалить нельзя');
    await this.db.transaction(async (m) => {
      await m.delete(Program, p.id);
      if (foreign(userId, actor))
        await logChanges(m, userId, { id: null, title: p.title }, actor, null, [
          { field: 'program-removed', before: p.title, after: null },
        ]);
    });
  }

  /** «Сегодня по другой программе»; null или активная — убрать. */
  async setToday(userId: string, date: string, programId: string | null) {
    const p = programId
      ? await this.program.programOf(userId, programId)
      : null;
    if (!p || p.active) {
      await this.days.delete({ userId });
      return null;
    }
    await this.days.upsert({ userId, date, programId: p.id }, ['userId']);
    return { date, programId: p.id };
  }
}
