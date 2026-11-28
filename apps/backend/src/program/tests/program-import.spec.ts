import { normalizeImport, stepFor } from '../services/program-import';

/** Ответ агента на пример тренера (вариант №2) + мусор, который надо отбросить. */
const reply = {
  workouts: [
    {
      title: 'Вариант 2',
      exercises: [
        {
          name: 'Вертикальная тяга, рога, обратный хват',
          short: 'Вертикальная тяга',
          muscle: 'back',
          unit: 'reps',
          perSide: true,
          weight: 7.5,
          sets: 4,
          repsMin: 15,
          repsMax: 15,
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
            tips: ['Противовес 45 кг', 'Отдых 1,5–2 мин'],
            alternative: { name: 'вложенная замена не нужна' },
          },
        },
        {
          name: 'Болгарские выпады',
          short: 'Болгарские выпады',
          muscle: 'glutes',
          unit: 'reps',
          perSide: true,
          weight: '3',
          sets: 3,
          repsMin: 8,
          repsMax: 8,
          tips: [],
          alternative: null,
        },
        {
          name: 'Без мышцы',
          muscle: 'tail',
          sets: 3,
          repsMin: 10,
          repsMax: 10,
        },
        { name: '', muscle: 'back', sets: 3, repsMin: 10, repsMax: 10 },
        {
          name: 'Сведения на грудь сидя',
          muscle: 'chest',
          unit: 'reps',
          weight: 10,
          sets: 40,
          repsMin: 15,
          repsMax: 12,
        },
        {
          name: 'Тяга 5 тонн',
          muscle: 'back',
          weight: 5000,
          sets: 3,
          repsMin: 5,
          repsMax: 5,
        },
      ],
    },
    { title: '', exercises: [] },
  ],
  unparsed: ['непонятная строка', 42],
};

describe('normalizeImport', () => {
  const result = normalizeImport(reply);
  const [workout] = result.workouts;
  const [pull, lunges, flyes] = workout.exercises;

  it('keeps valid exercises with weight, sets, reps, side and tips', () => {
    expect(result.workouts).toHaveLength(1);
    expect(workout.title).toBe('Вариант 2');
    expect(pull).toMatchObject({
      name: 'Вертикальная тяга, рога, обратный хват',
      short: 'Вертикальная тяга',
      muscle: 'back',
      perSide: true,
      weight: 7.5,
      sets: 4,
      repsMin: 15,
      repsMax: 15,
      tips: ['Отдых 2 мин'],
    });
    // Число строкой — тоже число.
    expect(lunges.weight).toBe(3);
  });

  it('bodyweight / counterweight: no weight, reps grow', () => {
    expect(pull.alternative).toMatchObject({
      name: 'Гравитрон',
      weight: null,
      tips: ['Противовес 45 кг', 'Отдых 1,5–2 мин'],
    });
    expect(pull.alternative).not.toHaveProperty('alternative');
  });

  it('clamps numbers and fixes a reversed rep range', () => {
    expect(flyes).toMatchObject({
      weight: 10,
      sets: 10,
      repsMin: 12,
      repsMax: 15,
      short: 'Сведения на грудь сидя',
    });
  });

  it('drops broken exercises and empty workouts, counts them', () => {
    expect(workout.exercises).toHaveLength(3);
    // Без мышцы, без названия, вес 5000 кг.
    expect(result.dropped).toBe(3);
    expect(result.unparsed).toEqual(['непонятная строка']);
  });

  it('rejects a reply without workouts', () => {
    expect(() => normalizeImport({ summary: 'нет' })).toThrow();
    expect(() => normalizeImport({ workouts: [] })).toThrow();
  });
});

describe('stepFor', () => {
  it('small weights grow by 1 kg, big ones by 2.5, none — by reps', () => {
    expect(stepFor(0)).toBe(0);
    expect(stepFor(2)).toBe(1);
    expect(stepFor(20)).toBe(2.5);
  });
});
