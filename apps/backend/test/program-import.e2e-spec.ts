import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AI_AGENT, type AiAgent } from '../src/shared';

/** Ответ агента на текст тренера (варианты №1 и №3, сокращённо). */
const reply = {
  workouts: [
    {
      title: 'Вариант 1',
      exercises: [
        {
          name: 'Румынская тяга',
          short: 'Румынская тяга',
          muscle: 'legs',
          unit: 'reps',
          perSide: false,
          weight: 30,
          sets: 2,
          repsMin: 12,
          repsMax: 12,
          tips: ['Разминка: 20 кг × 15, 2 подхода', 'Отдых 2–3 мин'],
          alternative: null,
        },
        {
          name: 'Сгибания ног лёжа',
          short: 'Сгибания ног',
          muscle: 'legs',
          unit: 'reps',
          perSide: false,
          weight: 9,
          sets: 3,
          repsMin: 15,
          repsMax: 15,
          tips: ['Валик на уровне 2-й дырки'],
          alternative: null,
        },
      ],
    },
    {
      title: 'Вариант 3',
      exercises: [
        {
          name: 'Австралийские подтягивания в петлях TRX',
          short: 'Австралийские подтягивания',
          muscle: 'back',
          unit: 'reps',
          perSide: false,
          weight: null,
          sets: 4,
          repsMin: 12,
          repsMax: 12,
          tips: ['Отдых 2 мин'],
          alternative: {
            name: 'Гравитрон',
            short: 'Гравитрон',
            muscle: 'back',
            unit: 'reps',
            perSide: false,
            weight: null,
            sets: 4,
            repsMin: 12,
            repsMax: 12,
            tips: ['Противовес 45 кг'],
          },
        },
        {
          name: 'Разводка на плечи стоя с гантелями',
          short: 'Разводка на плечи',
          muscle: 'shoulders',
          unit: 'reps',
          perSide: true,
          weight: 2,
          sets: 4,
          repsMin: 15,
          repsMax: 15,
          tips: ['Отдых 2–3 мин'],
          alternative: null,
        },
      ],
    },
  ],
  unparsed: [],
};

let agentFails = false;
const calls: string[] = [];
const agent: AiAgent = {
  run: (slot, data) => {
    calls.push(`${slot}:${data.slice(0, 20)}`);
    return agentFails
      ? Promise.reject(new Error('AI agent responded 502'))
      : Promise.resolve(structuredClone(reply));
  },
};

const TEXT = 'Тренировка вариант №1. Румынская тяга 20кг 2х15;30кг 2х12';

describe('program import from text (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.AI_IMPORT_DAILY_LIMIT = '3';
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

  async function client() {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    return { Authorization: `Bearer ${res.body.accessToken as string}` };
  }

  it('parses text to a draft without saving, then adds it as a split', async () => {
    const auth = await client();
    const parsed = await http()
      .post('/api/program/import/parse')
      .set(auth)
      .send({ text: TEXT })
      .expect(200);
    expect(calls.at(-1)).toBe(`program_import:${TEXT.slice(0, 20)}`);
    expect(parsed.body).toMatchObject({ dropped: 0, left: 2 });
    expect(parsed.body.workouts).toHaveLength(2);

    // Разбор ничего не сохраняет.
    const before = await http().get('/api/program').set(auth).expect(200);
    expect(before.body.exercises).toHaveLength(0);

    const saved = await http()
      .post('/api/program/import')
      .set(auth)
      .send({ workouts: parsed.body.workouts })
      .expect(200);
    const { exercises, settings } = saved.body as {
      exercises: {
        id: string;
        short: string;
        base: number;
        step: number;
        perSide: boolean;
        alternativeOf: string | null;
        workouts: string[];
        tips: string[];
      }[];
      settings: {
        workouts: { id: string; title: string }[];
        schedule: { gym: string; workout?: string | null }[];
      };
    };
    expect(settings.workouts.map((w) => w.title)).toEqual([
      'Вариант 1',
      'Вариант 3',
    ]);
    // Дни зала пустого шаблона (пн, ср, пт) — по кругу.
    const [v1, v3] = settings.workouts.map((w) => w.id);
    expect(
      settings.schedule.filter((d) => d.gym === 'yes').map((d) => d.workout),
    ).toEqual([v1, v3, v1]);

    const by = (short: string) => exercises.find((e) => e.short === short)!;
    expect(by('Румынская тяга')).toMatchObject({
      base: 30,
      step: 2.5,
      workouts: [v1],
      tips: ['Разминка: 20 кг × 15, 2 подхода', 'Отдых 2–3 мин'],
    });
    expect(by('Разводка на плечи')).toMatchObject({
      base: 2,
      step: 1,
      perSide: true,
    });
    // Без веса — растут повторы; замена привязана к основному.
    const trx = by('Австралийские подтягивания');
    expect(trx).toMatchObject({ base: 0, step: 0, workouts: [v3] });
    expect(by('Гравитрон')).toMatchObject({
      alternativeOf: trx.id,
      workouts: [v3],
    });
    expect(exercises).toHaveLength(5);
  });

  it('checks the edited draft again and keeps the daily limit', async () => {
    const auth = await client();
    await http()
      .post('/api/program/import')
      .set(auth)
      .send({ workouts: [{ title: 'X', exercises: [{ name: 'Без мышцы' }] }] })
      .expect(400);

    agentFails = true;
    const failed = await http()
      .post('/api/program/import/parse')
      .set(auth)
      .send({ text: TEXT })
      .expect(503);
    expect(failed.body.message).toContain('ИИ сейчас не отвечает');
    agentFails = false;

    // Лимит 3 в сутки, неудачный разбор тоже считается.
    await http()
      .post('/api/program/import/parse')
      .set(auth)
      .send({ text: TEXT })
      .expect(200);
    await http()
      .post('/api/program/import/parse')
      .set(auth)
      .send({ text: TEXT })
      .expect(200);
    const limited = await http()
      .post('/api/program/import/parse')
      .set(auth)
      .send({ text: TEXT })
      .expect(429);
    expect(limited.body.retryAfterSec).toBeGreaterThan(0);
  });
});
