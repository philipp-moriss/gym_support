import type {
  DayPlan,
  ExerciseTemplate,
  ProgramTemplateData,
} from './program.types';

/**
 * Только одна гиря, 3 дня: две тренировки на всё тело по очереди.
 * А — присед, жим, тяга; Б — взятие, выпады, турецкий подъём. Махи — в обеих:
 * главное упражнение с гирей. Названия совпадают с каталогом — оттуда фото
 * и «Как делать». Гири идут шагом 4 кг (8, 12, 16, 20, 24).
 */

const day = (
  gym: DayPlan['gym'],
  title: string,
  workout: string | null = null,
): DayPlan => ({ gym, title, extras: [], workout });

const both = ['kb-a', 'kb-b'];

const exercises: ExerciseTemplate[] = [
  {
    id: 'kb-halo',
    name: 'Гало с гирей',
    short: 'Гало',
    muscle: 'shoulders',
    group: 'warmup',
    unit: 'reps',
    perSide: true,
    base: 8,
    step: 4,
    targetSets: 2,
    repsMin: 5,
    repsMax: 8,
    workouts: both,
    tips: [
      'Лёгкая гиря: это разминка плеч и корпуса.',
      'Повторы — в каждую сторону.',
    ],
  },
  {
    id: 'kb-swing',
    name: 'Махи гирей двумя руками',
    short: 'Махи гирей',
    muscle: 'glutes',
    group: 'main',
    unit: 'reps',
    base: 16,
    step: 4,
    targetSets: 5,
    repsMin: 10,
    repsMax: 15,
    workouts: both,
    tips: [
      'Движение из таза, руки только держат гирю.',
      'Наверху встань прямо: ягодицы сжаты, без прогиба назад.',
      'Отдых между подходами — пока дыхание не восстановится.',
    ],
  },
  {
    id: 'kb-goblet',
    name: 'Гоблет-присед с гирей',
    short: 'Гоблет-присед',
    muscle: 'legs',
    group: 'main',
    unit: 'reps',
    base: 12,
    step: 4,
    targetSets: 3,
    repsMin: 8,
    repsMax: 12,
    workouts: ['kb-a'],
    tips: [
      'Гиря у груди за рожки, локти вниз.',
      'Глубина — пока поясница не начинает округляться.',
    ],
  },
  {
    id: 'kb-press',
    name: 'Жим гири одной рукой стоя',
    short: 'Жим гири',
    muscle: 'shoulders',
    group: 'main',
    unit: 'reps',
    perSide: true,
    base: 8,
    step: 4,
    targetSets: 3,
    repsMin: 5,
    repsMax: 8,
    workouts: ['kb-a'],
    tips: [
      'Ягодицы и живот напряжены, корпус не отклоняется.',
      'Повторы — на каждую руку.',
    ],
  },
  {
    id: 'kb-row',
    name: 'Тяга гири в наклоне одной рукой',
    short: 'Тяга гири',
    muscle: 'back',
    group: 'main',
    unit: 'reps',
    perSide: true,
    base: 12,
    step: 4,
    targetSets: 3,
    repsMin: 8,
    repsMax: 12,
    workouts: ['kb-a'],
    tips: [
      'Спина ровная, свободной рукой упрись в колено.',
      'Тяни локоть к поясу. Повторы — на каждую руку.',
    ],
  },
  {
    id: 'kb-clean',
    name: 'Взятие гири на грудь одной рукой',
    short: 'Взятие на грудь',
    muscle: 'glutes',
    group: 'main',
    unit: 'reps',
    perSide: true,
    base: 12,
    step: 4,
    targetSets: 3,
    repsMin: 5,
    repsMax: 8,
    workouts: ['kb-b'],
    tips: [
      'Гиря идёт близко к телу и мягко ложится на предплечье.',
      'Повторы — на каждую руку.',
    ],
  },
  {
    id: 'kb-lunge',
    name: 'Выпады назад с гирей',
    short: 'Выпады',
    muscle: 'legs',
    group: 'main',
    unit: 'reps',
    perSide: true,
    base: 8,
    step: 4,
    targetSets: 3,
    repsMin: 8,
    repsMax: 12,
    workouts: ['kb-b'],
    tips: ['Гиря у груди, корпус прямо.', 'Повторы — на каждую ногу.'],
  },
  {
    id: 'kb-getup',
    name: 'Турецкий подъём с гирей',
    short: 'Турецкий подъём',
    muscle: 'core',
    group: 'main',
    unit: 'reps',
    perSide: true,
    base: 8,
    step: 4,
    targetSets: 3,
    repsMin: 1,
    repsMax: 3,
    workouts: ['kb-b'],
    tips: [
      'Медленно, по шагам; взгляд на гирю, рука прямая.',
      'Сначала освой движение без веса или с самой лёгкой гирей.',
    ],
  },
  {
    id: 'kb-carry',
    name: 'Прогулка с гирей в одной руке',
    short: 'Прогулка с гирей',
    muscle: 'core',
    group: 'main',
    unit: 'sec',
    perSide: true,
    base: 16,
    step: 4,
    targetSets: 2,
    repsMin: 30,
    repsMax: 45,
    workouts: ['kb-a'],
    tips: [
      'Корпус прямо, не заваливайся в сторону гири. Время — на каждую руку.',
    ],
  },
];

const rules = [
  'Разминка 5 минут: суставы, гало, несколько лёгких махов.',
  'Сначала техника: махи — движение таза, а не приседание и не подъём руками.',
  'Оставляй 1–3 повтора в запасе, гирю не бросай и не роняй на ноги.',
  'Есть повторы с верхом диапазона во всех подходах — бери гирю на 4 кг тяжелее.',
  'Стартовые веса — ориентир: для жима и турецкого подъёма гиря легче, чем для махов. Гиря одна — ставь её вес и растите по повторам.',
  'Повторы упёрлись в верх диапазона, а тяжелее гири нет — добавь подход или делай медленнее опускание.',
  'Боль в пояснице или плече — остановиться и снизить вес; мышечная усталость — норма.',
];

/** Гиря, 3 дня: пн А, ср Б, пт А. */
export const kettlebell: ProgramTemplateData = {
  workouts: [
    { id: 'kb-a', title: 'Гиря А' },
    { id: 'kb-b', title: 'Гиря Б' },
  ],
  exercises,
  rules,
  schedule: [
    day('yes', 'Гиря А', 'kb-a'),
    day('no', 'Отдых'),
    day('yes', 'Гиря Б', 'kb-b'),
    day('no', 'Отдых'),
    day('yes', 'Гиря А', 'kb-a'),
    day('no', 'Отдых'),
    day('no', 'Отдых'),
  ],
};
