import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * Новый код клиенту, потерявшему свой (docker compose ... up -d postgres). Отдельный файл — своё приложение и
 * свой счётчик лимита входа по IP.
 */
describe('client code reset (e2e)', () => {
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

  async function coachToken() {
    const login = process.env.ADMIN_LOGIN ?? 'admin';
    const password = process.env.ADMIN_PASSWORD ?? 'dev-admin-password';
    const admin = (
      await http()
        .post('/api/admin/auth/login')
        .send({ login, password })
        .expect(200)
    ).body.accessToken as string;
    const created = await http()
      .post('/api/admin/coaches')
      .set(bearer(admin))
      .send({ name: 'Тренер E2E' })
      .expect(201);
    const signedIn = await http()
      .post('/api/auth/login/code')
      .send({ code: created.body.code })
      .expect(200);
    return {
      token: signedIn.body.accessToken as string,
      id: created.body.coach.id as string,
      admin,
    };
  }

  it('new code for a lost one: coach only for clients they created, admin for any client', async () => {
    const coach = await coachToken();
    const created = await http()
      .post('/api/coach/clients')
      .set(bearer(coach.token))
      .send({ name: 'Борис' })
      .expect(201);
    const ownId = created.body.client.id as string;
    expect(created.body.client.canResetCode).toBe(true);
    const oldLogin = await http()
      .post('/api/auth/login/code')
      .send({ code: created.body.code })
      .expect(200);
    // Заведён тренером: политику ещё не принимал.
    expect(oldLogin.body.user.privacyAccepted).toBe(false);

    const reset = await http()
      .post(`/api/coach/clients/${ownId}/code`)
      .set(bearer(coach.token))
      .expect(200);
    expect(reset.body.code).toMatch(/^\d{8}$/);
    await http()
      .post('/api/auth/login/code')
      .send({ code: created.body.code })
      .expect(401);
    await http()
      .get('/api/auth/me')
      .set(bearer(oldLogin.body.accessToken))
      .expect(401);
    await http()
      .post('/api/auth/login/code')
      .send({ code: reset.body.code })
      .expect(200);

    // Пришёл по приглашению — код выдаёт только админ.
    const self = await http()
      .post('/api/auth/register')
      .send({ acceptPrivacy: true })
      .expect(201);
    const invite = await http()
      .post('/api/coach/invites')
      .set(bearer(coach.token))
      .expect(201);
    await http()
      .post('/api/coaching/link')
      .set(bearer(self.body.accessToken))
      .send({ code: invite.body.code })
      .expect(200);
    const list = await http()
      .get('/api/coach/clients')
      .set(bearer(coach.token))
      .expect(200);
    expect(
      list.body.find((c: { id: string }) => c.id === self.body.user.id)
        .canResetCode,
    ).toBe(false);
    await http()
      .post(`/api/coach/clients/${self.body.user.id}/code`)
      .set(bearer(coach.token))
      .expect(403);

    const byAdmin = await http()
      .post(`/api/admin/clients/${self.body.user.id}/code`)
      .set(bearer(coach.admin))
      .expect(200);
    const login = await http()
      .post('/api/auth/login/code')
      .send({ code: byAdmin.body.code })
      .expect(200);
    // Ручка для клиентов не трогает тренеров.
    await http()
      .post(`/api/admin/clients/${coach.id}/code`)
      .set(bearer(coach.admin))
      .expect(404);

    // Pro включает админ; клиент видит его в /auth/me.
    const me = () =>
      http()
        .get('/api/auth/me')
        .set(bearer(login.body.accessToken as string));
    expect((await me().expect(200)).body.pro).toBe(false);
    const patched = await http()
      .patch(`/api/admin/clients/${self.body.user.id}`)
      .set(bearer(coach.admin))
      .send({ pro: true })
      .expect(200);
    expect(patched.body.pro).toBe(true);
    expect((await me().expect(200)).body.pro).toBe(true);
    await http()
      .patch(`/api/admin/clients/${self.body.user.id}`)
      .set(bearer(coach.token))
      .send({ pro: true })
      .expect(401);
  });
});
