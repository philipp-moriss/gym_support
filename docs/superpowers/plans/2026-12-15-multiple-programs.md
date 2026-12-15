# Несколько программ у клиента — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** у клиента несколько программ (одна активная + «на сегодня»), тренер управляет ими полностью, существующие `/api/program*` работают с активной.

**Architecture:** новая таблица `programs`, `programId` в `exercises` / `program_settings` / `program_changes`, `program_days` для «на сегодня». `ProgramService` везде резолвит программу (`programOf(userId, programId?)` → своя или активная). Новый `ProgramsController` `/api/programs`. В web — `programScope` в `shared/api` (как `actingAs`) сам добавляет `?programId=` к `/program*`, роутер-обёртка `ProgramScope` выбирает программу для «Плана» и «Сегодня», переключатель — в `features/choose-program`.

**Tech Stack:** NestJS 11 + TypeORM 1 (Postgres), Jest (unit + e2e с базой из `docker compose up -d postgres`), React + Vite + TanStack Query, FSD.

**Спека:** `docs/superpowers/specs/2026-12-15-multiple-programs-design.md`. Правила проекта — `CLAUDE.md`.

**Команды** (из `apps/backend` и `apps/web`):
- backend: `npm test`, `npm run test:e2e`, `npm run lint`, `npm run lint:deps`, `npm run build`
- web: `npm run lint`, `npm run lint:deps`, `npm run typecheck`, `npm run build` (проверь имена в `apps/web/package.json` перед первым запуском)

**Номер миграции:** `1796200000000` — `1796190000000` занят соседней веткой (упражнения с гирей).

---

## Карта файлов

Backend (`apps/backend/src/program/`):
- Create `entities/program.entity.ts` — таблица `programs`.
- Create `entities/program-day.entity.ts` — таблица `program_days`.
- Modify `entities/exercise.entity.ts`, `entities/program-settings.entity.ts`, `entities/program-change.entity.ts` — `programId`.
- Create `services/programs.ts` — чистые функции: `resumeStartDate`, `normalizeTitle`, `MAX_PROGRAMS`.
- Create `services/change-log.ts` — `logChanges()` (вынесено из `ProgramService.log`, нужно и `ProgramsService`).
- Modify `services/program.service.ts` — резолв программы, `programId` во всех запросах.
- Create `services/programs.service.ts` — список, создание, переименование, активация, удаление, «на сегодня».
- Create `controllers/programs.controller.ts`.
- Modify `controllers/program.controller.ts` — `?programId=`.
- Modify `dto/program.dto.ts` — `CreateProgramDto`, `RenameProgramDto`, `ProgramDayDto`.
- Modify `templates.ts` — `TEMPLATE_TITLES`.
- Modify `program.module.ts`.
- Create `tests/programs.spec.ts`.
- Create `../migrations/1796200000000-MultiplePrograms.ts`.
- Modify `../shared/contracts/program.contract.ts`.
- Create `../../test/programs.e2e-spec.ts`.

Web (`apps/web/src/`):
- Create `shared/api/program-scope.ts`; modify `shared/api/client.ts`, `shared/api/acting.ts`, `shared/api/index.ts`.
- Modify `entities/program/model/types.ts`; create `entities/program/api/programs-query.ts`, `entities/program/model/viewed.ts`; modify `entities/program/index.ts`.
- Modify `app/router/guards.tsx` (`ProgramScope`, сброс `viewedProgram` в `CoachClientScope`), `app/router/router.tsx`.
- Create `features/choose-program/model/use-programs.ts`, `features/choose-program/ui/program-switcher.tsx`, `features/choose-program/ui/new-program.tsx`; modify `features/choose-program/index.ts`.
- Modify `pages/plan/ui/plan-page.tsx`, `pages/today/ui/today-page.tsx`.
- Modify `entities/coaching/model/labels.ts`, `entities/coaching/model/types.ts`, `features/ack-changes/ui/coach-changes-card.tsx`.

---

### Task 1: Чистые функции: сдвиг цикла и название

**Files:**
- Create: `apps/backend/src/program/services/programs.ts`
- Test: `apps/backend/src/program/tests/programs.spec.ts`

- [ ] **Step 1: Write the failing test**

```ts
// apps/backend/src/program/tests/programs.spec.ts
import { BadRequestException } from '@nestjs/common';
import { normalizeTitle, resumeStartDate } from '../services/programs';

describe('resumeStartDate', () => {
  const day = 24 * 60 * 60 * 1000;
  const paused = new Date('2026-11-02T10:00:00Z');

  it('shifts the start by whole weeks of the pause', () => {
    const now = new Date(paused.getTime() + 15 * day);
    expect(resumeStartDate('2026-10-19', paused, now)).toBe('2026-11-02');
  });

  it('keeps the start after a pause shorter than a week', () => {
    const now = new Date(paused.getTime() + 6 * day);
    expect(resumeStartDate('2026-10-19', paused, now)).toBe('2026-10-19');
  });

  it('ignores a pause in the future', () => {
    const now = new Date(paused.getTime() - 9 * day);
    expect(resumeStartDate('2026-10-19', paused, now)).toBe('2026-10-19');
  });
});

describe('normalizeTitle', () => {
  it('trims and collapses spaces', () => {
    expect(normalizeTitle('  Гиря   дома ')).toBe('Гиря дома');
  });

  it('rejects empty and too long titles', () => {
    expect(() => normalizeTitle('   ')).toThrow(BadRequestException);
    expect(() => normalizeTitle('я'.repeat(61))).toThrow(BadRequestException);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest src/program/tests/programs.spec.ts`
Expected: FAIL — `Cannot find module '../services/programs'`.

- [ ] **Step 3: Write minimal implementation**

```ts
// apps/backend/src/program/services/programs.ts
import { BadRequestException } from '@nestjs/common';

/** Программ на аккаунт, не больше. */
export const MAX_PROGRAMS = 10;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Программа снова активна: старт цикла сдвигается на целые недели паузы,
 * чтобы продолжить с той недели, где ушёл.
 */
export const resumeStartDate = (
  startDate: string,
  pausedAt: Date,
  now: Date,
): string => {
  const weeks = Math.floor((now.getTime() - pausedAt.getTime()) / WEEK_MS);
  if (weeks <= 0) return startDate;
  const d = new Date(`${startDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
};

