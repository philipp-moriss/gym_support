import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AI_AGENT, type AiAgent } from '../src/shared';

const reply = {
  entries: [
    {
      date: '2026-11-27',
      exercise: 'Жим лёжа',
      unit: 'reps',
      weight: 40,
      sets: 3,
      reps: 10,
      setReps: [12, 10, 8],
      effort: 8,
      pain: null,
      notes: '',
    },
    {
      date: '2026-11-28',
      exercise: 'Планка',
      unit: 'sec',
      weight: 0,
      sets: 3,
      reps: 45,
      setReps: null,
      effort: null,
      pain: 2,
      notes: 'держал ровно',
    },
  ],
  unparsed: [],
};

const sent: { slot: string; data: string }[] = [];
const agent: AiAgent = {
  run: (slot, data) => {
    sent.push({ slot, data });
    return Promise.resolve(structuredClone(reply));
  },
};

/** Дневник из текста: разбор → превью → обычный импорт записей. */
describe('journal import from text (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.AI_IMPORT_DAILY_LIMIT = '2';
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
  });

  afterAll(async () => {
    delete process.env.AI_IMPORT_DAILY_LIMIT;
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('parses with the client date, saves via import, shares the limit', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken as string}` };

    const parsed = await http()
      .post('/api/journal/import/parse')
      .set(auth)
      .send({ text: 'Вчера жим 40кг 12,10,8 тяжело', today: '2026-11-29' })
      .expect(200);
    expect(sent.at(-1)).toEqual({
      slot: 'journal_import',
      data: 'Сегодня: 2026-11-29\n\nВчера жим 40кг 12,10,8 тяжело',
    });
    expect(parsed.body).toMatchObject({ dropped: 0, left: 1 });
    expect(parsed.body.entries[0]).toMatchObject({
      exercise: 'Жим лёжа',
      setReps: [12, 10, 8],
      effort: 8,
    });

    // Разбор не пишет в дневник; пишет обычный импорт.
    const before = await http().get('/api/journal/entries').set(auth);
    expect(before.body).toEqual([]);
    const saved = await http()
      .post('/api/journal/entries/import')
      .set(auth)
      .send({
        entries: parsed.body.entries.map(
          ({ unit: _u, ...e }: Record<string, unknown>) => ({
            ...e,
            exerciseId: null,
          }),
        ),
      })
      .expect(200);
    expect(saved.body).toEqual({ added: 2, skipped: 0 });

    // Лимит общий с разбором программы: 2 в сутки на всё.
    await http()
      .post('/api/program/import/parse')
      .set(auth)
      .send({ text: 'Тренировка: жим 40кг 3х10' })
      .expect((r) => expect([200, 400]).toContain(r.status));
    await http()
      .post('/api/journal/import/parse')
      .set(auth)
      .send({ text: 'сегодня присед 60 3х8', today: '2026-11-29' })
      .expect(429);
  });
});
