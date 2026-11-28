import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/** Питание на настоящей базе (docker compose ... up -d postgres). */
describe('nutrition (e2e)', () => {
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

  async function client() {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty' })
      .expect(201);
    return bearer(res.body.accessToken as string);
  }

  const oats = {
    date: '2026-11-28',
    name: ' Овсянка на воде ',
    grams: 250,
    kcal: 88,
    protein: 3,
    fat: 1.7,
    carbs: 15,
  };

  it('logs food by day, sums history, keeps it private', async () => {
    const auth = await client();
    const other = await client();

    const saved = await http()
      .post('/api/nutrition/entries')
      .set(auth)
      .send(oats)
      .expect(201);
    expect(saved.body).toMatchObject({ name: 'Овсянка на воде', grams: 250 });
    await http()
      .post('/api/nutrition/entries')
      .set(auth)
      .send({ ...oats, name: 'Банан', grams: 120, kcal: 89 })
      .expect(201);

    await http()
      .patch(`/api/nutrition/entries/${saved.body.id}`)
      .set(auth)
      .send({ grams: 200 })
      .expect(200);

    const day = await http()
      .get('/api/nutrition/entries?date=2026-11-28')
      .set(auth)
      .expect(200);
    expect(day.body.map((e: { name: string }) => e.name)).toEqual([
      'Овсянка на воде',
      'Банан',
    ]);

    const days = await http().get('/api/nutrition/days').set(auth).expect(200);
    // 200 г × 88 + 120 г × 89 = 176 + 106.8
    expect(days.body).toEqual([
      expect.objectContaining({ date: '2026-11-28', kcal: 283 }),
    ]);

    const foods = await http()
      .get('/api/nutrition/foods')
      .set(auth)
      .expect(200);
    expect(foods.body.recent).toHaveLength(2);
    expect(foods.body.base.length).toBeGreaterThan(50);

    // Чужому не видно и не правится.
    const theirs = await http()
      .get('/api/nutrition/entries?date=2026-11-28')
      .set(other)
      .expect(200);
    expect(theirs.body).toEqual([]);
    await http()
      .delete(`/api/nutrition/entries/${saved.body.id}`)
      .set(other)
      .expect(404);
    await http()
      .delete(`/api/nutrition/entries/${saved.body.id}`)
      .set(auth)
      .expect(204);
  });

  it('own products and goal', async () => {
    const auth = await client();
    const product = {
      name: 'Мой батончик',
      kcal: 380,
      protein: 20,
      fat: 15,
      carbs: 40,
    };
    await http()
      .post('/api/nutrition/foods')
      .set(auth)
      .send(product)
      .expect(201);
    await http()
      .post('/api/nutrition/foods')
      .set(auth)
      .send({ ...product, name: 'мой батончик' })
      .expect(409);

    expect(
      (await http().get('/api/nutrition/goal').set(auth).expect(200)).body,
    ).toEqual({ goal: null });
    const goal = { kcal: 2200, protein: 140, fat: 70, carbs: 250 };
    await http().put('/api/nutrition/goal').set(auth).send(goal).expect(200);
    expect(
      (await http().get('/api/nutrition/goal').set(auth).expect(200)).body,
    ).toEqual({ goal: { ...goal, profile: null } });

    // Цель из калькулятора хранит анкету; кривая анкета — 400.
    const profile = {
      sex: 'female',
      age: 30,
      heightCm: 168,
      weightKg: 62.5,
      activity: 'moderate',
      aim: 'lose',
    };
    await http()
      .put('/api/nutrition/goal')
      .set(auth)
      .send({ ...goal, profile })
      .expect(200);
    expect(
      (await http().get('/api/nutrition/goal').set(auth).expect(200)).body,
    ).toEqual({ goal: { ...goal, profile } });
    await http()
      .put('/api/nutrition/goal')
      .set(auth)
      .send({ ...goal, profile: { ...profile, activity: 'couch' } })
      .expect(400);

    await http()
      .post('/api/nutrition/entries')
      .set(auth)
      .send({ ...oats, grams: 0 })
      .expect(400);
  });
});