/** Название программы: без лишних пробелов, 1–60 символов. */
export const normalizeTitle = (raw: string): string => {
  const title = raw.trim().replace(/\s+/g, ' ');
  if (!title || title.length > 60)
    throw new BadRequestException('Название программы — от 1 до 60 символов');
  return title;
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/backend && npx jest src/program/tests/programs.spec.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/program/services/programs.ts apps/backend/src/program/tests/programs.spec.ts
git commit -m "Programs: cycle resume and title helpers"
```

---

### Task 2: Сущности и миграция

**Files:**
- Create: `apps/backend/src/program/entities/program.entity.ts`
- Create: `apps/backend/src/program/entities/program-day.entity.ts`
- Modify: `apps/backend/src/program/entities/exercise.entity.ts`
- Modify: `apps/backend/src/program/entities/program-settings.entity.ts`
- Modify: `apps/backend/src/program/entities/program-change.entity.ts`
- Modify: `apps/backend/src/program/program.module.ts`
- Create: `apps/backend/src/migrations/1796200000000-MultiplePrograms.ts`

- [ ] **Step 1: Entity `Program`**

```ts
// apps/backend/src/program/entities/program.entity.ts
import { Column, Entity, ForeignKey, Index } from 'typeorm';
import { BaseEntity } from '../../shared';

/**
 * Программа клиента. Активна одна (частичный уникальный индекс); её
 * показывают «План» и «Сегодня». Цикл неактивной — на паузе с `pausedAt`.
 */
@Entity('programs')
@Index('IDX_programs_user', ['userId'])
@Index('IDX_programs_active', ['userId'], { unique: true, where: '"active"' })
export class Program extends BaseEntity {
  @ForeignKey('accounts', { name: 'FK_programs_account', onDelete: 'CASCADE' })
  @Column('uuid')
  userId: string;

  @Column({ type: 'varchar', length: 60 })
  title: string;

  @Column({ type: 'boolean', default: false })
  active: boolean;

  /** Когда перестала быть активной; при возврате цикл сдвигается на паузу. */
  @Column({ type: 'timestamptz', nullable: true })
  pausedAt: Date | null;
}
```

Проверь, что `BaseEntity` экспортируется из `../../shared` (`grep -n BaseEntity apps/backend/src/shared/index.ts`); `Activity` уже импортирует его так.

- [ ] **Step 2: Entity `ProgramDay`**

```ts
// apps/backend/src/program/entities/program-day.entity.ts
import { Column, Entity, ForeignKey, PrimaryColumn } from 'typeorm';

/** «Сегодня тренируюсь по другой программе»: одна строка на аккаунт, действует только в свой день. */
@Entity('program_days')
export class ProgramDay {
  @PrimaryColumn('uuid')
  @ForeignKey('accounts', { name: 'FK_program_days_account', onDelete: 'CASCADE' })
  userId: string;

  /** YYYY-MM-DD в поясе клиента. */
  @Column({ type: 'date' })
  date: string;

  @ForeignKey('programs', { name: 'FK_program_days_program', onDelete: 'CASCADE' })
  @Column('uuid')
  programId: string;
}
```

- [ ] **Step 3: `programId` в `Exercise`**

В `exercise.entity.ts` замени блок `userId` (строки 17–19) на:

```ts
  @PrimaryColumn('uuid')
  @ForeignKey('programs', { name: 'FK_exercises_program', onDelete: 'CASCADE' })
  programId: string;

  @Index('IDX_exercises_user')
  @Column('uuid')
  @ForeignKey('accounts', { name: 'FK_exercises_account', onDelete: 'CASCADE' })
  userId: string;
```

Добавь `Index` в импорт из `typeorm`. Обнови комментарий класса: «id строковый и уникален в пределах программы; одно и то же id («bench») может быть в нескольких программах — журнал ссылается на id, история общая».

- [ ] **Step 4: `programId` в `ProgramSettings`**

В `program-settings.entity.ts` замени блок `userId` на:

```ts
  @PrimaryColumn('uuid')
  @ForeignKey('programs', { name: 'FK_program_settings_program', onDelete: 'CASCADE' })
  programId: string;

  @Index('IDX_program_settings_user')
  @Column('uuid')
  @ForeignKey('accounts', {
    name: 'FK_program_settings_account',
    onDelete: 'CASCADE',
  })
  userId: string;
```

`Index` — в импорт. Комментарий класса: «Цикл, расписание и правила программы: одна строка на программу.»

- [ ] **Step 5: `programId` и `program` в `ProgramChange`**

После `userId` добавь:

```ts
  /** Какая программа. Удалена — null, название остаётся в `program`. */
  @ForeignKey('programs', { name: 'FK_program_changes_program', onDelete: 'SET NULL' })
  @Column({ type: 'uuid', nullable: true })
  programId: string | null;

  /** Название программы на момент правки. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  program: string | null;
```

В комментарии к `field` допиши `program-added, program-active, program-title, program-removed`.

- [ ] **Step 6: Зарегистрировать сущности в модуле**

В `program.module.ts`: импортировать `Program` и `ProgramDay`, добавить их в `TypeOrmModule.forFeature([...])`.

- [ ] **Step 7: Миграция**

```ts
// apps/backend/src/migrations/1796200000000-MultiplePrograms.ts
import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Несколько программ у клиента. Существующая программа каждого аккаунта
 * становится активной «Моя программа». down оставляет только активные
 * программы: неактивные удаляются вместе с упражнениями.
 */
export class MultiplePrograms1796200000000 implements MigrationInterface {
  name = 'MultiplePrograms1796200000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE TABLE "programs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid NOT NULL, "title" character varying(60) NOT NULL, "active" boolean NOT NULL DEFAULT false, "pausedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_programs" PRIMARY KEY ("id"))`,
    );
    await q.query(`CREATE INDEX "IDX_programs_user" ON "programs" ("userId")`);
    await q.query(
      `CREATE UNIQUE INDEX "IDX_programs_active" ON "programs" ("userId") WHERE "active"`,
    );
    await q.query(
      `ALTER TABLE "programs" ADD CONSTRAINT "FK_programs_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Перенос: у кого есть настройки или упражнения — активная «Моя программа».
    await q.query(
      `INSERT INTO "programs" ("userId", "title", "active")
       SELECT u."userId", 'Моя программа', true FROM (
         SELECT "userId" FROM "program_settings"
         UNION SELECT "userId" FROM "exercises"
       ) u`,
    );

    // program_settings: ПК — programId.
    await q.query(`ALTER TABLE "program_settings" ADD "programId" uuid`);
    await q.query(
      `UPDATE "program_settings" s SET "programId" = p."id" FROM "programs" p WHERE p."userId" = s."userId"`,
    );
    await q.query(`ALTER TABLE "program_settings" ALTER COLUMN "programId" SET NOT NULL`);
    await q.query(
      `ALTER TABLE "program_settings" DROP CONSTRAINT "PK_75ed2e298000b8815669fe55758"`,
    );
    await q.query(
      `ALTER TABLE "program_settings" ADD CONSTRAINT "PK_program_settings" PRIMARY KEY ("programId")`,
    );
    await q.query(
      `CREATE INDEX "IDX_program_settings_user" ON "program_settings" ("userId")`,
    );
    await q.query(
      `ALTER TABLE "program_settings" ADD CONSTRAINT "FK_program_settings_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // exercises: ПК — (programId, id).
    await q.query(`ALTER TABLE "exercises" ADD "programId" uuid`);
    await q.query(
      `UPDATE "exercises" e SET "programId" = p."id" FROM "programs" p WHERE p."userId" = e."userId"`,
    );
    await q.query(`ALTER TABLE "exercises" ALTER COLUMN "programId" SET NOT NULL`);
    await q.query(
      `ALTER TABLE "exercises" DROP CONSTRAINT "PK_bc20364693847216dd6e821f7ac"`,
    );
    await q.query(
      `ALTER TABLE "exercises" ADD CONSTRAINT "PK_exercises" PRIMARY KEY ("programId", "id")`,
    );
    await q.query(`CREATE INDEX "IDX_exercises_user" ON "exercises" ("userId")`);
    await q.query(
      `ALTER TABLE "exercises" ADD CONSTRAINT "FK_exercises_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // program_changes: в какой программе правка.
    await q.query(
      `ALTER TABLE "program_changes" ADD "programId" uuid, ADD "program" character varying(60)`,
    );
    await q.query(
      `UPDATE "program_changes" c SET "programId" = p."id", "program" = p."title" FROM "programs" p WHERE p."userId" = c."userId"`,
    );
    await q.query(
      `ALTER TABLE "program_changes" ADD CONSTRAINT "FK_program_changes_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );

    await q.query(
      `CREATE TABLE "program_days" ("userId" uuid NOT NULL, "date" date NOT NULL, "programId" uuid NOT NULL, CONSTRAINT "PK_program_days" PRIMARY KEY ("userId"))`,
    );
    await q.query(
      `ALTER TABLE "program_days" ADD CONSTRAINT "FK_program_days_account" FOREIGN KEY ("userId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await q.query(
      `ALTER TABLE "program_days" ADD CONSTRAINT "FK_program_days_program" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "program_days"`);
    // Остаются только активные программы: у аккаунта снова одна.
    await q.query(`DELETE FROM "programs" WHERE NOT "active"`);

    await q.query(
      `ALTER TABLE "program_changes" DROP CONSTRAINT "FK_program_changes_program"`,
    );
    await q.query(
      `ALTER TABLE "program_changes" DROP COLUMN "program", DROP COLUMN "programId"`,
    );

    await q.query(`ALTER TABLE "exercises" DROP CONSTRAINT "FK_exercises_program"`);
    await q.query(`DROP INDEX "IDX_exercises_user"`);
    await q.query(`ALTER TABLE "exercises" DROP CONSTRAINT "PK_exercises"`);
    await q.query(
      `ALTER TABLE "exercises" ADD CONSTRAINT "PK_bc20364693847216dd6e821f7ac" PRIMARY KEY ("userId", "id")`,
    );
    await q.query(`ALTER TABLE "exercises" DROP COLUMN "programId"`);

    await q.query(
      `ALTER TABLE "program_settings" DROP CONSTRAINT "FK_program_settings_program"`,
    );
    await q.query(`DROP INDEX "IDX_program_settings_user"`);
    await q.query(`ALTER TABLE "program_settings" DROP CONSTRAINT "PK_program_settings"`);
    await q.query(
      `ALTER TABLE "program_settings" ADD CONSTRAINT "PK_75ed2e298000b8815669fe55758" PRIMARY KEY ("userId")`,
    );
    await q.query(`ALTER TABLE "program_settings" DROP COLUMN "programId"`);

    await q.query(`DROP TABLE "programs"`);
  }
}
```

Проверь, как миграции подключаются (`grep -rn "migrations" apps/backend/src/config`): если список — явный массив, добавь класс туда; если glob — ничего не нужно.

- [ ] **Step 8: Миграция туда и обратно на dev-базе**

Run: `cd apps/backend && docker compose up -d postgres && npm run migration:run && npm run migration:revert && npm run migration:run`
Expected: все три без ошибок. (Если `docker compose` лежит в корне репозитория — запускай его оттуда; см. README.)

- [ ] **Step 9: Commit** (сборка пока падает — `ProgramService` не знает про `programId`; это чинит Task 3, коммитим вместе с ней)

Не коммить отдельно: переходи к Task 3.

---

### Task 3: `ProgramService` работает с программой

**Files:**
- Create: `apps/backend/src/program/services/change-log.ts`
- Modify: `apps/backend/src/program/services/program.service.ts`
- Modify: `apps/backend/src/program/templates.ts`
- Modify: `apps/backend/src/shared/contracts/program.contract.ts`

- [ ] **Step 1: Названия шаблонов**

В конец `templates.ts`:

```ts
/** Название первой программы и программы из шаблона по умолчанию. */
export const TEMPLATE_TITLES: Record<keyof typeof templates, string> = {
  back: 'Для спины',
  'upper-lower': 'Верх / низ',
  'full-body': 'Всё тело',
  empty: 'Моя программа',
};
```

(Когда соседняя ветка добавит `kettlebell`, TypeScript потребует строку `kettlebell: 'Гиря'`.)

- [ ] **Step 2: Журнал правок — отдельная функция**

```ts
// apps/backend/src/program/services/change-log.ts
import type { EntityManager } from 'typeorm';
import type { ProgramActor } from '../../shared';
import { ProgramChange } from '../entities/program-change.entity';
import type { FieldChange } from './changes';

/** Правки чужими руками — в журнал клиента, с программой и упражнением. */
export async function logChanges(
  m: EntityManager,
  userId: string,
  program: { id: string | null; title: string },
  actor: ProgramActor,
  exercise: { id: string; name: string } | null,
  fields: FieldChange[],
) {
  if (!fields.length) return;
  await m.insert(
    ProgramChange,
    fields.map((f) => ({
      ...f,
      userId,
      programId: program.id,
      program: program.title,
      actorId: actor.id,
      source: actor.source,
      reason: actor.reason?.trim() || null,
      exerciseId: exercise?.id ?? null,
      exercise: exercise?.name ?? null,
    })),
  );
}

/** Правки пишутся в журнал, только когда программу меняет не владелец. */
export const foreign = (
  userId: string,
  actor?: ProgramActor,
): actor is ProgramActor => !!actor && actor.id !== userId;
```

Проверь, что `FieldChange` экспортирован из `changes.ts` (он уже импортируется в сервисе — да).

- [ ] **Step 3: Контракт**

В `program.contract.ts`:

```ts
export interface ProgramView {
  /** Какая это программа: название и активна ли. */
  program: { id: string; title: string; active: boolean };
  exercises: ProgramExerciseView[];
  settings: ProgramSettingsView;
}
```

```ts
export interface ProgramAccess {
  /** Без programId — активная программа. */
  get(userId: string, programId?: string): Promise<ProgramView>;
  applyExerciseChanges(
    userId: string,
    changes: ExerciseChange[],
    actor: ProgramActor,
    programId?: string,
  ): Promise<ProgramView>;
  // listChanges и startCycle — без изменений
```

Добавь в `ProgramChangeView` поля `programId: string | null; program: string | null;`.

- [ ] **Step 4: Переписать `ProgramService`**

Изменения в `apps/backend/src/program/services/program.service.ts` (по порядку файла):

1. Импорты: добавить `isUUID` из `class-validator`; `Program`, `ProgramDay` из сущностей; `TEMPLATE_TITLES` из `../templates`; `logChanges, foreign` из `./change-log`. Удалить локальную `foreign` и метод `log`, удалить импорт `ProgramChange` только если он больше нигде не нужен (он нужен для `this.changes` — оставить).

2. `view` и `settingsView` прячут ещё `programId`:

```ts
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
```

3. Конструктор: добавить

```ts
    @InjectRepository(Program) private programs: Repository<Program>,
    @InjectRepository(ProgramDay) private days: Repository<ProgramDay>,
```

4. Резолв программы и создание — заменяют `seed` и `getSettings`:

```ts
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
    const first = await this.programs.findOne({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
    if (first) {
      await this.programs.update(first.id, { active: true, pausedAt: null });
      return { ...first, active: true, pausedAt: null };
    }
    await this.seed(userId, 'empty');
    return this.programs.findOneByOrFail({ userId, active: true });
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
    await this.settings.insert({
      userId: program.userId,
      programId: program.id,
      startDate: thisMonday(),
      swaps: {},
      resetAt: null,
      schedule: t.schedule,
      rules: t.rules,
      workouts: t.workouts,
    });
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
```

5. `applyTemplate(userId, template, programId?)`:

```ts
  async applyTemplate(
    userId: string,
    template: ProgramTemplate,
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
    });
    return this.viewOf(program);
  }
```

6. `insertTemplateExercises(m, userId, programId, template)` — добавить параметр `programId` и поле `programId` в каждую строку `exercises.map(...)`.

7. `updateSettings(userId, dto, actor?, programId?)`:

```ts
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
```

8. `startCycle(userId, date)` — программа этого дня:

```ts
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
```

9. `applyImport(userId, workouts, actor?, programId?)`: в начале `const program = await this.programOf(userId, programId); await this.settingsOf(program);`. Внутри транзакции: `m.findOneByOrFail(ProgramSettings, { programId: program.id })`; `MAX(position)` — `.where('e.programId = :programId', { programId: program.id })`; в `m.create(Exercise, {...})` добавить `programId: program.id`; `this.log(m, userId, actor, …)` → `logChanges(m, userId, program, actor, …)`. В конце `return this.viewOf(program);`.

10. `createExercise(userId, dto, actor?, programId?)`: `const program = await this.programOf(userId, programId);`; `MAX` по `e.programId`; в `create` добавить `programId: program.id`; лог — `logChanges(this.db.manager, userId, program, actor, saved, …)`.

11. `updateExercise(userId, id, dto, actor?, programId?)`: `const program = await this.programOf(userId, programId); const exercise = await this.findExercise(program.id, id);`; лог — через `logChanges(..., program, ...)`.

12. `deleteExercise(userId, id, actor?, programId?)`:

```ts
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
```

13. `reorder(userId, ids, programId?)`: `programOf`, `m.update(Exercise, { programId: program.id, id }, { position })`, `return this.viewOf(program)`.

14. `setBases(userId, bases, actor?, programId?)`: `programOf`; `findOneBy(Exercise, { programId: program.id, id })`; `.where('"programId" = :programId AND id = :id AND base IS NOT NULL', { programId: program.id, id })`; лог — `logChanges(m, userId, program, actor, before, …)`; `return this.viewOf(program)`.

15. `applyExerciseChanges(userId, changes, actor, programId?)`: `const program = await this.programOf(userId, programId);` перед транзакцией; `m.findOneBy(Exercise, { programId: program.id, id: change.exerciseId })`; лог — `logChanges(m, userId, program, { ...actor, reason: change.reason }, exercise, …)`; `return this.viewOf(program)`.

16. `findExercise(programId, id)`:

```ts
  private async findExercise(programId: string, id: string) {
    const exercise = await this.exercises.findOneBy({ programId, id });
    if (!exercise) throw new NotFoundException();
    return exercise;
  }
```

17. Удалить старые `getSettings` и `log`. `grep -n "getSettings\|this.log(" src/program/services/program.service.ts` — должно быть пусто.

- [ ] **Step 5: Сборка и существующие тесты**

Run: `cd apps/backend && npm run build && npm test && npm run test:e2e`
Expected: build OK; unit и e2e зелёные. Если e2e сравнивает тело `GET /program` целиком (`toEqual`), допиши ожидаемое поле `program` — поведение не меняется.

Контроллер ещё не передаёт `programId` — это Task 4; сейчас всё работает с активной программой.

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/program apps/backend/src/migrations/1796200000000-MultiplePrograms.ts apps/backend/src/shared/contracts/program.contract.ts
git commit -m "Programs: programs table, program-scoped exercises and settings"
```

---

### Task 4: `?programId=` на `/api/program*`

**Files:**
- Modify: `apps/backend/src/program/controllers/program.controller.ts`
- Create: `apps/backend/test/programs.e2e-spec.ts` (первые тесты)

- [ ] **Step 1: Write the failing test**

```ts
// apps/backend/test/programs.e2e-spec.ts
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';

/** Несколько программ у клиента (docker compose ... up -d postgres). */
describe('programs (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function register(template = 'back') {
    const res = await http()
      .post('/api/auth/register')
      .send({ template, acceptPrivacy: true })
      .expect(201);
    return {
      auth: bearer(res.body.accessToken as string),
      id: res.body.user.id as string,
      code: res.body.code as string,
    };
  }

  it('registration gives one active program named after the template', async () => {
    const { auth } = await register('back');
    const res = await http().get('/api/programs').set(auth).expect(200);
    expect(res.body.programs).toEqual([
      expect.objectContaining({ title: 'Для спины', active: true }),
    ]);
    expect(res.body.programs[0].exercises).toBeGreaterThan(0);
    expect(res.body.today).toBeNull();
    const program = await http().get('/api/program').set(auth).expect(200);
    expect(program.body.program).toMatchObject({
      id: res.body.programs[0].id,
      title: 'Для спины',
      active: true,
    });
  });

  it('second program from a template stays inactive and is editable by programId', async () => {
    const { auth } = await register('back');
    const created = await http()
      .post('/api/programs')
      .set(auth)
      .send({ title: ' Сплит ', template: 'upper-lower' })
      .expect(201);
    expect(created.body).toMatchObject({ title: 'Сплит', active: false });
    const splitId = created.body.id as string;

    const active = await http().get('/api/program').set(auth).expect(200);
    expect(active.body.program.title).toBe('Для спины');

    const split = await http()
      .get(`/api/program?programId=${splitId}`)
      .set(auth)
      .expect(200);
    expect(split.body.program).toMatchObject({ id: splitId, active: false });
    expect(split.body.settings.workouts.length).toBeGreaterThan(0);

    const ex = split.body.exercises[0];
    await http()
      .patch(`/api/program/exercises/${ex.id}?programId=${splitId}`)
      .set(auth)
      .send({ name: 'Только в сплите' })
      .expect(200);
    const again = await http().get('/api/program').set(auth).expect(200);
    expect(
      again.body.exercises.some((e: { name: string }) => e.name === 'Только в сплите'),
    ).toBe(false);
  });

  it('foreign or malformed programId is 404', async () => {
    const a = await register();
    const b = await register();
    const list = await http().get('/api/programs').set(b.auth).expect(200);
    await http()
      .get(`/api/program?programId=${list.body.programs[0].id}`)
      .set(a.auth)
      .expect(404);
    await http().get('/api/program?programId=nope').set(a.auth).expect(404);
  });
});
```

Проверь форму ответа регистрации (`res.body.user.id`, `res.body.code`) по `test/account-privacy.e2e-spec.ts` / `auth.service.ts` и поправь хелпер, если поля называются иначе.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/backend && npx jest --config ./test/jest-e2e.json --runInBand test/programs.e2e-spec.ts`
Expected: FAIL — `GET /api/programs` 404 (контроллера ещё нет). Это ожидаемо: тесты на `/programs` проходят после Task 5; здесь важно, что `?programId=` после шага 3 работает — проверим после Task 5 одним прогоном.

- [ ] **Step 3: Контроллер `/program` принимает `programId`**

В `program.controller.ts`: добавь `ApiQuery` уже импортирован. Над классом `ProgramController` ничего не меняем; каждому методу добавь параметр и декоратор:

```ts
const ProgramIdQuery = () =>
  ApiQuery({
    name: 'programId',
    required: false,
    description: 'Своя программа; без него — активная',
  });
```

Пример для `get` и `updateSettings` (остальные — так же, `programId` последним аргументом сервиса):

```ts
  /** Упражнения (по порядку), настройки цикла и какая это программа. */
  @ProgramIdQuery()
  @Get()
  get(@CurrentUser() user: AuthUser, @Query('programId') programId?: string) {
    return this.program.get(user.id, programId);
  }

  @ProgramIdQuery()
  @Patch('settings')
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateSettingsDto,
    @Query('programId') programId?: string,
  ) {
    return this.program.updateSettings(user.id, dto, actorOf(user), programId);
  }
```

Полный список вызовов после правки:
- `applyImport`: `this.program.applyImport(user.id, dto.workouts, actorOf(user), programId)`
- `applyTemplate`: убрать проверку `user.actorId` и `ForbiddenException` из импорта, если больше не используется; `this.program.applyTemplate(user.id, dto.template, programId)`. Обнови JSDoc: «Заполнить пустую программу шаблоном (онбординг на «Сегодня»).»
- `create`: `this.program.createExercise(user.id, dto, actorOf(user), programId)`
- `reorder`: `this.program.reorder(user.id, dto.ids, programId)`
- `update`: `this.program.updateExercise(user.id, id, dto, actorOf(user), programId)`
- `remove`: `this.program.deleteExercise(user.id, id, actorOf(user), programId)`
- `setBases`: `this.program.setBases(user.id, dto.bases, actorOf(user), programId)`
- `parseImport` — без `programId` (ничего не сохраняет).

`reorder` в сервисе: сигнатура `reorder(userId: string, ids: string[], programId?: string)`.

- [ ] **Step 4: Сборка**

Run: `cd apps/backend && npm run build`
Expected: OK.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/program/controllers/program.controller.ts apps/backend/src/program/services/program.service.ts apps/backend/test/programs.e2e-spec.ts
git commit -m "Programs: programId query on program routes"
```

---

### Task 5: `/api/programs` — список, создание, переименование, активация, удаление

**Files:**
- Modify: `apps/backend/src/program/dto/program.dto.ts`
- Create: `apps/backend/src/program/services/programs.service.ts`
- Create: `apps/backend/src/program/controllers/programs.controller.ts`
- Modify: `apps/backend/src/program/program.module.ts`
- Modify: `apps/backend/test/programs.e2e-spec.ts`

- [ ] **Step 1: Write the failing tests** — добавь в `describe` файла `programs.e2e-spec.ts`:

```ts
  it('activating a program switches GET /program; the old one pauses its cycle', async () => {
    const { auth } = await register('back');
    const ds = app.get(DataSource);
    const first = (await http().get('/api/program').set(auth).expect(200)).body;
    // Цикл первой начат.
    await http()
      .patch('/api/program/settings')
      .set(auth)
      .send({ startDate: '2026-10-19' })
      .expect(200);

    const split = await http()
      .post('/api/programs')
      .set(auth)
      .send({ title: 'Сплит', template: 'upper-lower' })
      .expect(201);
    const now = await http()
      .post(`/api/programs/${split.body.id}/activate`)
      .set(auth)
      .expect(200);
    expect(now.body.program).toMatchObject({ id: split.body.id, active: true });
    expect((await http().get('/api/program').set(auth)).body.program.id).toBe(
      split.body.id,
    );

    // Первая на паузе 15 дней назад → при возврате старт сдвигается на 2 недели.
    await ds.query(
      `UPDATE "programs" SET "pausedAt" = now() - interval '15 days' WHERE id = $1`,
      [first.program.id],
    );
    const back = await http()
      .post(`/api/programs/${first.program.id}/activate`)
      .set(auth)
      .expect(200);
    expect(back.body.settings.startDate).toBe('2026-11-02');

    const list = (await http().get('/api/programs').set(auth)).body.programs;
    expect(list.filter((p: { active: boolean }) => p.active)).toHaveLength(1);
  });

  it('rename, delete, limits', async () => {
    const { auth } = await register('empty');
    const active = (await http().get('/api/programs').set(auth)).body
      .programs[0];
    await http()
      .patch(`/api/programs/${active.id}`)
      .set(auth)
      .send({ title: 'Дом' })
      .expect(200)
      .expect((r) => expect(r.body.title).toBe('Дом'));
    await http()
      .patch(`/api/programs/${active.id}`)
      .set(auth)
      .send({ title: '   ' })
      .expect(400);
    await http().delete(`/api/programs/${active.id}`).set(auth).expect(409);

    const ids: string[] = [];
    for (let i = 0; i < 9; i++) {
      const r = await http()
        .post('/api/programs')
        .set(auth)
        .send({ title: `П${i}`, template: 'empty' })
        .expect(201);
      ids.push(r.body.id as string);
    }
    await http()
      .post('/api/programs')
      .set(auth)
      .send({ title: 'Лишняя', template: 'empty' })
      .expect(409);
    await http().delete(`/api/programs/${ids[0]}`).set(auth).expect(204);
    await http()
      .get(`/api/program?programId=${ids[0]}`)
      .set(auth)
      .expect(404);
  });
```

- [ ] **Step 2: Run to verify they fail**

Run: `cd apps/backend && npx jest --config ./test/jest-e2e.json --runInBand test/programs.e2e-spec.ts`
Expected: FAIL — 404 на `/api/programs`.

- [ ] **Step 3: DTO** — в конец `program.dto.ts` (`IsUUID` добавь в импорт `class-validator`):

```ts
export class CreateProgramDto {
  @ApiProperty({ maxLength: 60, example: 'Гиря дома' })
  @IsString()
  @MaxLength(80)
  title: string;

  @ApiProperty({ enum: PROGRAM_TEMPLATES })
  @IsIn(PROGRAM_TEMPLATES)
  template: ProgramTemplate;
}

export class RenameProgramDto {
  @ApiProperty({ maxLength: 60 })
  @IsString()
  @MaxLength(80)
  title: string;
}

export class ProgramDayDto {
  @ApiProperty({ example: '2026-12-15' })
  @Matches(ISO_DATE)
  date: string;

  @ApiProperty({ nullable: true, description: 'null или активная — убрать' })
  @ValidateIf((o: ProgramDayDto) => o.programId !== null)
  @IsUUID()
  programId: string | null;
}
```

(`MaxLength(80)` — грубая защита; точная проверка 1–60 после trim — `normalizeTitle`.)

- [ ] **Step 4: Сервис**

```ts
// apps/backend/src/program/services/programs.service.ts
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

interface SummaryRow {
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
      await logChanges(this.db.manager, userId, { id: p.id, title }, actor, null, [
        { field: 'program-title', before: p.title, after: title },
      ]);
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
    const p = programId ? await this.program.programOf(userId, programId) : null;
    if (!p || p.active) {
      await this.days.delete({ userId });
      return null;
    }
    await this.days.upsert({ userId, date, programId: p.id }, ['userId']);
    return { date, programId: p.id };
  }
}
```

- [ ] **Step 5: Контроллер**

```ts
// apps/backend/src/program/controllers/programs.controller.ts
import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CoachAccess,
  CurrentUser,
  type AuthUser,
  type ProgramActor,
} from '../../shared';
import {
  CreateProgramDto,
  ProgramDayDto,
  RenameProgramDto,
} from '../dto/program.dto';
import { ProgramsService } from '../services/programs.service';

