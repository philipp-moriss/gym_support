import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/** Онбординг тренировок: шаблон в пустую программу (docker compose ... up -d postgres). */
describe('program template (e2e)', () => {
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

  async function client(template: string) {
    const res = await http()
      .post('/api/auth/register')
      .send({ template, acceptPrivacy: true })
      .expect(201);
    return { Authorization: `Bearer ${res.body.accessToken as string}` };
  }

  it('fills an empty program once', async () => {
    const auth = await client('empty');
    const res = await http()
      .post('/api/program/template')
      .set(auth)
      .send({ template: 'full-body' })
      .expect(200);
    expect(res.body.exercises.length).toBeGreaterThan(0);
    expect(
      res.body.settings.schedule.filter(
        (d: { gym: string }) => d.gym === 'yes',
      ),
    ).toHaveLength(3);

    // Повторно — уже не пусто, ничего не затираем.
    await http()
      .post('/api/program/template')
      .set(auth)
      .send({ template: 'upper-lower' })
      .expect(409);
  });

  it('kettlebell template: two workouts, technique from the catalog', async () => {
    const auth = await client('kettlebell');
    const res = await http().get('/api/program').set(auth).expect(200);
    expect(res.body.settings.workouts.map((w: { id: string }) => w.id)).toEqual(
      ['kb-a', 'kb-b'],
    );
    const swing = res.body.exercises.find(
      (e: { id: string }) => e.id === 'kb-swing',
    );
    expect(swing.workouts).toEqual(['kb-a', 'kb-b']);
    expect(swing.images).toEqual([
      '/exercise-images/kettlebell-swing/0.jpg',
      '/exercise-images/kettlebell-swing/1.jpg',
    ]);
    expect(swing.howTo.length).toBeGreaterThan(0);
  });

  it('rejects a filled program and the empty template', async () => {
    const auth = await client('back');
    await http()
      .post('/api/program/template')
      .set(auth)
      .send({ template: 'full-body' })
      .expect(409);
    const empty = await client('empty');
    await http()
      .post('/api/program/template')
      .set(empty)
      .send({ template: 'empty' })
      .expect(400);
  });
});
