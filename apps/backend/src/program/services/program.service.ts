import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { randomBytes } from 'crypto';
import {
  DataSource,
  EntityManager,
  IsNull,
  QueryFailedError,
  Repository,
} from 'typeorm';
import type {
  ExerciseChange,
  ProgramAccess,
  ProgramActor,
  ProgramSeeder,
  ProgramTemplate,
} from '../../shared';
import type {
  CreateExerciseDto,
  UpdateExerciseDto,
  UpdateSettingsDto,
} from '../dto/program.dto';
import { Exercise } from '../entities/exercise.entity';
import { ProgramChange } from '../entities/program-change.entity';
import { ProgramDay } from '../entities/program-day.entity';
import { ProgramSettings } from '../entities/program-settings.entity';
import { Program } from '../entities/program.entity';
import { TEMPLATE_CATALOG_SLUGS } from '../catalog-media';
import { TEMPLATE_TITLES, templates } from '../templates';
import { foreign, logChanges } from './change-log';
import { resumeStartDate } from './programs';
import {
  normalizeImport,
  stepFor,
  type ImportedExercise,
  type ImportedWorkout,
} from './program-import';
import { diffExercise, diffSettings, formatWeeks } from './changes';

/**
 * Понедельник текущей недели по UTC — черновой старт: пока не было тренировки,
 * неделя всё равно 1-я, а первая запись ставит старт на свою неделю (startCycle).
 */
const thisMonday = () => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

const view = ({
  userId: _userId,
  programId: _programId,
  createdAt: _c,
  updatedAt: _u,
  ...rest
}: Exercise) => rest;
const changeView = ({ userId: _userId, ...rest }: ProgramChange) => rest;
const settingsView = ({
  userId: _userId,
  programId: _programId,
  updatedAt: _u,
  cycleStartedAt,
  ...rest
}: ProgramSettings) => ({ ...rest, cycleStarted: cycleStartedAt !== null });
const programRef = ({ id, title, active }: Program) => ({ id, title, active });

/** Понедельник недели даты YYYY-MM-DD. */
const mondayOf = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/** Нарушение уникальности в Postgres (23505). */
const isUniqueViolation = (e: unknown) =>
  e instanceof QueryFailedError &&
  (e.driverError as { code?: string } | undefined)?.code === '23505';

/** Фото и «Как делать» из каталога — упражнениям с тем же названием, если у них пусто. */
export const fillTechniqueFromCatalog = (m: EntityManager, userId?: string) =>
  m.query(
    `UPDATE "exercises" e SET "images" = c."images", "howTo" = c."howTo"
       FROM "exercise_catalog" c
      WHERE NOT c."hidden"
        AND (e."name" = c."name" OR c."slug" = ($1::jsonb ->> e."name"))
        AND e."images" = '[]'::jsonb AND e."howTo" = '[]'::jsonb
        AND ($2::uuid IS NULL OR e."userId" = $2::uuid)`,
    [JSON.stringify(TEMPLATE_CATALOG_SLUGS), userId ?? null],
  );

/**
 * Программа пользователя: упражнения, цикл, расписание и правила. Программ
 * у аккаунта несколько; методы без `programId` работают с активной. Методы
 * изменения принимают `actor` — кто меняет, если не сам владелец (тренер):
 * тогда разница до/после попадает в журнал правок `program_changes`.
 */
@Injectable()
export class ProgramService implements ProgramSeeder, ProgramAccess {
  constructor(
    @InjectRepository(Exercise) private exercises: Repository<Exercise>,
    @InjectRepository(ProgramSettings)
    private settings: Repository<ProgramSettings>,
    @InjectRepository(ProgramChange)
    private changes: Repository<ProgramChange>,
    @InjectRepository(Program) private programs: Repository<Program>,
    @InjectRepository(ProgramDay) private days: Repository<ProgramDay>,
    @InjectDataSource() private db: DataSource,
  ) {}