const actorOf = (user: AuthUser): ProgramActor | undefined =>
  user.actorId ? { id: user.actorId, source: 'manual' } : undefined;

/** Программы клиента. Тренер от имени клиента может всё, кроме «на сегодня». */
@ApiTags('programs')
@ApiBearerAuth()
@CoachAccess('write')
@Controller('programs')
export class ProgramsController {
  constructor(private programs: ProgramsService) {}

  /** `{ programs: [{ id, title, active, exercises, createdAt }], today }`. */
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.programs.list(user.id);
  }

  /** Новая неактивная программа из шаблона (`empty` — пустая). */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateProgramDto) {
    return this.programs.create(user.id, dto, actorOf(user));
  }

  /** Программа на сегодня; `programId: null` — убрать. Только сам клиент. */
  @Put('today')
  today(@CurrentUser() user: AuthUser, @Body() dto: ProgramDayDto) {
    if (user.actorId)
      throw new ForbiddenException('Программу на день выбирает сам клиент');
    return this.programs.setToday(user.id, dto.date, dto.programId);
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: RenameProgramDto,
  ) {
    return this.programs.rename(user.id, id, dto.title, actorOf(user));
  }

  /** Сделать активной; ответ — программа целиком, как `GET /program`. */
  @Post(':id/activate')
  @HttpCode(200)
  activate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.programs.activate(user.id, id, actorOf(user));
  }

  /** Активную удалить нельзя — 409. */
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.programs.remove(user.id, id, actorOf(user));
  }
}
```

`actorOf` теперь в двух контроллерах — вынеси его в `controllers/actor.ts` (`export const actorOf = …`) и импортируй в обоих.

- [ ] **Step 6: Модуль** — в `program.module.ts`: `controllers: [ProgramChangesController, ProgramsController, ProgramController, CatalogController]`, `providers` += `ProgramsService`.

- [ ] **Step 7: Run tests**

Run: `cd apps/backend && npx jest --config ./test/jest-e2e.json --runInBand test/programs.e2e-spec.ts`
Expected: PASS (все тесты файла, включая тесты Task 4).

- [ ] **Step 8: Commit**

```bash
git add apps/backend/src/program apps/backend/test/programs.e2e-spec.ts
git commit -m "Programs: list, create from template, rename, activate, delete"
```

---

### Task 6: «На сегодня», цикл дня, тренер, каскад

**Files:**
- Modify: `apps/backend/test/programs.e2e-spec.ts`

Код уже есть (Task 3 `startCycle`, Task 5 `setToday`, `logChanges`); здесь — тесты, которые его закрепляют.

- [ ] **Step 1: Write the tests**

```ts
  it('program for today: shown in the list, starts its own cycle, reset by activation', async () => {
    const { auth } = await register('back');
    const split = await http()
      .post('/api/programs')
      .set(auth)
      .send({ title: 'Сплит', template: 'upper-lower' })
      .expect(201);
    const date = '2026-12-16';
    await http()
      .put('/api/programs/today')
      .set(auth)
      .send({ date, programId: split.body.id })
      .expect(200)
      .expect((r) => expect(r.body).toEqual({ date, programId: split.body.id }));
    expect((await http().get('/api/programs').set(auth)).body.today).toEqual({
      date,
      programId: split.body.id,
    });

    // Первая запись дня начинает цикл программы этого дня, а не активной.
    const splitProgram = (
      await http().get(`/api/program?programId=${split.body.id}`).set(auth)
    ).body;
    const ex = splitProgram.exercises[0];
    await http()
      .post('/api/journal/entries')
      .set(auth)
      .send({ date, exerciseId: ex.id, name: ex.name, sets: 3, reps: 10, weight: 20 })
      .expect(201);
    const after = (
      await http().get(`/api/program?programId=${split.body.id}`).set(auth)
    ).body;
    expect(after.settings.cycleStarted).toBe(true);
    expect((await http().get('/api/program').set(auth)).body.settings.cycleStarted).toBe(false);

    await http()
      .post(`/api/programs/${split.body.id}/activate`)
      .set(auth)
      .expect(200);
    expect((await http().get('/api/programs').set(auth)).body.today).toBeNull();
  });
