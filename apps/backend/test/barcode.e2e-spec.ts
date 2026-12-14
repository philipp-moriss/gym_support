import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import {
  OPEN_FOOD_FACTS,
  type FoodFactsSource,
} from '../src/nutrition/services/open-food-facts';

// Уникальные коды на прогон: база общая, прошлые прогоны не мешают.
const run = String(Date.now()).slice(-8);
const COLA = `46${run}01`;
const UNKNOWN = `46${run}02`;

const asked: string[] = [];
const off: FoodFactsSource = {
  lookup: (code) => {
    asked.push(code);
    return Promise.resolve(
      code === COLA
        ? {
            found: true,
            product: {
              name: 'Кока-Кола',
              kcal: 44,
              protein: 0,
              fat: 0,
              carbs: 10.9,
              portion: 330,
            },
          }
        : { found: false, name: code === UNKNOWN ? 'Батончик Х' : null },
    );
  },
};

/** Штрихкоды: своя база → Open Food Facts → внесённое с этикетки. */
describe('barcodes (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OPEN_FOOD_FACTS)
      .useValue(off)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it('finds via Open Food Facts once, then from own base; fills unknown by hand', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken as string}` };

    const first = await http()
      .get(`/api/nutrition/barcode/${COLA}`)
      .set(auth)
      .expect(200);
    expect(first.body.product).toMatchObject({
      code: COLA,
      name: 'Кока-Кола',
      kcal: 44,
      portion: 330,
      source: 'off',
    });
    await http().get(`/api/nutrition/barcode/${COLA}`).set(auth).expect(200);
    expect(asked.filter((c) => c === COLA)).toHaveLength(1);

    const unknown = await http()
      .get(`/api/nutrition/barcode/${UNKNOWN}`)
      .set(auth)
      .expect(200);
    expect(unknown.body).toEqual({ product: null, name: 'Батончик Х' });

    const added = await http()
      .post('/api/nutrition/barcode')
      .set(auth)
      .send({
        code: UNKNOWN,
        name: 'Батончик Х',
        kcal: 380,
        protein: 20,
        fat: 15,
        carbs: 40,
        portion: 50,
      })
      .expect(201);
    expect(added.body.product).toMatchObject({ source: 'user', portion: 50 });
    // Теперь находится сразу и у всех, наружу больше не ходим.
    const again = await http()
      .get(`/api/nutrition/barcode/${UNKNOWN}`)
      .set(auth)
      .expect(200);
    expect(again.body.product).toMatchObject({ name: 'Батончик Х', kcal: 380 });
    expect(asked.filter((c) => c === UNKNOWN)).toHaveLength(1);

    // Чужую запись не переписать.
    const overwrite = await http()
      .post('/api/nutrition/barcode')
      .set(auth)
      .send({ code: COLA, name: 'Вода', kcal: 0, protein: 0, fat: 0, carbs: 0 })
      .expect(201);
    expect(overwrite.body.product.name).toBe('Кока-Кола');

    await http().get('/api/nutrition/barcode/12ab').set(auth).expect(400);

    // Удалили аккаунт — продукт остался в общей базе, но без автора.
    const ds = app.get(DataSource);
    const author = async () => {
      const rows = await ds.query<{ addedBy: string | null }[]>(
        `SELECT "addedBy" FROM food_barcodes WHERE code = $1`,
        [UNKNOWN],
      );
      return rows[0]?.addedBy;
    };
    expect(await author()).toBeTruthy();
    await http()
      .delete('/api/auth/account')
      .set(auth)
      .send({ code: res.body.code as string })
      .expect(204);
    expect(await author()).toBeNull();
    const other = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    const kept = await http()
      .get(`/api/nutrition/barcode/${UNKNOWN}`)
      .set({ Authorization: `Bearer ${other.body.accessToken as string}` })
      .expect(200);
    expect(kept.body.product).toMatchObject({ name: 'Батончик Х', kcal: 380 });
  });

  it('admin lists, fixes and removes barcodes without seeing the author', async () => {
    const login = await http()
      .post('/api/admin/auth/login')
      .send({
        login: process.env.ADMIN_LOGIN ?? 'admin',
        password: process.env.ADMIN_PASSWORD ?? 'dev-admin-password',
      })
      .expect(200);
    const admin = {
      Authorization: `Bearer ${login.body.accessToken as string}`,
    };

    // Поиск по началу кода; источник — для чипов.
    const list = await http()
      .get('/api/admin/barcodes')
      .query({ q: UNKNOWN, limit: 10 })
      .set(admin)
      .expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.counts).toEqual({ all: 1, off: 0, user: 1 });
    expect(list.body.items[0]).toMatchObject({
      code: UNKNOWN,
      name: 'Батончик Х',
      source: 'user',
    });
    expect(list.body.items[0]).not.toHaveProperty('addedBy');
    const byName = await http()
      .get('/api/admin/barcodes')
      .query({ q: 'кока', source: 'off' })
      .set(admin)
      .expect(200);
    expect(byName.body.items.map((b: { code: string }) => b.code)).toContain(
      COLA,
    );

    const fixed = await http()
      .patch(`/api/admin/barcodes/${UNKNOWN}`)
      .set(admin)
      .send({ kcal: 390.04, portion: null })
      .expect(200);
    expect(fixed.body).toMatchObject({ kcal: 390, portion: null });
    await http()
      .patch(`/api/admin/barcodes/${UNKNOWN}`)
      .set(admin)
      .send({ protein: 120 })
      .expect(400);

    await http()
      .delete(`/api/admin/barcodes/${UNKNOWN}`)
      .set(admin)
      .expect(204);
    await http()
      .delete(`/api/admin/barcodes/${UNKNOWN}`)
      .set(admin)
      .expect(404);
    await http().delete('/api/admin/barcodes/12ab').set(admin).expect(400);

    // Пользовательский токен к админке не подходит.
    const user = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    await http()
      .get('/api/admin/barcodes')
      .set({ Authorization: `Bearer ${user.body.accessToken as string}` })
      .expect(401);
  });
});
