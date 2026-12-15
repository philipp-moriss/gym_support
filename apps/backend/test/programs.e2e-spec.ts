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
      again.body.exercises.some(
        (e: { name: string }) => e.name === 'Только в сплите',
      ),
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
    // Две активации разом сдвигают цикл один раз.
    const [back, twice] = await Promise.all([
      http().post(`/api/programs/${first.program.id}/activate`).set(auth),
      http().post(`/api/programs/${first.program.id}/activate`).set(auth),
    ]);
    expect([back.status, twice.status]).toEqual([200, 200]);
    expect(back.body.settings.startDate).toBe('2026-11-02');
    expect(twice.body.settings.startDate).toBe('2026-11-02');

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
    await http().get(`/api/program?programId=${ids[0]}`).set(auth).expect(404);
    await http().delete(`/api/programs/${ids[0]}`).set(auth).expect(404);
    await http()
      .patch('/api/programs/nope')
      .set(auth)
      .send({ title: 'x' })
      .expect(404);
  });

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
      .expect((r) =>
        expect(r.body).toEqual({ today: { date, programId: split.body.id } }),
      );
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
      .send({
        date,
        exerciseId: ex.id,
        exercise: ex.name,
        sets: 3,
        reps: 10,
        weight: 20,
      })
      .expect(201);
    const after = (
      await http().get(`/api/program?programId=${split.body.id}`).set(auth)
    ).body;
    expect(after.settings.cycleStarted).toBe(true);
    expect(
      (await http().get('/api/program').set(auth)).body.settings.cycleStarted,
    ).toBe(false);

    await http()
      .post(`/api/programs/${split.body.id}/activate`)
      .set(auth)
      .expect(200);
    expect((await http().get('/api/programs').set(auth)).body.today).toBeNull();

    // Активная на сегодня не ставится, null — убрать.
    await http()
      .put('/api/programs/today')
      .set(auth)
      .send({ date, programId: split.body.id })
      .expect(200)
      .expect((r) => expect(r.body).toEqual({ today: null }));
    await http()
      .put('/api/programs/today')
      .set(auth)
      .send({ date, programId: null })
      .expect(200)
      .expect((r) => expect(r.body).toEqual({ today: null }));
    expect((await http().get('/api/programs').set(auth)).body.today).toBeNull();
  });

  it('full journal reset: active cycle starts on the client week, others start fresh', async () => {
    const { auth } = await register('back');
    const split = await http()
      .post('/api/programs')
      .set(auth)
      .send({ title: 'Сплит', template: 'upper-lower' })
      .expect(201);
    const queries = ['', `?programId=${split.body.id}`];
    for (const q of queries) {
      const { exercises } = (await http().get(`/api/program${q}`).set(auth))
        .body;
      await http()
        .patch(`/api/program/settings${q}`)
        .set(auth)
        .send({
          startDate: '2026-10-19',
          resetAt: '2026-11-02',
          swaps: { [exercises[0].id]: exercises[1].id },
        })
        .expect(200)
        .expect((r) => expect(r.body.cycleStarted).toBe(true));
    }

    // Неактивная на паузе: после сброса пауза снята, активация не сдвинет цикл.
    await app
      .get(DataSource)
      .query(
        `UPDATE "programs" SET "pausedAt" = now() - interval '15 days' WHERE id = $1`,
        [split.body.id],
      );

    await http()
      .delete('/api/journal')
      .set(auth)
      .send({ date: 'вчера' })
      .expect(400);
    // Четверг у клиента → старт с понедельника его недели.
    await http()
      .delete('/api/journal')
      .set(auth)
      .send({ date: '2026-12-17' })
      .expect(204);

    const [active, inactive] = await Promise.all(
      queries.map(
        async (q) =>
          (await http().get(`/api/program${q}`).set(auth)).body
            .settings as Record<string, unknown>,
      ),
    );
    expect(active).toMatchObject({
      cycleStarted: true,
      startDate: '2026-12-14',
      swaps: {},
      resetAt: null,
    });
    expect(inactive).toMatchObject({
      cycleStarted: false,
      startDate: '2026-12-14',
      swaps: {},
      resetAt: null,
    });
    const [paused] = await app
      .get(DataSource)
      .query(`SELECT "pausedAt" FROM "programs" WHERE id = $1`, [
        split.body.id,
      ]);
    expect(paused.pausedAt).toBeNull();

    // Без даты — понедельник по серверу; цикл активной всё равно начат.
    await http().delete('/api/journal').set(auth).expect(204);
    expect(
      (await http().get('/api/program').set(auth)).body.settings.cycleStarted,
    ).toBe(true);
  });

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
    // Тренер заполняет пустую программу шаблоном.
    await http()
      .post(`/api/program/template?programId=${created.body.id}`)
      .set(asClient)
      .send({ template: 'back' })
      .expect(200);
    // Прежнюю (теперь неактивную) переименовывает и удаляет.
    const old = (
      await http().get('/api/programs').set(asClient).expect(200)
    ).body.programs.find((p: { active: boolean }) => !p.active) as {
      id: string;
      title: string;
    };
    await http()
      .patch(`/api/programs/${old.id}`)
      .set(asClient)
      .send({ title: 'Старая' })
      .expect(200);
    await http().delete(`/api/programs/${old.id}`).set(asClient).expect(204);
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
      .body as {
      field: string;
      program: string | null;
      before: string | null;
      after: string | null;
    }[];
    expect(changes.map((c) => c.field)).toEqual(
      expect.arrayContaining([
        'program-added',
        'program-active',
        'program-template',
        'program-title',
        'program-removed',
      ]),
    );
    const byField = (f: string) => changes.find((c) => c.field === f);
    expect(byField('program-active')?.program).toBe('Гиря');
    expect(byField('program-template')).toMatchObject({
      program: 'Гиря',
      after: 'Для спины',
    });
    expect(byField('program-title')).toMatchObject({
      before: old.title,
      after: 'Старая',
    });
    expect(byField('program-removed')).toMatchObject({ before: 'Старая' });
  });

  it('account deletion removes programs', async () => {
    const { auth, id, code } = await register('back');
    const more = await http()
      .post('/api/programs')
      .set(auth)
      .send({ title: 'Ещё', template: 'upper-lower' })
      .expect(201);
    await http()
      .put('/api/programs/today')
      .set(auth)
      .send({ date: '2026-12-16', programId: more.body.id })
      .expect(200);
    await http()
      .delete('/api/auth/account')
      .set(auth)
      .send({ code })
      .expect(204);
    const ds = app.get(DataSource);
    for (const table of [
      'programs',
      'program_days',
      'exercises',
      'program_settings',
    ]) {
      const [{ n }] = await ds.query(
        `SELECT count(*)::int AS n FROM "${table}" WHERE "userId" = $1`,
        [id],
      );
      expect({ table, n }).toEqual({ table, n: 0 });
    }
  });
});