```

Сверь тело `POST /api/journal/entries` с `CreateEntryDto` (`grep -n "class CreateEntryDto" -A40 apps/backend/src/journal/dto/*.ts`) и поправь поля, если они другие.

```ts
  it('coach manages client programs; today is the client’s own; changes are logged', async () => {
    const admin = (
      await http()
        .post('/api/admin/auth/login')
        .send({
          login: process.env.ADMIN_LOGIN ?? 'admin',
          password: process.env.ADMIN_PASSWORD ?? 'dev-admin-password',
        })
        .expect(200)
    ).body.accessToken as string;
    const coach = await http()
      .post('/api/admin/coaches')
      .set(bearer(admin))
      .send({ name: 'Тренер программ' })
      .expect(201);
    const coachToken = (
      await http()
        .post('/api/auth/login/code')
        .send({ code: coach.body.code })
        .expect(200)
    ).body.accessToken as string;
    const client = await http()
      .post('/api/coach/clients')
      .set(bearer(coachToken))
      .send({ name: 'Ира', template: 'full-body' })
      .expect(201);
    const asClient = {
      ...bearer(coachToken),
      'X-Client-Id': client.body.client.id as string,
    };

    const created = await http()
      .post('/api/programs')
      .set(asClient)
      .send({ title: 'Гиря', template: 'empty' })
      .expect(201);
    await http()
      .post(`/api/programs/${created.body.id}/activate`)
      .set(asClient)
      .expect(200);
    await http()
      .put('/api/programs/today')
      .set(asClient)
      .send({ date: '2026-12-16', programId: null })
      .expect(403);

    const clientAuth = bearer(
      (
        await http()
          .post('/api/auth/login/code')
          .send({ code: client.body.code })
          .expect(200)
      ).body.accessToken as string,
    );
    const changes = (await http().get('/api/program/changes').set(clientAuth))
      .body as { field: string; program: string | null }[];
    expect(changes.map((c) => c.field)).toEqual(
      expect.arrayContaining(['program-added', 'program-active']),
    );
    expect(changes.find((c) => c.field === 'program-active')?.program).toBe('Гиря');
  });

  it('account deletion removes programs', async () => {
    const { auth, id, code } = await register('back');
    await http()
      .post('/api/programs')
      .set(auth)
      .send({ title: 'Ещё', template: 'empty' })
      .expect(201);
    await http().delete('/api/auth/account').set(auth).send({ code }).expect(204);
    const ds = app.get(DataSource);
    const [{ n }] = await ds.query(
      `SELECT count(*)::int AS n FROM "programs" WHERE "userId" = $1`,
      [id],
    );
    expect(n).toBe(0);
  });
```

- [ ] **Step 2: Run**

Run: `cd apps/backend && npx jest --config ./test/jest-e2e.json --runInBand test/programs.e2e-spec.ts`
Expected: PASS. Падает — чинить код (а не тест), если поведение расходится со спекой.

- [ ] **Step 3: Все проверки backend**

Run: `cd apps/backend && npm run lint && npm run lint:deps && npm run build && npm test && npm run test:e2e`
Expected: всё зелёное.

- [ ] **Step 4: Commit**

```bash
git add apps/backend
git commit -m "Programs: program for today, coach control, cascade e2e"
```

---

### Task 7: Web — область программы в `shared/api` и сущность

**Files:**
- Create: `apps/web/src/shared/api/program-scope.ts`
- Modify: `apps/web/src/shared/api/client.ts`, `apps/web/src/shared/api/acting.ts`, `apps/web/src/shared/api/index.ts`
- Modify: `apps/web/src/entities/program/model/types.ts`
- Create: `apps/web/src/entities/program/api/programs-query.ts`, `apps/web/src/entities/program/model/viewed.ts`
- Modify: `apps/web/src/entities/program/index.ts`

- [ ] **Step 1: `programScope`**

```ts
// apps/web/src/shared/api/program-scope.ts
/**
 * Какую программу смотрит экран: запросы `/program*` (кроме журнала правок)
 * получают `?programId=`. null — активная. Ставит обёртка роутера ProgramScope.
 */
