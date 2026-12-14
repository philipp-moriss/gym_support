import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * Согласие с политикой и удаление аккаунта (docker compose ... up -d postgres). Отдельный файл — своё приложение и
 * свой счётчик лимита входа по IP.
 */
describe('account privacy (e2e)', () => {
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

  it('privacy consent is required; account deletion needs the code and removes the data', async () => {
    const http = request(app.getHttpServer());
    await http
      .post('/api/auth/register')
      .send({ template: 'empty' })
      .expect(400);
    const reg = await http
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    expect(reg.body.user.privacyAccepted).toBe(true);
    expect(reg.body.user.name).toBeNull();
    // Имя или псевдоним можно дать сразу при регистрации.
    const withName = await http
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true, name: ' Качок ' })
      .expect(201);
    expect(withName.body.user.name).toBe('Качок');
    const auth = { Authorization: `Bearer ${reg.body.accessToken}` };
    const accepted = await http.post('/api/auth/privacy').set(auth).expect(200);
    expect(accepted.body.privacyAccepted).toBe(true);

    // Своё имя: поставить, проверить длину, убрать пустым.
    const named = await http
      .patch('/api/auth/me')
      .set(auth)
      .send({ name: '  Филипп ' })
      .expect(200);
    expect(named.body.name).toBe('Филипп');
    await http
      .patch('/api/auth/me')
      .set(auth)
      .send({ name: 'x'.repeat(81) })
      .expect(400);
    await http.patch('/api/auth/me').set(auth).send({}).expect(400);
    const cleared = await http
      .patch('/api/auth/me')
      .set(auth)
      .send({ name: '' })
      .expect(200);
    expect(cleared.body.name).toBeNull();
    await http.patch('/api/auth/me').send({ name: 'Чужой' }).expect(401);

    await http
      .post('/api/nutrition/entries')
      .set(auth)
      .send({
        date: '2026-12-01',
        name: 'Банан',
        grams: 120,
        kcal: 89,
        protein: 1,
        fat: 0,
        carbs: 23,
        meal: 'lunch',
      })
      .expect(201);

    const wrong = reg.body.code === '00000000' ? '11111111' : '00000000';
    await http
      .delete('/api/auth/account')
      .set(auth)
      .send({ code: wrong })
      .expect(403);
    await http
      .delete('/api/auth/account')
      .set(auth)
      .send({ code: reg.body.code })
      .expect(204);
    await http.get('/api/auth/me').set(auth).expect(401);
    await http
      .post('/api/auth/login/code')
      .send({ code: reg.body.code })
      .expect(401);
    await http
      .post('/api/auth/refresh')
      .send({ refreshToken: reg.body.refreshToken })
      .expect(401);
  });
});
