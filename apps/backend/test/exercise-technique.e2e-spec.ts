import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/** Фото и «Как делать» у каталога и упражнений на настоящей базе. */
describe('exercise technique (e2e)', () => {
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

  it('catalog and template exercises carry photos and how-to', async () => {
    const reg = await http()
      .post('/api/auth/register')
      .send({ template: 'back', acceptPrivacy: true })
      .expect(201);
    const auth = bearer(reg.body.accessToken as string);

    const catalog = (
      await http().get('/api/exercise-catalog').set(auth).expect(200)
    ).body as { name: string; images: string[]; howTo: string[] }[];
    const bench = catalog.find((c) => c.name === 'Жим штанги лёжа')!;
    expect(bench.images).toEqual([
      '/exercise-images/barbell-bench-press/0.jpg',
      '/exercise-images/barbell-bench-press/1.jpg',
    ]);
    expect(bench.howTo.length).toBeGreaterThanOrEqual(2);

    const program = (await http().get('/api/program').set(auth).expect(200))
      .body as {
      exercises: { id: string; images: string[]; howTo: string[] }[];
    };
    const mine = program.exercises.find((e) => e.id === 'bench')!;
    expect(mine.images).toEqual(bench.images);
    expect(mine.howTo).toEqual(bench.howTo);
  });

  it('an exercise keeps photos through an edit; bad image paths are rejected', async () => {
    const reg = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    const auth = bearer(reg.body.accessToken as string);
    const body = {
      name: 'Жим штанги лёжа',
      muscle: 'chest',
      group: 'main',
      unit: 'reps',
      base: 40,
      step: 2.5,
      images: ['/exercise-images/barbell-bench-press/0.jpg'],
      howTo: ['Ляг на скамью.', 'Выжми штангу.'],
    };
    const created = await http()
      .post('/api/program/exercises')
      .set(auth)
      .send(body)
      .expect(201);
    const updated = await http()
      .patch(`/api/program/exercises/${created.body.id as string}`)
      .set(auth)
      .send({ base: 42.5 })
      .expect(200);
    expect(updated.body).toMatchObject({
      images: body.images,
      howTo: body.howTo,
    });

    await http()
      .post('/api/program/exercises')
      .set(auth)
      .send({ ...body, images: ['https://example.com/x.jpg'] })
      .expect(400);
  });
});
