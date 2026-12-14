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
      .send({ template: 'empty', acceptPrivacy: true })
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
      .send({ ...oats, meal: 'breakfast' })
      .expect(201);
    expect(saved.body.meal).toBe('breakfast');
    expect(saved.body).toMatchObject({ name: 'Овсянка на воде', grams: 250 });
    await http()
      .post('/api/nutrition/entries')
      .set(auth)
      .send({ ...oats, name: 'Банан', grams: 120, kcal: 89 })
      .expect(201);

    await http()
      .patch(`/api/nutrition/entries/${saved.body.id}`)
      .set(auth)
      .send({ grams: 200, meal: 'lunch' })
      .expect(200);
    await http()
      .post('/api/nutrition/entries')
      .set(auth)
      .send({ ...oats, meal: 'snack' })
      .expect(400);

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

    const stats = await http()
      .get('/api/nutrition/stats')
      .set(auth)
      .expect(200);
    // 200 г овсянки + 120 г банана; ккал как в истории.
    expect(stats.body).toEqual({
      entries: 2,
      days: [
        expect.objectContaining({ date: '2026-11-28', grams: 320, kcal: 283 }),
      ],
    });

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

  it('body weight: one per day, overwrite, private', async () => {
    const auth = await client();
    const other = await client();
    await http()
      .put('/api/nutrition/weights/2026-11-20')
      .set(auth)
      .send({ kg: 80.04 })
      .expect(200);
    await http()
      .put('/api/nutrition/weights/2026-11-27')
      .set(auth)
      .send({ kg: 79.5 })
      .expect(200);
    // Тот же день — перезапись, а не вторая запись.
    await http()
      .put('/api/nutrition/weights/2026-11-27')
      .set(auth)
      .send({ kg: 79.2 })
      .expect(200);
    const list = await http()
      .get('/api/nutrition/weights')
      .set(auth)
      .expect(200);
    expect(list.body).toEqual([
      { date: '2026-11-20', kg: 80 },
      { date: '2026-11-27', kg: 79.2 },
    ]);
    expect(
      (await http().get('/api/nutrition/weights').set(other).expect(200)).body,
    ).toEqual([]);
    await http()
      .put('/api/nutrition/weights/2026-11-27')
      .set(auth)
      .send({ kg: 12 })
      .expect(400);
    await http()
      .put('/api/nutrition/weights/27.11')
      .set(auth)
      .send({ kg: 80 })
      .expect(400);
    await http()
      .delete('/api/nutrition/weights/2026-11-20')
      .set(auth)
      .expect(204);
    await http()
      .delete('/api/nutrition/weights/2026-11-20')
      .set(auth)
      .expect(404);
  });

  it('meal times: defaults, own ranges, validated order', async () => {
    const auth = await client();
    expect(
      (await http().get('/api/nutrition/settings').set(auth).expect(200)).body,
    ).toEqual({ mealTimes: { breakfast: 300, lunch: 660, dinner: 960 } });
    const mealTimes = { breakfast: 420, lunch: 720, dinner: 1080 };
    await http()
      .put('/api/nutrition/settings')
      .set(auth)
      .send({ mealTimes })
      .expect(200);
    expect(
      (await http().get('/api/nutrition/settings').set(auth).expect(200)).body,
    ).toEqual({ mealTimes });
    await http()
      .put('/api/nutrition/settings')
      .set(auth)
      .send({ mealTimes: { breakfast: 720, lunch: 660, dinner: 960 } })
      .expect(400);
    await http()
      .put('/api/nutrition/settings')
      .set(auth)
      .send({ mealTimes: { breakfast: 300, lunch: 660, dinner: 1440 } })
      .expect(400);
    const other = await client();
    expect(
      (await http().get('/api/nutrition/settings').set(other).expect(200)).body
        .mealTimes.breakfast,
    ).toBe(300);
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

  it('dishes from ingredients: computed per 100 g, edited, private', async () => {
    const auth = await client();
    const rice = {
      name: 'Рис',
      grams: 100,
      kcal: 350,
      protein: 7,
      fat: 1,
      carbs: 78,
    };
    const oil = {
      name: 'Масло',
      grams: 10,
      kcal: 900,
      protein: 0,
      fat: 100,
      carbs: 0,
    };

    const dish = await http()
      .post('/api/nutrition/dishes')
      .set(auth)
      .send({ name: 'Плов', ingredients: [rice, oil], cookedGrams: 300 })
      .expect(201);
    expect(dish.body).toMatchObject({
      name: 'Плов',
      kcal: 146.7,
      fat: 3.7,
      cookedGrams: 300,
      ingredients: [rice, oil],
    });

    const foods = await http()
      .get('/api/nutrition/foods')
      .set(auth)
      .expect(200);
    expect(foods.body.own).toEqual([
      expect.objectContaining({ id: dish.body.id, name: 'Плов', kcal: 146.7 }),
    ]);

    // Без веса готового — на сумму ингредиентов.
    const edited = await http()
      .put(`/api/nutrition/dishes/${dish.body.id}`)
      .set(auth)
      .send({ name: 'Плов', ingredients: [rice, oil], cookedGrams: null })
      .expect(200);
    expect(edited.body).toMatchObject({ kcal: 400, cookedGrams: null });

    // Невозможный вес готового, пустой состав, занятое имя.
    await http()
      .post('/api/nutrition/dishes')
      .set(auth)
      .send({ name: 'Каша', ingredients: [oil], cookedGrams: 5 })
      .expect(400);
    await http()
      .post('/api/nutrition/dishes')
      .set(auth)
      .send({ name: 'Каша', ingredients: [] })
      .expect(400);
    await http()
      .post('/api/nutrition/dishes')
      .set(auth)
      .send({ name: 'плов', ingredients: [rice] })
      .expect(409);

    // Обычный продукт блюдом не правится; чужое блюдо — тоже.
    const plain = await http()
      .post('/api/nutrition/foods')
      .set(auth)
      .send({ name: 'Хлеб', kcal: 250, protein: 8, fat: 2, carbs: 48 })
      .expect(201);
    expect(plain.body).toMatchObject({ ingredients: null, cookedGrams: null });
    // Свой продукт правится; блюдо так не правится, занятое имя — 409.
    await http()
      .put(`/api/nutrition/foods/${plain.body.id}`)
      .set(auth)
      .send({ name: 'Хлеб ржаной', kcal: 210, protein: 6, fat: 1, carbs: 42 })
      .expect(200)
      .expect((r) =>
        expect(r.body).toMatchObject({ name: 'Хлеб ржаной', kcal: 210 }),
      );
    await http()
      .put(`/api/nutrition/foods/${plain.body.id}`)
      .set(auth)
      .send({ name: 'ПЛОВ', kcal: 210, protein: 6, fat: 1, carbs: 42 })
      .expect(409);
    await http()
      .put(`/api/nutrition/foods/${dish.body.id}`)
      .set(auth)
      .send({ name: 'Плов', kcal: 100, protein: 1, fat: 1, carbs: 1 })
      .expect(404);
    await http()
      .put(`/api/nutrition/dishes/${plain.body.id}`)
      .set(auth)
      .send({ name: 'Хлеб', ingredients: [rice] })
      .expect(404);
    const other = await client();
    await http()
      .put(`/api/nutrition/dishes/${dish.body.id}`)
      .set(other)
      .send({ name: 'Плов', ingredients: [rice] })
      .expect(404);
    // Удаление блюда — как своего продукта.
    await http()
      .delete(`/api/nutrition/foods/${dish.body.id}`)
      .set(auth)
      .expect(204);
  });
});
