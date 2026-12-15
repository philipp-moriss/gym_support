import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/** Несколько программ у клиента (docker compose ... up -d postgres). */
describe('programs (e2e)', () => {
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

  async function register(template = 'back') {
    const res = await http()
      .post('/api/auth/register')
      .send({ template, acceptPrivacy: true })
      .expect(201);
    return {
      auth: bearer(res.body.accessToken as string),
      id: res.body.user.id as string,
      code: res.body.code as string,
    };
  }

  it('registration gives one active program named after the template', async () => {
    const { auth } = await register('back');
    const res = await http().get('/api/programs').set(auth).expect(200);
    expect(res.body.programs).toEqual([
      expect.objectContaining({ title: 'Для спины', active: true }),
    ]);
    expect(res.body.programs[0].exercises).toBeGreaterThan(0);
    expect(res.body.today).toBeNull();
    const program = await http().get('/api/program').set(auth).expect(200);
    expect(program.body.program).toMatchObject({
      id: res.body.programs[0].id,
      title: 'Для спины',
      active: true,
    });
  });

  it('second program from a template stays inactive and is editable by programId', async () => {
    const { auth } = await register('back');
    const created = await http()
      .post('/api/programs')
      .set(auth)
      .send({ title: ' Сплит ', template: 'upper-lower' })
      .expect(201);
    expect(created.body).toMatchObject({ title: 'Сплит', active: false });
    const splitId = created.body.id as string;

    const active = await http().get('/api/program').set(auth).expect(200);
    expect(active.body.program.title).toBe('Для спины');

    const split = await http()
      .get(`/api/program?programId=${splitId}`)
      .set(auth)
      .expect(200);
    expect(split.body.program).toMatchObject({ id: splitId, active: false });
    expect(split.body.settings.workouts.length).toBeGreaterThan(0);

    const ex = split.body.exercises[0];
    await http()
      .patch(`/api/program/exercises/${ex.id}?programId=${splitId}`)
      .set(auth)
      .send({ name: 'Только в сплите' })
      .expect(200);
    const again = await http().get('/api/program').set(auth).expect(200);
    expect(
      again.body.exercises.some(
        (e: { name: string }) => e.name === 'Только в сплите',
      ),
    ).toBe(false);
  });

  it('foreign or malformed programId is 404', async () => {
    const a = await register();
    const b = await register();
    const list = await http().get('/api/programs').set(b.auth).expect(200);
    await http()
      .get(`/api/program?programId=${list.body.programs[0].id}`)
      .set(a.auth)
      .expect(404);
    await http().get('/api/program?programId=nope').set(a.auth).expect(404);
  });
});
