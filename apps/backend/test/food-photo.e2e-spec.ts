import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { ACCOUNTS, type Accounts } from '../src/shared';
import {
  FOOD_VISION,
  type FoodVision,
} from '../src/food-photo/services/gemini.client';

const calls: Parameters<FoodVision['analyze']>[0][] = [];
const vision: FoodVision = {
  analyze: (input) => {
    calls.push(input);
    if (input.hintLabel)
      return Promise.resolve({
        title: 'Два йогурта',
        products: [
          {
            name: 'йогурт сладкий',
            score: 2,
            verdict: 'Много сахара',
            pros: [],
            cons: ['12 г сахара'],
            per100: { kcal: 110, protein: 3, fat: 3, carbs: 17 },
          },
          { name: '', score: 5 },
          {
            name: 'Йогурт греческий',
            score: 7,
            verdict: 'Белок',
            pros: ['10 г белка', '', 'без сахара'],
            cons: [],
            per100: { kcal: 60, protein: 10, fat: 2, carbs: 500 },
          },
        ],
        best: 2,
        answer: 'Больше белка в греческом.',
        note: '',
      });
    return Promise.resolve({
      title: 'Гречка с котлетой',
      items: [
        {
          name: 'Гречка',
          grams: 200,
          kcal: 110,
          protein: 4,
          fat: 1,
          carbs: 21,
        },
        {
          name: 'Котлета',
          grams: 0,
          kcal: 220,
          protein: 15,
          fat: 15,
          carbs: 6,
        },
      ],
      note: 'Масло в гречке не видно',
    });
  },
};

/** Тиниест JPEG не нужен: base64 проверяется формой, картинку смотрит Gemini. */
const image = Buffer.from('fake-jpeg-bytes').toString('base64');

describe('food photo (e2e)', () => {
  let app: INestApplication<App>;
  let accounts: Accounts;

  beforeAll(async () => {
    process.env.AI_PHOTO_DAILY_LIMIT = '2';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FOOD_VISION)
      .useValue(vision)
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
    delete process.env.AI_PHOTO_DAILY_LIMIT;
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('estimates foods, checks numbers, keeps its own daily limit', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken as string}` };

    // Без Pro фото закрыты; Pro включает админ.
    await http()
      .post('/api/food-photo')
      .set(auth)
      .send({ image, mimeType: 'image/jpeg' })
      .expect(403);
    await http()
      .post('/api/food-photo/check')
      .set(auth)
      .send({ image, mimeType: 'image/jpeg' })
      .expect(403);
    await accounts.update(res.body.user.id as string, { pro: true });

    await http()
      .post('/api/food-photo')
      .send({ image, mimeType: 'image/jpeg' })
      .expect(401);
    await http()
      .post('/api/food-photo')
      .set(auth)
      .send({ image: 'не base64!', mimeType: 'image/jpeg' })
      .expect(400);
    await http()
      .post('/api/food-photo')
      .set(auth)
      .send({ image, mimeType: 'image/gif' })
      .expect(400);

    const first = await http()
      .post('/api/food-photo')
      .set(auth)
      .send({ image, mimeType: 'image/jpeg', hint: 'без масла' })
      .expect(200);
    expect(first.body).toEqual({
      title: 'Гречка с котлетой',
      items: [
        {
          name: 'Гречка',
          grams: 200,
          kcal: 110,
          protein: 4,
          fat: 1,
          carbs: 21,
        },
      ],
      note: 'Масло в гречке не видно',
      dropped: 1,
      left: 1,
    });
    expect(calls.at(-1)).toMatchObject({ image, hint: 'без масла' });
    expect(calls.at(-1)!.instruction).toContain('нутрициолог');

    await http()
      .post('/api/food-photo')
      .set(auth)
      .send({ image, mimeType: 'image/png' })
      .expect(200);
    const over = await http()
      .post('/api/food-photo')
      .set(auth)
      .send({ image, mimeType: 'image/png' })
      .expect(429);
    expect(over.body.message).toBe('Фото на сегодня закончились');

    // Разбор продукта — тот же лимит фото: он уже исчерпан.
    await http()
      .post('/api/food-photo/check')
      .set(auth)
      .send({ image, mimeType: 'image/jpeg' })
      .expect(429);

    // Лимит фото не трогает лимит разбора текста.
    await http()
      .post('/api/journal/import/parse')
      .set(auth)
      .send({ text: 'жим 40 3х10', today: '2026-12-14' })
      .expect((r) => expect(r.status).not.toBe(429));
  });

  it('checks products: score, best, answer to the note', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken as string}` };
    await accounts.update(res.body.user.id as string, { pro: true });

    await http()
      .post('/api/food-photo/check')
      .send({ image, mimeType: 'image/jpeg' })
      .expect(401);
    await http()
      .post('/api/food-photo/check')
      .set(auth)
      .send({ image, mimeType: 'image/jpeg', note: 'x'.repeat(301) })
      .expect(400);

    const check = await http()
      .post('/api/food-photo/check')
      .set(auth)
      .send({ image, mimeType: 'image/jpeg', note: 'где больше белка?' })
      .expect(200);
    expect(check.body).toEqual({
      title: 'Два йогурта',
      products: [
        {
          name: 'Йогурт сладкий',
          score: 2,
          verdict: 'Много сахара',
          pros: [],
          cons: ['12 г сахара'],
          per100: { kcal: 110, protein: 3, fat: 3, carbs: 17 },
        },
        {
          name: 'Йогурт греческий',
          score: 5,
          verdict: 'Белок',
          pros: ['10 г белка', 'без сахара'],
          cons: [],
          per100: null,
        },
      ],
      best: 1,
      answer: 'Больше белка в греческом.',
      note: '',
      left: 1,
    });
    expect(calls.at(-1)).toMatchObject({
      hint: 'где больше белка?',
      hintLabel: 'Заметка или вопрос человека',
    });
    expect(calls.at(-1)!.instruction).toContain('продукт');
  });
});
