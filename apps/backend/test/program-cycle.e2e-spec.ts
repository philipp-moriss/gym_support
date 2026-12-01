import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * Неделя 1 — с первой тренировки, а не с недели регистрации: иначе вес,
 * настроенный на неделю 1, на первой тренировке приходит из другой недели.
 */
describe('program cycle start (e2e)', () => {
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

  async function client() {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'back', acceptPrivacy: true })
      .expect(201);
    return { Authorization: `Bearer ${res.body.accessToken as string}` };
  }

  const entry = (date: string) => ({
    date,
    exercise: 'Ягодичный мост',
    sets: 3,
    reps: 12,
    weight: 20,
  });

  const settings = async (auth: Record<string, string>) =>
    (await http().get('/api/program').set(auth).expect(200)).body.settings as {
      startDate: string;
      cycleStarted: boolean;
    };

  it('starts the cycle on the week of the first workout, once', async () => {
    const auth = await client();
    expect((await settings(auth)).cycleStarted).toBe(false);

    // Первая тренировка в среду — неделя 1 с понедельника этой недели.
    await http()
      .post('/api/journal/entries')
      .set(auth)
      .send(entry('2026-12-02'))
      .expect(201);
    expect(await settings(auth)).toMatchObject({
      startDate: '2026-11-30',
      cycleStarted: true,
    });

    // Дальше старт не двигается.
    await http()
      .post('/api/journal/entries')
      .set(auth)
      .send(entry('2026-12-16'))
      .expect(201);
    expect((await settings(auth)).startDate).toBe('2026-11-30');
  });

  it('keeps a start date set by hand', async () => {
    const auth = await client();
    await http()
      .patch('/api/program/settings')
      .set(auth)
      .send({ startDate: '2026-11-16' })
      .expect(200);
    expect((await settings(auth)).cycleStarted).toBe(true);

    await http()
      .post('/api/journal/entries')
      .set(auth)
      .send(entry('2026-12-02'))
      .expect(201);
    expect((await settings(auth)).startDate).toBe('2026-11-16');
  });

  it('imported history does not start the cycle', async () => {
    const auth = await client();
    await http()
      .post('/api/journal/entries/import')
      .set(auth)
      .send({ entries: [entry('2026-10-05')] })
      .expect(200);
    expect((await settings(auth)).cycleStarted).toBe(false);
  });
});