let programId: string | null = null

const SCOPED = /^\/program(\/(?!changes)|\?|$)/

export const programScope = {
  get: () => programId,
  set(id: string | null) {
    programId = id
  },
  pathFor(path: string) {
    if (!programId || !SCOPED.test(path)) return path
    const sep = path.includes('?') ? '&' : '?'
    return `${path}${sep}programId=${encodeURIComponent(programId)}`
  },
}
```

- [ ] **Step 2: Клиент и тренер**

В `client.ts`, функция `send`: `fetch(\`${env.apiUrl}${programScope.pathFor(path)}\`, …)`, импорт `programScope` из `./program-scope`.
В `acting.ts`: `const SCOPED = /^\/(programs?|journal|nutrition)(\/|\?|$)/` — заголовок `X-Client-Id` и для `/programs`. Обнови комментарий.
В `shared/api/index.ts`: `export { programScope } from './program-scope'`.

- [ ] **Step 3: Типы** — в `entities/program/model/types.ts`:

```ts
/** Какая это программа (в ответе GET /program). */
export interface ProgramRef {
  id: string
  title: string
  active: boolean
}

export interface ProgramSummary extends ProgramRef {
  /** Упражнений без замен. */
  exercises: number
  createdAt: string
}

export interface ProgramsList {
  programs: ProgramSummary[]
  /** «Сегодня по другой программе»; действует, только если date — сегодня. */
  today: { date: string; programId: string } | null
}
```

В интерфейс `Program` добавь `/** В старом кэше нет. */ program?: ProgramRef`.

- [ ] **Step 4: Запрос списка**

```ts
// apps/web/src/entities/program/api/programs-query.ts
import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { ProgramsList } from '../model/types'

export const programsKey = ['programs'] as const

export const programsQuery = () =>
  queryOptions({
    queryKey: programsKey,
    queryFn: () => api.get<ProgramsList>('/programs'),
  })

export const usePrograms = () => useQuery(programsQuery())

/** Программа на сегодня (не активная) или null. */
export const todayProgramId = (list: ProgramsList, today: string) =>
  list.today?.date === today ? list.today.programId : null
```

- [ ] **Step 5: Стор просматриваемой программы**

```ts
// apps/web/src/entities/program/model/viewed.ts
import { useSyncExternalStore } from 'react'

/** Какую программу открыл «План»; null — активная. Живёт до перезагрузки. */
let current: string | null = null
const listeners = new Set<() => void>()

export const viewedProgram = {
  get: () => current,
  set(id: string | null) {
    if (id === current) return
    current = id
    listeners.forEach((l) => l())
  },
}

export const useViewedProgram = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    viewedProgram.get,
  )
```

- [ ] **Step 6: Экспорт** — в `entities/program/index.ts`:

```ts
export {
  programsKey,
  programsQuery,
  todayProgramId,
  usePrograms,
} from './api/programs-query'
export { useViewedProgram, viewedProgram } from './model/viewed'
```

и в `export type {…}` из `./model/types` добавь `ProgramRef, ProgramSummary, ProgramsList`.

- [ ] **Step 7: Проверки**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: OK.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/shared/api apps/web/src/entities/program
git commit -m "Web: program scope for API calls, programs query, viewed program store"
```

---

### Task 8: Web — обёртка роутера `ProgramScope`

**Files:**
- Modify: `apps/web/src/app/router/guards.tsx`
- Modify: `apps/web/src/app/router/router.tsx`

- [ ] **Step 1: `ProgramScope`** — в `guards.tsx` (импорты: `programScope` из `@/shared/api`; `programsQuery`, `todayProgramId`, `useViewedProgram`, `viewedProgram` из `@/entities/program`; `todayIso` из `@/shared/lib`; `useQuery` из `@tanstack/react-query`):

```tsx
/**
 * Какую программу показывают «План» (открытая в переключателе) и «Сегодня»
 * (программа на сегодня). Пока область не та, кэш программы выбрасываем и
 * детей не рисуем — чужая программа не мелькнёт.
 */
export function ProgramScope({ mode }: { mode: 'plan' | 'today' }) {
  const queryClient = useQueryClient()
  const viewed = useViewedProgram()
  const programs = useQuery({ ...programsQuery(), enabled: mode === 'today' })
  const wanted: string | null | undefined =
    mode === 'plan'
      ? viewed
      : programs.data
        ? todayProgramId(programs.data, todayIso())
        : programs.isError
          ? null
          : undefined
  const [scoped, setScoped] = useState<string | null | undefined>(undefined)

  useLayoutEffect(() => {
    if (wanted === undefined) return
    if (programScope.get() !== wanted) {
      programScope.set(wanted)
      queryClient.removeQueries({ queryKey: programKey })
    }
    // oxlint-disable-next-line react/set-state-in-effect
    setScoped(wanted)
  }, [wanted, queryClient])

  // Ушли со страницы — остальные экраны снова видят активную.
  useLayoutEffect(
    () => () => {
      if (programScope.get() === null) return
      programScope.set(null)
      queryClient.removeQueries({ queryKey: programKey })
    },
    [queryClient],
  )

  if (wanted === undefined || scoped !== wanted) return <PageState />
  return <Outlet />
}
```

В `CoachClientScope` внутри `drop()` добавь `viewedProgram.set(null)` и `queryClient.removeQueries({ queryKey: programsKey })` (импорт `programsKey`).

- [ ] **Step 2: Роутер** — в `router.tsx` оберни маршруты «Плана» одним layout-маршрутом без пути, чтобы область жила при переходах между подстраницами; «Сегодня» — своим:

```tsx
{ element: <ProgramScope mode="today" />, children: [
  { path: routes.today, element: <TodayPage /> },
] },
{ element: <ProgramScope mode="plan" />, children: [
  { path: routes.plan, element: <PlanPage /> },
  { path: routes.planExercises, element: <PlanExercisesPage /> },
  { path: routes.planSchedule, element: <PlanSchedulePage /> },
  { path: routes.planCycle, element: <PlanCyclePage /> },
  { path: routes.planRules, element: <PlanRulesPage /> },
] },
```

И внутри `CoachClientScope` — то же для `coachPaths.plan*` (`mode="plan"`). Импорт `ProgramScope` — туда же, откуда импортируется `CoachClientScope`.

- [ ] **Step 3: Проверки**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: OK.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/router
git commit -m "Web: ProgramScope for plan and today routes"
```

---

### Task 9: Web — мутации и переключатель программ

**Files:**
- Create: `apps/web/src/features/choose-program/model/use-programs.ts`
- Create: `apps/web/src/features/choose-program/ui/new-program.tsx`
- Create: `apps/web/src/features/choose-program/ui/program-switcher.tsx`
- Modify: `apps/web/src/features/choose-program/index.ts`

- [ ] **Step 1: Мутации**

```ts
// apps/web/src/features/choose-program/model/use-programs.ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  programKey,
  programsKey,
  viewedProgram,
  type Program,
  type ProgramRef,
  type ProgramSummary,
  type ProgramTemplate,
  type ProgramsList,
} from '@/entities/program'
import { api } from '@/shared/api'
import { todayIso } from '@/shared/lib'

function useRefresh() {
  const queryClient = useQueryClient()
  return {
    queryClient,
    all: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: programsKey }),
        queryClient.invalidateQueries({ queryKey: programKey }),
      ]),
  }
}

export function useCreateProgram() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (input: { title: string; template: ProgramTemplate }) =>
      api.post<ProgramSummary>('/programs', input),
    onSuccess: () => refresh.all(),
  })
}

/** Сделать активной: «План» возвращается к активной (теперь это она). */
export function useActivateProgram() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: string) => api.post<Program>(`/programs/${id}/activate`),
    onSuccess: () => {
      viewedProgram.set(null)
      return refresh.all()
    },
  })
}

export function useRenameProgram() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      api.patch<ProgramRef>(`/programs/${id}`, { title }),
    onSuccess: () => refresh.all(),
  })
}

export function useDeleteProgram() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/programs/${id}`),
    onSuccess: (_r, id) => {
      if (viewedProgram.get() === id) viewedProgram.set(null)
      return refresh.all()
    },
  })
}

