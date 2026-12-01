import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/** Заметка к тренировке дня на настоящей базе (docker compose ... up -d postgres). */
describe('day notes (e2e)', () => {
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

  const notes = async (auth: Record<string, string>) =>
    (await http().get('/api/journal/day-notes').set(auth).expect(200)).body as {
      date: string;
      text: string;
    }[];

  it('one note per day: put, overwrite, empty text deletes; only own notes', async () => {
    const auth = await client();
    const other = await client();

    await http()
      .put('/api/journal/day-notes')
      .set(auth)
      .send({ date: '2026-12-01', text: '  плохо спал  ' })
      .expect(200);
    await http()
      .put('/api/journal/day-notes')
      .set(auth)
      .send({ date: '2026-11-28', text: 'бодро' })
      .expect(200);
    expect(await notes(auth)).toMatchObject([
      { date: '2026-12-01', text: 'плохо спал' },
      { date: '2026-11-28', text: 'бодро' },
    ]);

    // Повтор в тот же день заменяет текст, а не добавляет вторую заметку.
    await http()
      .put('/api/journal/day-notes')
      .set(auth)
      .send({ date: '2026-12-01', text: 'спина ныла с утра' })
      .expect(200);
    const after = await notes(auth);
    expect(after).toHaveLength(2);
    expect(after[0].text).toBe('спина ныла с утра');

    // Пустой текст удаляет заметку дня.
    const removed = await http()
      .put('/api/journal/day-notes')
      .set(auth)
      .send({ date: '2026-12-01', text: '   ' })
      .expect(200);
    expect(removed.body).toEqual({ note: null });
    expect(await notes(auth)).toMatchObject([{ date: '2026-11-28' }]);

    expect(await notes(other)).toEqual([]);
  });

  it('rejects a bad date and too long text; journal reset removes notes', async () => {
    const auth = await client();
    await http()
      .put('/api/journal/day-notes')
      .set(auth)
      .send({ date: '01.12.2026', text: 'x' })
      .expect(400);
    await http()
      .put('/api/journal/day-notes')
      .set(auth)
      .send({ date: '2026-12-01', text: 'x'.repeat(2001) })
      .expect(400);

    await http()
      .put('/api/journal/day-notes')
      .set(auth)
      .send({ date: '2026-12-01', text: 'тест' })
      .expect(200);
    await http().delete('/api/journal').set(auth).expect(204);
    expect(await notes(auth)).toEqual([]);
  });
});
