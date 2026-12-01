import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';

describe('exercise catalog (e2e)', () => {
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

  /** Каталог общий: созданное тестом удаляем, чтобы не копилось в админке. */
  const createdIds: string[] = [];

  afterAll(async () => {
    if (createdIds.length)
      await app
        .get(DataSource)
        .query(`DELETE FROM "exercise_catalog" WHERE "id" = ANY($1)`, [
          createdIds,
        ]);
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function adminToken() {
    const res = await http()
      .post('/api/admin/auth/login')
      .send({
        login: process.env.ADMIN_LOGIN ?? 'admin',
        password: process.env.ADMIN_PASSWORD ?? 'dev-admin-password',
      })
      .expect(200);
    return res.body.accessToken as string;
  }

  async function clientToken() {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    return res.body.accessToken as string;
  }

  async function coachToken(admin: string) {
    const created = await http()
      .post('/api/admin/coaches')
      .set(bearer(admin))
      .send({ name: 'Тренер каталога' })
      .expect(201);
    const login = await http()
      .post('/api/auth/login/code')
      .send({ code: created.body.code })
      .expect(200);
    return login.body.accessToken as string;
  }

  type Item = {
    id: string;
    slug: string | null;
    name: string;
    hidden: boolean;
  };

  it('client and coach get the seeded catalog', async () => {
    const admin = await adminToken();
    for (const token of [await clientToken(), await coachToken(admin)]) {
      const res = await http()
        .get('/api/exercise-catalog')
        .set(bearer(token))
        .expect(200);
      const list = res.body as Item[];
      expect(list.length).toBeGreaterThanOrEqual(80);
      expect(list.find((e) => e.slug === 'barbell-bench-press')).toMatchObject({
        name: 'Жим штанги лёжа',
        muscle: 'chest',
        weighted: true,
        step: 2.5,
      });
    }
  });

  it('admin adds, edits and hides; hidden is gone for users', async () => {
    const admin = await adminToken();
    const client = await clientToken();
    const name = `Тест каталога ${Date.now()}`;

    const created = await http()
      .post('/api/admin/catalog')
      .set(bearer(admin))
      .send({ name, muscle: 'core', unit: 'sec', repsMin: 20, repsMax: 40 })
      .expect(201);
    expect(created.body).toMatchObject({
      name,
      short: name,
      weighted: false,
      step: 0,
      slug: null,
    });
    const id = created.body.id as string;
    createdIds.push(id);

    const seen = async () =>
      (
        (
          await http()
            .get('/api/exercise-catalog')
            .set(bearer(client))
            .expect(200)
        ).body as Item[]
      ).some((e) => e.id === id);
    expect(await seen()).toBe(true);

    await http()
      .patch(`/api/admin/catalog/${id}`)
      .set(bearer(admin))
      .send({ hidden: true })
      .expect(200);
    expect(await seen()).toBe(false);

    const all = await http()
      .get('/api/admin/catalog')
      .set(bearer(admin))
      .expect(200);
    expect((all.body as Item[]).find((e) => e.id === id)?.hidden).toBe(true);
  });

  it('rejects bad fields and user tokens on admin routes', async () => {
    const admin = await adminToken();
    const client = await clientToken();
    await http()
      .post('/api/admin/catalog')
      .set(bearer(admin))
      .send({ name: 'Плохая мышца', muscle: 'neck', unit: 'reps' })
      .expect(400);
    await http()
      .post('/api/admin/catalog')
      .set(bearer(admin))
      .send({
        name: 'Наоборот',
        muscle: 'legs',
        unit: 'reps',
        repsMin: 15,
        repsMax: 8,
      })
      .expect(400);
    await http().get('/api/admin/catalog').set(bearer(client)).expect(401);
    await http().get('/api/exercise-catalog').set(bearer(admin)).expect(401);
  });
});