/** «Сегодня по этой программе»; null — по активной. */
export function useSetTodayProgram() {
  const { queryClient } = useRefresh()
  return useMutation({
    mutationFn: (programId: string | null) =>
      api.put<ProgramsList['today']>('/programs/today', {
        date: todayIso(),
        programId,
      }),
    onSuccess: (today) =>
      queryClient.setQueryData<ProgramsList>(programsKey, (old) =>
        old ? { ...old, today } : old,
      ),
  })
}
```

Проверь, что `api.post` без тела и `api.delete` существуют с такими сигнатурами (`apps/web/src/shared/api/client.ts`); если `post` требует тело — передай `{}`.

- [ ] **Step 2: Новая программа из шаблона**

```tsx
// apps/web/src/features/choose-program/ui/new-program.tsx
import { useState } from 'react'
import { PROGRAM_TEMPLATES, type ProgramTemplate } from '@/entities/program'
import { cn } from '@/shared/lib'
import { Button, Field, Input } from '@/shared/ui'
import { useCreateProgram } from '../model/use-programs'

/** Название + шаблон → новая неактивная программа. */
export function NewProgram({ onDone }: { onDone: () => void }) {
  const [template, setTemplate] = useState<ProgramTemplate>('empty')
  const [title, setTitle] = useState('')
  const create = useCreateProgram()
  const fallback = PROGRAM_TEMPLATES.find((t) => t.id === template)?.title ?? ''
  const name = title.trim() || fallback

  return (
    <div className="flex flex-col gap-3">
      <span className="mono-label text-muted-foreground">Новая программа</span>
      <div className="flex flex-col gap-2">
        {PROGRAM_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTemplate(t.id)}
            className={cn(
              'flex cursor-pointer flex-col gap-0.5 rounded-md border-2 p-3 text-left',
              t.id === template ? 'border-accent' : 'border-transparent bg-muted',
            )}
          >
            <span className="font-bold">{t.title}</span>
            <span className="text-sm text-muted-foreground">{t.text}</span>
          </button>
        ))}
      </div>
      <Field label="Название">
        <Input
          value={title}
          maxLength={60}
          placeholder={fallback}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      {create.isError && (
        <p className="text-sm text-destructive">{create.error.message}</p>
      )}
      <Button
        variant="ink"
        haptic
        disabled={create.isPending || !name}
        onClick={() =>
          create.mutate({ title: name, template }, { onSuccess: onDone })
        }
      >
        Создать «{name}»
      </Button>
    </div>
  )
}
```

Проверь API `Field` (`apps/web/src/shared/ui/input.tsx`): если у него нет `label`, используй тот вариант, что принят в соседних формах (`grep -rn "<Field" apps/web/src | head -3`).

- [ ] **Step 3: Переключатель**

```tsx
// apps/web/src/features/choose-program/ui/program-switcher.tsx
import { ChevronDown, Check } from 'lucide-react'
import { useState } from 'react'
import {
  todayProgramId,
  usePrograms,
  useViewedProgram,
  viewedProgram,
  type ProgramSummary,
} from '@/entities/program'
import { cn, plural, todayIso } from '@/shared/lib'
import { Button, Confirm, Input, Sheet } from '@/shared/ui'
import {
  useActivateProgram,
  useDeleteProgram,
  useRenameProgram,
  useSetTodayProgram,
} from '../model/use-programs'
import { NewProgram } from './new-program'

