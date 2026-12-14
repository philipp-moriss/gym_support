import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import {
  FOOD_VISION,
  type FoodVision,
} from '../src/food-photo/services/gemini.client';

const calls: Parameters<FoodVision['analyze']>[0][] = [];
const vision: FoodVision = {
  analyze: (input) => {
    calls.push(input);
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

    // Лимит фото не трогает лимит разбора текста.
    await http()
      .post('/api/journal/import/parse')
      .set(auth)
      .send({ text: 'жим 40 3х10', today: '2026-12-14' })
      .expect((r) => expect(r.status).not.toBe(429));
  });
});