  /**
   * Программа пользователя: указанная (только своя, иначе 404) или
   * активная. Аккаунт без программ (сбой при регистрации) получает пустую.
   */
  async programOf(userId: string, programId?: string): Promise<Program> {
    if (programId) {
      const p = isUUID(programId)
        ? await this.programs.findOneBy({ id: programId, userId })
        : null;
      if (!p) throw new NotFoundException('Программа не найдена');
      return p;
    }
    const active = await this.programs.findOneBy({ userId, active: true });
    if (active) return active;
    // Активной нет (сбой) — активной становится самая старая, цикл сдвигается на паузу.
    const first = await this.programs.findOne({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
    try {
      if (!first) {
        await this.seed(userId, 'empty');
        return await this.programs.findOneByOrFail({ userId, active: true });
      }
      // Только из неактивной: цикл сдвигает один запрос, а не каждый параллельный.
      const { affected } = await this.programs.update(
        { id: first.id, active: false },
        { active: true, pausedAt: null },
      );
      if (!affected)
        return await this.programs.findOneByOrFail({ userId, active: true });
    } catch (e) {
      // Параллельный запрос успел первым — его активная программа и есть ответ.
      if (isUniqueViolation(e))
        return this.programs.findOneByOrFail({ userId, active: true });
      throw e;
    }
    await this.resumeCycle(this.db.manager, first, new Date());
    return { ...first, active: true, pausedAt: null };
  }

  /**
   * Программа снова активна: начатый цикл сдвигается на целые недели паузы.
   * `program` — состояние до активации (с `pausedAt`).
   */
  async resumeCycle(m: EntityManager, program: Program, now: Date) {
    if (!program.pausedAt) return;
    const settings = await m.findOneBy(ProgramSettings, {
      programId: program.id,
    });
    if (!settings?.cycleStartedAt) return;
    await m.update(
      ProgramSettings,
      { programId: program.id },
      { startDate: resumeStartDate(settings.startDate, program.pausedAt, now) },
    );
  }

  async seed(userId: string, template: ProgramTemplate) {
    if (await this.programs.existsBy({ userId })) return;
    await this.db.transaction((m) =>
      this.createProgram(m, userId, TEMPLATE_TITLES[template], template, true),
    );
  }

  /** Новая программа из шаблона: строка programs, настройки с этой недели, упражнения. */
  async createProgram(
    m: EntityManager,
    userId: string,
    title: string,
    template: ProgramTemplate,
    active: boolean,
  ): Promise<Program> {
    const t = templates[template];
    const program = await m.save(
      m.create(Program, { userId, title, active, pausedAt: null }),
    );
    await m.insert(ProgramSettings, {
      userId,
      programId: program.id,
      startDate: thisMonday(),
      swaps: {},
      resetAt: null,
      schedule: t.schedule,
      rules: t.rules,
      workouts: t.workouts,
    });
    await this.insertTemplateExercises(m, userId, program.id, template);
    return program;
  }

  /** Настройки программы; нет строки (старые данные) — пустой шаблон. */
  private async settingsOf(program: Program) {
    const settings = await this.settings.findOneBy({ programId: program.id });
    if (settings) return settings;
    const t = templates.empty;
    // orIgnore: параллельный запрос мог вставить строку раньше.
    await this.settings
      .createQueryBuilder()
      .insert()
      .values({
        userId: program.userId,
        programId: program.id,
        startDate: thisMonday(),
        swaps: {},
        resetAt: null,
        schedule: t.schedule,
        rules: t.rules,
        workouts: t.workouts,
      })
      .orIgnore()
      .execute();
    return this.settings.findOneByOrFail({ programId: program.id });
  }

  private async viewOf(program: Program) {
    const [exercises, settings] = await Promise.all([
      this.exercises.find({
        where: { programId: program.id },
        order: { position: 'ASC', createdAt: 'ASC' },
      }),
      this.settingsOf(program),
    ]);
    return {
      program: programRef(program),
      exercises: exercises.map(view),
      settings: settingsView(settings),
    };
  }

  async get(userId: string, programId?: string) {
    return this.viewOf(await this.programOf(userId, programId));
  }

  /**
   * Онбординг на «Сегодня»: пустая программа заполняется шаблоном —
   * упражнения, расписание, правила, цикл с этой недели. Если упражнения
   * уже есть, ничего не трогаем: чужую работу шаблоном не затираем.
   */
  async applyTemplate(
    userId: string,
    template: ProgramTemplate,
    actor?: ProgramActor,
    programId?: string,
  ) {
    if (template === 'empty')
      throw new BadRequestException('Пустой шаблон применять незачем');
    const program = await this.programOf(userId, programId);
    await this.settingsOf(program);
    const t = templates[template];
    await this.db.transaction(async (m) => {
      if (await m.existsBy(Exercise, { programId: program.id }))
        throw new ConflictException('В программе уже есть упражнения');
      await m.update(
        ProgramSettings,
        { programId: program.id },
        {
          startDate: thisMonday(),
          cycleStartedAt: null,
          swaps: {},
          resetAt: null,
          schedule: t.schedule,
          rules: t.rules,
          workouts: t.workouts,
        },
      );
      await this.insertTemplateExercises(m, userId, program.id, template);
      if (foreign(userId, actor))
        await logChanges(m, userId, program, actor, null, [
          {
            field: 'program-template',
            before: null,
            after: TEMPLATE_TITLES[template],
          },
        ]);
    });
    return this.viewOf(program);
  }

  private async insertTemplateExercises(
    m: EntityManager,
    userId: string,
    programId: string,
    template: ProgramTemplate,
  ) {
    const { exercises } = templates[template];
    if (!exercises.length) return;
    await m.insert(
      Exercise,
      exercises.map((e, position) => ({
        ...e,
        userId,
        programId,
        position,
        perSide: e.perSide ?? false,
        base: e.base ?? null,
        baseSetAt: e.base !== undefined ? new Date() : null,
        weeks: e.weeks ?? null,
        alternativeOf: e.alternativeOf ?? null,
        workouts: e.workouts ?? [],
        days: [],
      })),
    );
    await fillTechniqueFromCatalog(m, userId);
  }

  async updateSettings(
    userId: string,
    dto: UpdateSettingsDto,
    actor?: ProgramActor,
    programId?: string,
  ) {
    const program = await this.programOf(userId, programId);
    const current = await this.settingsOf(program);
    await this.settings.save({
      ...current,
      ...dto,
      // Старт задан руками — цикл начат, первая тренировка его не сдвинет.
      ...(dto.startDate !== undefined &&
        current.cycleStartedAt === null && { cycleStartedAt: new Date() }),
    });
    const next = await this.settings.findOneByOrFail({ programId: program.id });
    if (foreign(userId, actor))
      await logChanges(
        this.db.manager,
        userId,
        program,
        actor,
        null,
        diffSettings(current, next),
      );
    return settingsView(next);
  }

  /** Цикл начинает программа этого дня: «на сегодня» или активная. */
  async startCycle(userId: string, date: string) {
    const day = await this.days.findOneBy({ userId });
    const programId =
      day?.date === date ? day.programId : (await this.programOf(userId)).id;
    await this.settings
      .createQueryBuilder()
      .update(ProgramSettings)
      .set({ startDate: mondayOf(date), cycleStartedAt: () => 'now()' })
      .where('"programId" = :programId AND "cycleStartedAt" IS NULL', {
        programId,
      })
      .execute();
  }

  /**
   * Полный сброс дневника. Активная — цикл начат с понедельника недели `date`
   * (как старт, заданный руками); остальные — цикл не начат, пауза снята,
   * чтобы активация не сдвинула свежий цикл на старую паузу.
   */
  async resetCycles(userId: string, date?: string) {
    const active = await this.programOf(userId);
    await this.settingsOf(active);
    const startDate = date ? mondayOf(date) : thisMonday();
    await this.db.transaction(async (m) => {
      await m.update(
        ProgramSettings,
        { userId },
        { startDate, cycleStartedAt: null, resetAt: null, swaps: {} },
      );
      await m.update(
        ProgramSettings,
        { programId: active.id },
        { cycleStartedAt: () => 'now()' },
      );
      await m.update(Program, { userId }, { pausedAt: null });
    });
  }

  /**
   * Тренировки из текста (после превью) — в программу. Ничего не удаляем:
   * упражнения добавляются в конец, с рабочим весом (без веса — растут
   * повторы), замена — отдельным упражнением «замена для». Несколько
   * тренировок — тренировки сплита; если сплита не было, раскладываем их
   * по дням зала по кругу. Данные с клиента проверяются заново.
   */
  async applyImport(
    userId: string,
    workouts: unknown,
    actor?: ProgramActor,
    programId?: string,
  ) {
    const draft = normalizeImport({ workouts });
    const program = await this.programOf(userId, programId);
    await this.settingsOf(program);
    await this.db.transaction(async (m) => {
      const settings = await m.findOneByOrFail(ProgramSettings, {
        programId: program.id,
      });
      const before = structuredClone(settings);
      const hadSplit = settings.workouts.length > 0;
      const split = hadSplit || draft.workouts.length > 1;

      // Тренировка с тем же названием уже есть — добавляем в неё.
      const ids = split
        ? draft.workouts.map((w) => {
            const same = settings.workouts.find(
              (t) => t.title.toLowerCase() === w.title.toLowerCase(),
            );
            if (same) return same.id;
            const id = `imp-${randomBytes(4).toString('hex')}`;
            settings.workouts.push({ id, title: w.title });
            return id;
          })
        : draft.workouts.map(() => null);
      if (split && !hadSplit) {
        let i = 0;
        settings.schedule = settings.schedule.map((d) =>
          d.gym === 'yes' ? { ...d, workout: ids[i++ % ids.length] } : d,
        );
      }

      const max: { max: number | null } | undefined = await m
        .createQueryBuilder(Exercise, 'e')
        .select('MAX(e.position)', 'max')
        .where('e.programId = :programId', { programId: program.id })
        .getRawOne();
      let position = (max?.max ?? -1) + 1;
      const rows: Exercise[] = [];
      const add = (
        e: ImportedExercise,
        workout: string | null,
        alternativeOf: string | null,
      ) => {
        const row = m.create(Exercise, {
          id: `c-${randomBytes(6).toString('base64url')}`,
          userId,
          programId: program.id,
          position: position++,
          name: e.name,
          short: e.short,
          muscle: e.muscle,
          group: 'main',
          unit: e.unit,
          perSide: e.perSide,
          base: e.weight ?? 0,
          baseSetAt: new Date(),
          step: stepFor(e.weight ?? 0),
          targetSets: e.sets,
          repsMin: e.repsMin,
          repsMax: e.repsMax,
          weeks: null,
          alternativeOf,
          tips: e.tips,
          workouts: workout ? [workout] : [],
          days: [],
        });
        rows.push(row);
        return row;
      };
      draft.workouts.forEach((w: ImportedWorkout, i) => {
        for (const e of w.exercises) {
          const main = add(e, ids[i], null);
          if (e.alternative) add(e.alternative, ids[i], main.id);
        }
      });

      await m.save(settings);
      await m.save(rows);
      if (foreign(userId, actor)) {
        await logChanges(
          m,
          userId,
          program,
          actor,
          null,
          diffSettings(before, settings),
        );
        for (const row of rows)
          await logChanges(m, userId, program, actor, row, [
            { field: 'added', before: null, after: describe(row) },
          ]);
      }
    });
    return this.viewOf(program);
  }

  async createExercise(
    userId: string,
    dto: CreateExerciseDto,
    actor?: ProgramActor,
    programId?: string,
  ) {
    this.assertPlan(dto);
    const program = await this.programOf(userId, programId);
    const max: { max: number | null } | undefined = await this.exercises
      .createQueryBuilder('e')
      .select('MAX(e.position)', 'max')
      .where('e.programId = :programId', { programId: program.id })
      .getRawOne();
    const normalized = this.normalize(dto);
    const exercise = this.exercises.create({
      ...normalized,
      baseSetAt: normalized.base !== null ? new Date() : null,
      userId,
      programId: program.id,
      id: `c-${randomBytes(6).toString('base64url')}`,
      position: (max?.max ?? -1) + 1,
    });
    const saved = await this.exercises.save(exercise);
    if (foreign(userId, actor))
      await logChanges(this.db.manager, userId, program, actor, saved, [
        { field: 'added', before: null, after: describe(saved) },
      ]);
    return view(saved);
  }

  async updateExercise(
    userId: string,
    id: string,
    dto: UpdateExerciseDto,
    actor?: ProgramActor,
    programId?: string,
  ) {
    const program = await this.programOf(userId, programId);
    const exercise = await this.findExercise(program.id, id);
    const next = { ...exercise, ...this.normalize({ ...exercise, ...dto }) };
    this.assertPlan(next);
    // Рабочий вес задали руками — он точка отсчёта, а не прошлая запись.
    if (next.base !== null && next.base !== exercise.base)
      next.baseSetAt = new Date();
    const saved = await this.exercises.save({ ...next });
    if (foreign(userId, actor))
      await logChanges(
        this.db.manager,
        userId,
        program,
        actor,
        saved,
        diffExercise(exercise, saved),
      );
    return view(saved);
  }

  async deleteExercise(
    userId: string,
    id: string,
    actor?: ProgramActor,
    programId?: string,
  ) {
    const program = await this.programOf(userId, programId);
    const exercise = await this.findExercise(program.id, id);
    await this.db.transaction(async (m) => {
      await m.delete(Exercise, { programId: program.id, id });
      // Альтернатива удалённого упражнения становится самостоятельной.
      await m.update(
        Exercise,
        { programId: program.id, alternativeOf: id },
        { alternativeOf: null },
      );
    });
    const settings = await this.settingsOf(program);
    const swaps = Object.fromEntries(
      Object.entries(settings.swaps).filter(([k, v]) => k !== id && v !== id),
    );
    if (Object.keys(swaps).length !== Object.keys(settings.swaps).length)
      await this.settings.update({ programId: program.id }, { swaps });
    if (foreign(userId, actor))
      await logChanges(this.db.manager, userId, program, actor, exercise, [
        { field: 'removed', before: describe(exercise), after: null },
      ]);
  }

  async reorder(userId: string, ids: string[], programId?: string) {
    const program = await this.programOf(userId, programId);
    await this.db.transaction(async (m) => {
      for (const [position, id] of ids.entries())
        await m.update(Exercise, { programId: program.id, id }, { position });
    });
    return this.viewOf(program);
  }

  /** Новые «последние веса» разом: после цикла и при переносе из старой версии. */
  async setBases(
    userId: string,
    bases: Record<string, number>,
    actor?: ProgramActor,
    programId?: string,
  ) {
    const program = await this.programOf(userId, programId);
    await this.db.transaction(async (m) => {
      for (const [id, base] of Object.entries(bases)) {
        if (
          typeof base !== 'number' ||
          !Number.isFinite(base) ||
          base < 0 ||
          base > 1000
        ) {
          throw new BadRequestException(`Invalid base for ${id}`);
        }
        const before = foreign(userId, actor)
          ? await m.findOneBy(Exercise, { programId: program.id, id })
          : null;
        await m
          .createQueryBuilder()
          .update(Exercise)
          .set({ base, baseSetAt: new Date() })
          .where('"programId" = :programId AND id = :id AND base IS NOT NULL', {
            programId: program.id,
            id,
          })
          .execute();
        if (before && before.base !== null && foreign(userId, actor))
          await logChanges(
            m,
            userId,
            program,
            actor,
            before,
            diffExercise(before, { ...before, base }),
          );
      }
    });
    return this.viewOf(program);
  }

  /** Правки ИИ, выбранные тренером: всё в одной транзакции или ничего. */
  async applyExerciseChanges(
    userId: string,
    changes: ExerciseChange[],
    actor: ProgramActor,
    programId?: string,
  ) {
    const program = await this.programOf(userId, programId);
    await this.db.transaction(async (m) => {
      for (const change of changes) {
        const exercise = await m.findOneBy(Exercise, {
          programId: program.id,
          id: change.exerciseId,
        });
        const bad = (why: string) =>
          new BadRequestException(`${change.exerciseId}: ${why}`);
        if (!exercise) throw bad('exercise not found');
        if (change.base !== undefined && exercise.base === null)
          throw bad('exercise has no base weight');
        if (change.weeks !== undefined && exercise.weeks === null)
          throw bad('exercise has no weekly plan');
        const scheme = ['targetSets', 'repsMin', 'repsMax'] as const;
        if (
          exercise.base === null &&
          scheme.some((k) => change[k] !== undefined)
        )
          throw bad('sets and rep range are for exercises with base weight');
        if (
          change.base === undefined &&
          change.step === undefined &&
          change.weeks === undefined &&
          scheme.every((k) => change[k] === undefined)
        )
          throw bad('nothing to change');
        const next: Exercise = {
          ...exercise,
          ...(change.base !== undefined && {
            base: change.base,
            baseSetAt: new Date(),
          }),
          ...(change.step !== undefined && { step: change.step }),
          ...(change.weeks !== undefined && { weeks: change.weeks }),
          ...(change.targetSets !== undefined && {
            targetSets: change.targetSets,
          }),
          ...(change.repsMin !== undefined && { repsMin: change.repsMin }),
          ...(change.repsMax !== undefined && { repsMax: change.repsMax }),
        };
        if (next.repsMax < next.repsMin) throw bad('repsMax below repsMin');
        await m.save(Exercise, next);
        await logChanges(
          m,
          userId,
          program,
          { ...actor, reason: change.reason },
          exercise,
          diffExercise(exercise, next),
        );
      }
    });
    return this.viewOf(program);
  }

  async listChanges(userId: string, limit = 100) {
    const rows = await this.changes.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return rows.map(changeView);
  }

  async unseenChanges(userId: string) {
    const rows = await this.changes.find({
      where: { userId, seenAt: IsNull() },
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return rows.map(changeView);
  }

  async markChangesSeen(userId: string) {
    await this.changes.update(
      { userId, seenAt: IsNull() },
      { seenAt: new Date() },
    );
  }

  private async findExercise(programId: string, id: string) {
    const exercise = await this.exercises.findOneBy({ programId, id });
    if (!exercise) throw new NotFoundException();
    return exercise;
  }

  private normalize(dto: CreateExerciseDto) {
    return {
      ...dto,
      short: dto.short?.trim() || dto.name.trim().slice(0, 60),
      name: dto.name.trim(),
      perSide: dto.perSide ?? false,
      base: dto.base ?? null,
      weeks: dto.weeks ?? null,
      targetSets: dto.targetSets ?? 3,
      repsMin: dto.repsMin ?? 12,
      repsMax: dto.repsMax ?? 15,
      alternativeOf: dto.alternativeOf || null,
      tips: (dto.tips ?? []).map((t) => t.trim()).filter(Boolean),
      images: dto.images ?? [],
      howTo: (dto.howTo ?? []).map((t) => t.trim()).filter(Boolean),
      days: [...new Set(dto.days ?? [])].sort(),
      workouts: [...new Set(dto.workouts ?? [])],
    };
  }

  /** Упражнение считается либо от рабочего веса (двойная прогрессия), либо по плану на 4 недели. */
  private assertPlan(
    dto: Pick<CreateExerciseDto, 'base' | 'weeks' | 'repsMin' | 'repsMax'>,
  ) {
    const hasBase = dto.base !== null && dto.base !== undefined;
    if (hasBase === !!dto.weeks) {
      throw new BadRequestException('Exercise needs either base or weeks');
    }
    if ((dto.repsMax ?? 15) < (dto.repsMin ?? 12))
      throw new BadRequestException('repsMax below repsMin');
  }
}

/** Упражнение одной строкой для журнала правок: «40 кг · 3×12–15» или план по неделям. */
const describe = (
  e: Pick<Exercise, 'base' | 'weeks' | 'targetSets' | 'repsMin' | 'repsMax'>,
) =>
  e.base !== null
    ? `${Number(e.base)} кг · ${e.targetSets}×${e.repsMin}–${e.repsMax}`
    : formatWeeks(e.weeks);