/**
 * Пилюля с названием программы и шит со списком. `plan` — открыть,
 * сделать активной, переименовать, удалить, новая из шаблона. `today` —
 * по какой программе тренировка сегодня (только сам клиент).
 */
export function ProgramSwitcher({ mode }: { mode: 'plan' | 'today' }) {
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const { data } = usePrograms()
  const viewed = useViewedProgram()
  const setToday = useSetTodayProgram()
  if (!data) return null
  const active = data.programs.find((p) => p.active)
  const shownId =
    mode === 'plan' ? (viewed ?? active?.id) : (todayProgramId(data, todayIso()) ?? active?.id)
  const shown = data.programs.find((p) => p.id === shownId) ?? active
  if (mode === 'today' && data.programs.length < 2) return null

  const close = () => {
    setOpen(false)
    setAdding(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 cursor-pointer items-center gap-1.5 self-start rounded-full border-2 border-accent px-3.5 text-sm font-bold text-accent"
      >
        {mode === 'today' ? `по программе ${shown?.title}` : shown?.title}
        <ChevronDown className="size-4" />
      </button>
      {open && (
        <Sheet label="Программы" onClose={close}>
          <div className="flex flex-col gap-3">
            {data.programs.map((p) =>
              mode === 'today' ? (
                <button
                  key={p.id}
                  type="button"
                  disabled={setToday.isPending}
                  onClick={() =>
                    setToday.mutate(p.active ? null : p.id, { onSuccess: close })
                  }
                  className={cn(
                    'flex cursor-pointer items-center justify-between rounded-md border-2 p-3 text-left',
                    p.id === shownId ? 'border-accent' : 'border-transparent bg-muted',
                  )}
                >
                  <span className="font-bold">{p.title}</span>
                  {p.id === shownId && <Check className="size-4" />}
                </button>
              ) : (
                <ProgramRow
                  key={p.id}
                  program={p}
                  shown={p.id === shownId}
                  onOpen={() => {
                    viewedProgram.set(p.active ? null : p.id)
                    close()
                  }}
                />
              ),
            )}
            {mode === 'plan' &&
              (adding ? (
                <NewProgram onDone={() => setAdding(false)} />
              ) : (
                <Button variant="outline" onClick={() => setAdding(true)}>
                  Новая из шаблона
                </Button>
              ))}
          </div>
        </Sheet>
      )}
    </>
  )
}

function ProgramRow({
  program,
  shown,
  onOpen,
}: {
  program: ProgramSummary
  shown: boolean
  onOpen: () => void
}) {
  const [renaming, setRenaming] = useState(false)
  const [title, setTitle] = useState(program.title)
  const [deleting, setDeleting] = useState(false)
  const activate = useActivateProgram()
  const rename = useRenameProgram()
  const remove = useDeleteProgram()

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-md border-2 p-3',
        program.active ? 'border-accent' : 'border-transparent bg-muted',
      )}
    >
      {renaming ? (
        <div className="flex gap-2">
          <Input
            value={title}
            maxLength={60}
            autoFocus
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button
            size="sm"
            variant="ink"
            disabled={rename.isPending || !title.trim()}
            onClick={() =>
              rename.mutate(
                { id: program.id, title },
                { onSuccess: () => setRenaming(false) },
              )
            }
          >
            Сохранить
          </Button>
        </div>
      ) : (
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-bold">{program.title}</span>
          <span className="mono-label text-muted-foreground">
            {program.active ? 'активная' : `${program.exercises} ${plural(program.exercises, ['упражнение', 'упражнения', 'упражнений'])}`}
          </span>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {!shown && (
          <Button size="sm" variant="outline" onClick={onOpen}>
            Открыть
          </Button>
        )}
        {!program.active && (
          <Button
            size="sm"
            variant="ink"
            haptic
            disabled={activate.isPending}
            onClick={() => activate.mutate(program.id)}
          >
            Сделать активной
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => setRenaming((v) => !v)}>
          Переименовать
        </Button>
        {!program.active && (
          <Button size="sm" variant="ghost" onClick={() => setDeleting(true)}>
            Удалить
          </Button>
        )}
      </div>
      {deleting && (
        <Confirm
          danger
          text={`Удалить «${program.title}» со всеми упражнениями? Записи дневника останутся.`}
          onCancel={() => setDeleting(false)}
        >
          <Button
            size="sm"
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate(program.id)}
          >
            Удалить
          </Button>
        </Confirm>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Экспорт** — `features/choose-program/index.ts`:

```ts
export { ProgramOnboarding } from './ui/program-onboarding'
export { ProgramSwitcher } from './ui/program-switcher'
export { useActivateProgram } from './model/use-programs'
```

- [ ] **Step 5: Проверки**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: OK.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/choose-program
git commit -m "Web: program switcher and new program from template"
```

---

### Task 10: Web — «План», «Сегодня», журнал правок

**Files:**
- Modify: `apps/web/src/pages/plan/ui/plan-page.tsx`
- Modify: `apps/web/src/pages/today/ui/today-page.tsx`
- Modify: `apps/web/src/entities/coaching/model/labels.ts`, `apps/web/src/entities/coaching/model/types.ts`
- Modify: `apps/web/src/features/ack-changes/ui/coach-changes-card.tsx`

- [ ] **Step 1: «План»** — в `plan-page.tsx` после `<PageHeader … />`:

```tsx
      <ProgramSwitcher mode="plan" />
      {program.program && !program.program.active && (
        <InactiveBanner id={program.program.id} />
      )}
```

и в конце файла:

```tsx
/** Открыта не активная программа: «Сегодня» её не показывает. */
function InactiveBanner({ id }: { id: string }) {
  const activate = useActivateProgram()
  return (
    <Card className="flex flex-col gap-2">
      <span className="mono-label text-muted-foreground">Не активная</span>
      <p className="text-[15px]">
        «Сегодня» показывает активную программу. Эту можно править и
        сделать активной.
      </p>
      <Button
        variant="ink"
        haptic
        disabled={activate.isPending}
        onClick={() => activate.mutate(id)}
        className="self-start"
      >
        Сделать активной
      </Button>
    </Card>
  )
}
```

Импорты: `ProgramSwitcher, useActivateProgram` из `@/features/choose-program`; `Button, Card` из `@/shared/ui`. Проверь, что `pages` может импортировать `features` (да, слой ниже) и что `Card` принимает `className` (`apps/web/src/shared/ui/card.tsx`).

- [ ] **Step 2: «Сегодня»** — в `today-page.tsx` первым элементом колонки:

```tsx
      {me?.role !== 'coach' && <ProgramSwitcher mode="today" />}
```

импорт `ProgramSwitcher` из `@/features/choose-program`. (Пилюля сама прячется при одной программе.)

- [ ] **Step 3: Журнал правок** — `entities/coaching/model/types.ts`, в `ProgramChange` добавь:

```ts
  /** Программа на момент правки; удалена — programId null. */
  programId: string | null
  program: string | null
```

`labels.ts`, в `FIELDS`:

```ts
  'program-added': 'Новая программа',
  'program-active': 'Активная программа',
  'program-title': 'Название программы',
  'program-removed': 'Программа удалена',
```

`coach-changes-card.tsx`: найди, где выводится `c.exercise`, и выводи вместо него `[c.program, c.exercise].filter(Boolean).join(' · ')` (если у клиента одна программа, название всё равно полезно — оставляем всегда). Покажи, как выглядит строка, тем же классом, что был у `c.exercise`.

- [ ] **Step 4: Проверки web**

Run: `cd apps/web && npm run lint && npm run lint:deps && npm run typecheck && npm run build`
Expected: всё OK.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src
git commit -m "Web: program switcher on plan and today, program in coach changes"
```

---

### Task 11: Проверка целиком

- [ ] **Step 1: Все проверки**

Run (`apps/backend`): `npm run lint && npm run lint:deps && npm run build && npm test && npm run test:e2e`
Run (`apps/web`): `npm run lint && npm run lint:deps && npm run typecheck && npm run build`
Expected: всё зелёное.

- [ ] **Step 2: В браузере** (запуск — README; превью через `.claude/launch.json`, если есть)

Сценарий: зарегистрироваться с «Для спины» → «План»: пилюля «Для спины», «Новая из шаблона» → «Верх / низ» → «Открыть» → видна плашка «Не активная», правка упражнения → «Сегодня» показывает «Для спины» и пилюлю «по программе Для спины» → выбрать «Верх / низ» на сегодня → «Сегодня» показывает сплит → «План» → «Сделать активной» → «Сегодня» без смены на день показывает сплит. Консоль без ошибок, скриншот.

- [ ] **Step 3: Политика и CLAUDE.md**

Храним те же данные — политику (`apps/web/src/pages/privacy`) не трогаем. В `CLAUDE.md`, раздел Backend, модуль `program`: «(несколько программ на аккаунт — `programs`, активная одна, «на сегодня» — `program_days`; `/api/program*` — активная или `?programId=`)»; раздел Web: строка про `programScope` / `ProgramScope` рядом с `CoachClientScope`.

- [ ] **Step 4: Commit**

```bash
git add CLAUDE.md
git commit -m "Docs: multiple programs in project rules"
```
