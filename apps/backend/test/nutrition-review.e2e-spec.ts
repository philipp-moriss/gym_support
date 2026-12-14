import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import {
  ACCOUNTS,
  AI_AGENT,
  type Accounts,
  type AiAgent,
  type AiSlot,
} from '../src/shared';

const calls: { slot: AiSlot; data: string }[] = [];
let fail = false;
const agent: AiAgent = {
  run: (slot, data) => {
    calls.push({ slot, data });
    if (fail) return Promise.reject(new Error('agent down'));
    return Promise.resolve({
      summary: 'Калории держишь, белка маловато.',
      good: ['Записывал еду 5 дней из 7'],
      improve: ['Добавь творог на завтрак', ''],
      days: [
        { date: '2026-12-08', note: 'Пицца на ужин' },
        { date: '2026-12-09', note: 'Не было записей' },
      ],
    });
  },
};

describe('nutrition week review (e2e)', () => {
  let app: INestApplication<App>;
  let accounts: Accounts;

  beforeAll(async () => {
    process.env.AI_NUTRITION_REVIEW_DAILY_LIMIT = '2';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AI_AGENT)
      .useValue(agent)
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.setGlobalPrefix('api');
    await app.init();
    accounts = app.get(ACCOUNTS);
  });

  afterAll(async () => {
    delete process.env.AI_NUTRITION_REVIEW_DAILY_LIMIT;
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('Pro only, needs 4 logged days, stores the review, marks it stale, keeps a daily limit', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken as string}` };
    const userId = res.body.user.id as string;
    const food = (date: string, name: string, grams: number) =>
      http()
        .post('/api/nutrition/entries')
        .set(auth)
        .send({ date, name, grams, kcal: 270, protein: 11, fat: 10, carbs: 33 })
        .expect(201);

    await http()
      .get('/api/nutrition/review')
      .set(auth)
      .expect(200)
      .expect({ review: null, stale: false });
    await http()
      .post('/api/nutrition/review')
      .set(auth)
      .send({ to: '2026-12-13' })
      .expect(403);
    await accounts.update(userId, { pro: true });

    // Записей за 3 дня — мало.
    await food('2026-12-07', 'Курица', 300);
    await food('2026-12-08', 'Пицца', 900);
    await food('2026-12-10', 'Овсянка', 200);
    const few = await http()
      .post('/api/nutrition/review')
      .set(auth)
      .send({ to: '2026-12-13' })
      .expect(400);
    expect(few.body.message).toContain('сейчас 3');
    expect(calls).toHaveLength(0);

    await food('2026-12-12', 'Курица', 300);
    const done = await http()
      .post('/api/nutrition/review')
      .set(auth)
      .send({ to: '2026-12-13' })
      .expect(200);
    expect(done.body).toMatchObject({
      stale: false,
      left: 1,
      review: {
        from: '2026-12-07',
        to: '2026-12-13',
        stats: { loggedDays: 4, average: { kcal: 1148 } },
        result: {
          summary: 'Калории держишь, белка маловато.',
          improve: ['Добавь творог на завтрак'],
          days: [{ date: '2026-12-08', note: 'Пицца на ужин' }],
        },
      },
    });
    // В ИИ уходят посчитанные цифры и еда, без логина и id.
    expect(calls[0].slot).toBe('nutrition_week');
    const data = JSON.parse(calls[0].data) as Record<string, unknown>;
    expect(data).toMatchObject({ loggedDays: 4, goal: null });
    expect(calls[0].data).not.toContain(userId);
    expect(calls[0].data).toContain('Пицца 900 г — 2430 ккал');

    // Повторный просмотр — без ИИ; запись в ту неделю делает разбор устаревшим.
    await http()
      .get('/api/nutrition/review')
      .set(auth)
      .expect(200)
      .expect((r) => expect(r.body.stale).toBe(false));
    await food('2026-12-13', 'Яблоко', 150);
    const stale = await http()
      .get('/api/nutrition/review')
      .set(auth)
      .expect(200);
    expect(stale.body.stale).toBe(true);
    expect(calls).toHaveLength(1);

    // Сбой агента — 503, запуск засчитан; лимит 2 в сутки исчерпан.
    fail = true;
    await http()
      .post('/api/nutrition/review')
      .set(auth)
      .send({ to: '2026-12-13' })
      .expect(503);
    fail = false;
    await http()
      .post('/api/nutrition/review')
      .set(auth)
      .send({ to: '2026-12-13' })
      .expect(429);
    // Прежний разбор остался.
    const kept = await http()
      .get('/api/nutrition/review')
      .set(auth)
      .expect(200);
    expect(kept.body.review.result.summary).toBe(
      'Калории держишь, белка маловато.',
    );

    // Удаление аккаунта уносит разбор каскадом (FK) — проверяем, что не мешает.
    await http()
      .delete('/api/auth/account')
      .set(auth)
      .send({ code: res.body.code as string })
      .expect(204);
  });
});
