# Каталог упражнений и цвета по группам мышц: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Клиент (и тренер для клиента) добавляет упражнение выбором из каталога популярных упражнений зала и растяжки: форма заполняется сама, остаётся вписать свой вес. Админ правит каталог в админке. Цвет точек и иконок упражнений — по группе мышц.

**Architecture:** Общая таблица `exercise_catalog` в модуле `program`, стартовые ~90 записей вставляет миграция из `catalog-seed.ts`. Пользователю — `GET /api/exercise-catalog` (вне `/program`, чтобы web не слал `X-Client-Id`), админке — сервис через контракт `EXERCISE_CATALOG` и маршруты в `AdminController`. В web каталог живёт в `entities/program` (типы, запрос, `catalogToInput`, поиск), экран выбора — фича `pick-catalog-exercise`, встраивается в `widgets/exercise-manager`. В админке — `entities/catalog`, `features/edit-catalog`, `pages/catalog`.

**Tech Stack:** NestJS 11, TypeORM 1.x, PostgreSQL, class-validator, Jest + supertest; React 19, TanStack Query 5, Tailwind, lucide-react, react-router.

**Спека:** `docs/superpowers/specs/2026-12-01-exercise-catalog-design.md`

**Ветка:** `feature/exercise-catalog` от `main` (создать перед Task 1: `git switch -c feature/exercise-catalog`).

---

## Файлы

**Backend (`apps/backend`)**
- Создать `src/program/catalog-seed.ts`: `CatalogSeed`, `CATALOG_SEED` (~90 упражнений)
- Создать `src/program/entities/catalog-exercise.entity.ts`: сущность `CatalogExercise`
- Создать `src/migrations/<timestamp>-ExerciseCatalog.ts`: таблица + вставка стартовых записей
- Создать `src/shared/contracts/catalog.contract.ts`: `EXERCISE_CATALOG`, `ExerciseCatalog`, `CatalogItem`, `CatalogFields`; изменить `src/shared/contracts/index.ts`
- Создать `src/program/services/catalog.service.ts`: `normalizeCatalog`, `CatalogService`
- Создать `src/program/tests/catalog.spec.ts`
- Создать `src/program/controllers/catalog.controller.ts`: `GET /exercise-catalog`
- Изменить `src/program/program.module.ts`: сущность, сервис, контроллер, экспорт контракта
- Изменить `src/admin/dto/admin.dto.ts`: `CreateCatalogDto`, `UpdateCatalogDto`
- Изменить `src/admin/controllers/admin.controller.ts`: `GET/POST /admin/catalog`, `PATCH /admin/catalog/:id`
- Изменить `src/admin/admin.module.ts`: импорт `ProgramModule`
- Создать `test/exercise-catalog.e2e-spec.ts`

**Web (`apps/web`)**
- Изменить `src/entities/program/model/muscles.ts`: группы и цвета
- Изменить `src/entities/program/ui/exercise-icon.tsx`: иконка по типу упражнения
- Создать `src/entities/program/model/catalog.ts`, `src/entities/program/api/catalog-query.ts`; изменить `src/entities/program/index.ts`
- Изменить `src/features/edit-exercise/ui/exercise-form.tsx`: проп `draft`, обязательный вес
- Создать `src/features/pick-catalog-exercise/ui/catalog-picker.tsx`, `src/features/pick-catalog-exercise/index.ts`
- Изменить `src/widgets/exercise-manager/ui/exercise-manager.tsx`: «Добавить» через каталог

**Admin (`apps/admin`)**
- Изменить `src/shared/config/routes.ts`
- Создать `src/entities/catalog/model/types.ts`, `src/entities/catalog/api/catalog-query.ts`, `src/entities/catalog/index.ts`
- Создать `src/features/edit-catalog/model/use-catalog-mutations.ts`, `src/features/edit-catalog/ui/catalog-form.tsx`, `src/features/edit-catalog/index.ts`
- Создать `src/pages/catalog/ui/catalog-page.tsx`, `src/pages/catalog/index.ts`
- Изменить `src/app/router/router.tsx`, `src/widgets/app-shell/ui/app-shell.tsx`

---

### Task 1: Стартовый каталог `catalog-seed.ts`

**Files:**
- Create: `apps/backend/src/program/catalog-seed.ts`

- [ ] **Step 1: Создать файл с данными**

`apps/backend/src/program/catalog-seed.ts`:

```ts
import type { Muscle, Unit } from './program.types';

/** Запись стартового каталога. Снимок для миграции: правки потом — в админке. */
export interface CatalogSeed {
  slug: string;
  name: string;
  short: string;
  aliases: string[];
  muscle: Muscle;
  unit: Unit;
  perSide: boolean;
  weighted: boolean;
  step: number;
  targetSets: number;
  repsMin: number;
  repsMax: number;
  tips: string[];
}

/**
 * Короткая запись строки каталога. `step` > 0 — упражнение с весом.
 * `scheme`: «3x8-12» — подходы × повторы, «2x30-45s» — секунды, «1x15-30m» — минуты.
 */
function row(
  slug: string,
  name: string,
  short: string,
  muscle: Muscle,
  step: number,
  scheme: string,
  tips: string[],
  opts: { aliases?: string[]; perSide?: boolean } = {},
): CatalogSeed {
  const m = /^(\d+)x(\d+)(?:-(\d+))?([sm])?$/.exec(scheme);
  if (!m) throw new Error(`Bad scheme ${scheme} for ${slug}`);
  const unit: Unit = m[4] === 's' ? 'sec' : m[4] === 'm' ? 'min' : 'reps';
  const repsMin = Number(m[2]);
  return {
    slug,
    name,
    short,
    aliases: opts.aliases ?? [],
    muscle,
    unit,
    perSide: opts.perSide ?? false,
    weighted: step > 0,
    step,
    targetSets: Number(m[1]),
    repsMin,
    repsMax: m[3] ? Number(m[3]) : repsMin,
    tips,
  };
}

const side = { perSide: true };

export const CATALOG_SEED: CatalogSeed[] = [
  // Грудь
  row('barbell-bench-press', 'Жим штанги лёжа', 'Жим лёжа', 'chest', 2.5, '3x8-12',
    ['Лопатки сведены и прижаты к скамье, стопы на полу.', 'Опускай штангу к низу груди подконтрольно.'],
    { aliases: ['жим лежа', 'bench press'] }),
  row('incline-bench-press', 'Жим штанги на наклонной скамье', 'Жим на наклонной', 'chest', 2.5, '3x8-12',
    ['Наклон скамьи 30–45°, штанга опускается к верху груди.']),
  row('dumbbell-bench-press', 'Жим гантелей лёжа', 'Жим гантелей', 'chest', 1, '3x8-12',
    ['Локти под углом около 45° к корпусу, не разводи их в стороны.']),
  row('incline-dumbbell-press', 'Жим гантелей на наклонной скамье', 'Жим гантелей на наклонной', 'chest', 1, '3x8-12',
    ['Наверху гантели не стукай друг о друга — держи напряжение.']),
  row('chest-press-machine', 'Жим от груди в тренажёре', 'Жим в тренажёре', 'chest', 2.5, '3x10-15',
    ['Рукояти на уровне середины груди, спина прижата к спинке.']),
  row('dumbbell-fly', 'Разводка гантелей лёжа', 'Разводка', 'chest', 1, '3x12-15',
    ['Локти чуть согнуты и не меняют угол, опускай до лёгкого растяжения груди.']),
  row('cable-crossover', 'Сведение рук в кроссовере', 'Кроссовер', 'chest', 2.5, '3x12-15',
    ['Шаг вперёд, корпус чуть наклонён, своди руки дугой перед собой.']),
  row('pec-deck', 'Сведение рук в тренажёре', 'Бабочка', 'chest', 2.5, '3x12-15',
    ['Плечи опущены, своди руки без рывка и задержись на секунду.'],
    { aliases: ['бабочка', 'батерфляй', 'butterfly'] }),
  row('push-up', 'Отжимания от пола', 'Отжимания', 'chest', 0, '3x10-20',
    ['Тело прямой линией, рёбра вниз, грудь касается пола почти полностью.']),
  row('dips', 'Отжимания на брусьях', 'Брусья', 'chest', 0, '3x8-12',
    ['Опускайся до угла 90° в локтях, плечи не поднимай к ушам.']),

  // Спина
  row('lat-pulldown', 'Тяга вертикального блока к груди', 'Вертикальная тяга', 'back', 2.5, '3x10-12',
    ['Тяни локтями вниз к рёбрам, корпус почти неподвижен.'],
    { aliases: ['тяга верхнего блока'] }),
  row('seated-cable-row', 'Тяга горизонтального блока', 'Горизонтальная тяга', 'back', 2.5, '3x10-12',
    ['Спина ровная, без раскачки; в конце сведи лопатки.'],
    { aliases: ['тяга нижнего блока'] }),
  row('pull-up', 'Подтягивания', 'Подтягивания', 'back', 0, '3x5-10',
    ['Начинай движение с опускания лопаток, без рывков ногами.']),
  row('assisted-pull-up', 'Подтягивания в гравитроне', 'Гравитрон', 'back', 2.5, '3x8-12',
    ['Вес здесь — помощь: чем он меньше, тем тяжелее.'],
    { aliases: ['гравитрон'] }),
  row('barbell-row', 'Тяга штанги в наклоне', 'Тяга в наклоне', 'back', 2.5, '3x8-12',
    ['Наклон около 45°, спина ровная, тяни штангу к низу живота.']),
  row('dumbbell-row', 'Тяга гантели одной рукой', 'Тяга гантели', 'back', 1, '3x10-12',
    ['Опора рукой и коленом о скамью, тяни гантель к поясу.'], side),
  row('t-bar-row', 'Тяга Т-грифа', 'Т-гриф', 'back', 2.5, '3x8-12',
    ['Грудь вперёд, поясница нейтральная, локти вдоль корпуса.']),
  row('chest-supported-row', 'Тяга гантелей лёжа на наклонной скамье', 'Тяга лёжа на скамье', 'back', 1, '3x10-12',
    ['Грудь прижата к скамье — так поясница без нагрузки.']),
  row('straight-arm-pulldown', 'Пуловер на блоке прямыми руками', 'Пуловер на блоке', 'back', 2.5, '3x12-15',
    ['Руки почти прямые, веди рукоять дугой к бёдрам.']),
  row('deadlift', 'Становая тяга', 'Становая', 'back', 2.5, '3x5-8',
    ['Гриф скользит по ногам, спина ровная от начала до конца.']),
  row('hyperextension', 'Гиперэкстензия', 'Гиперэкстензия', 'back', 0, '3x12-15',
    ['Поднимайся до прямой линии тела, без переразгибания поясницы.']),

  // Плечи
  row('overhead-press', 'Жим штанги стоя', 'Армейский жим', 'shoulders', 2.5, '3x6-10',
    ['Ягодицы и пресс напряжены, без прогиба в пояснице.'],
    { aliases: ['армейский жим'] }),
  row('seated-dumbbell-press', 'Жим гантелей сидя', 'Жим гантелей сидя', 'shoulders', 1, '3x8-12',
    ['Спина прижата к спинке, гантели опускай до уровня ушей.']),
  row('shoulder-press-machine', 'Жим вверх в тренажёре', 'Жим вверх в тренажёре', 'shoulders', 2.5, '3x10-12',
    ['Рукояти на уровне плеч в начале, локти не разгибай до щелчка.']),
  row('lateral-raise', 'Махи гантелями в стороны', 'Махи в стороны', 'shoulders', 1, '3x12-15',
    ['Поднимай до уровня плеч, локти чуть согнуты, без раскачки.']),
  row('cable-lateral-raise', 'Отведение руки в сторону в кроссовере', 'Отведение в кроссовере', 'shoulders', 2.5, '3x12-15',
    ['Трос идёт за спиной или перед телом, поднимай руку до уровня плеча.'], side),
  row('rear-delt-fly', 'Разводка гантелей в наклоне', 'Задняя дельта', 'shoulders', 1, '3x12-15',
    ['Наклон почти горизонтальный, разводи руки без сведения лопаток.']),
  row('reverse-pec-deck', 'Обратная бабочка', 'Обратная бабочка', 'shoulders', 2.5, '3x12-15',
    ['Грудь прижата к спинке, разводи руки в стороны до линии плеч.']),

  // Руки
  row('barbell-curl', 'Сгибание рук со штангой', 'Бицепс со штангой', 'arms', 2.5, '3x10-12',
    ['Локти прижаты к корпусу, без помощи спиной.']),
  row('dumbbell-curl', 'Сгибание рук с гантелями', 'Бицепс с гантелями', 'arms', 1, '3x10-12',
    ['Разворачивай ладонь вверх по ходу подъёма.']),
  row('hammer-curl', 'Молотки с гантелями', 'Молотки', 'arms', 1, '3x10-12',
    ['Ладони смотрят друг на друга всё движение.']),
  row('cable-curl', 'Сгибание рук на нижнем блоке', 'Бицепс на блоке', 'arms', 2.5, '3x12-15',
    ['Локти неподвижны, наверху сожми бицепс.']),
  row('preacher-curl', 'Сгибание рук на скамье Скотта', 'Скамья Скотта', 'arms', 2.5, '3x10-12',
    ['Внизу не разгибай руку до конца резко — береги локоть.']),
  row('triceps-pushdown', 'Разгибание рук на блоке', 'Трицепс на блоке', 'arms', 2.5, '3x12-15',
    ['Локти прижаты к бокам, разгибай руки до конца.']),
  row('overhead-triceps-extension', 'Разгибание гантели из-за головы', 'Трицепс из-за головы', 'arms', 1, '3x10-12',
    ['Локти смотрят вперёд и не расходятся в стороны.']),
  row('skull-crusher', 'Французский жим лёжа', 'Французский жим', 'arms', 2.5, '3x10-12',
    ['Опускай гриф ко лбу или за голову, локти неподвижны.']),
  row('close-grip-bench', 'Жим лёжа узким хватом', 'Жим узким хватом', 'arms', 2.5, '3x8-10',
    ['Хват на ширине плеч, локти идут вдоль корпуса.']),
  row('bench-dips', 'Обратные отжимания от скамьи', 'Отжимания от скамьи', 'arms', 0, '3x10-15',
    ['Таз близко к скамье, опускайся до 90° в локтях.']),

  // Ноги
  row('back-squat', 'Приседания со штангой', 'Присед', 'legs', 2.5, '3x6-10',
    ['Колени идут по линии носков, спина ровная, вес на всей стопе.'],
    { aliases: ['присед', 'squat'] }),
  row('goblet-squat', 'Гоблет-присед с гантелью', 'Гоблет-присед', 'legs', 1, '3x10-12',
    ['Гантель у груди, локти между коленями внизу.']),
  row('leg-press', 'Жим ногами', 'Жим ногами', 'legs', 5, '3x10-15',
    ['Поясница прижата к спинке, колени не выпрямляй до щелчка.']),
  row('hack-squat', 'Гакк-приседания', 'Гакк-присед', 'legs', 5, '3x8-12',
    ['Опускайся подконтрольно, пятки не отрывай.']),
  row('leg-extension', 'Разгибание ног в тренажёре', 'Разгибание ног', 'legs', 2.5, '3x12-15',
    ['Наверху задержись на секунду, опускай медленно.']),
  row('leg-curl', 'Сгибание ног в тренажёре', 'Сгибание ног', 'legs', 2.5, '3x12-15',
    ['Таз прижат, не помогай себе поясницей.']),
  row('lunge', 'Выпады с гантелями', 'Выпады', 'legs', 1, '3x10-12',
    ['Корпус прямо, заднее колено почти касается пола.'], side),
  row('bulgarian-split-squat', 'Болгарские выпады', 'Болгарские выпады', 'legs', 1, '3x8-12',
    ['Передняя стопа далеко от скамьи, опускайся вниз, а не вперёд.'], side),
  row('standing-calf-raise', 'Подъём на носки стоя', 'Икры стоя', 'legs', 2.5, '3x12-20',
    ['Внизу полное растяжение, наверху пауза.']),
  row('seated-calf-raise', 'Подъём на носки сидя', 'Икры сидя', 'legs', 2.5, '3x15-20',
    ['Двигайся на полную амплитуду, без пружинящих рывков.']),
  row('leg-adduction', 'Сведение ног в тренажёре', 'Сведение ног', 'legs', 2.5, '3x12-15',
    ['Спина прижата к спинке, разводи ноги обратно плавно.']),

  // Ягодицы
  row('hip-thrust', 'Ягодичный мост со штангой', 'Ягодичный мост', 'glutes', 2.5, '3x10-12',
    ['Наверху рёбра вниз, без прогиба в пояснице; пауза секунду.'],
    { aliases: ['хип траст', 'hip thrust'] }),
  row('glute-bridge', 'Ягодичный мостик на полу', 'Мостик на полу', 'glutes', 0, '3x15-20',
    ['Толкайся пятками, наверху сожми ягодицы.']),
  row('romanian-deadlift', 'Румынская тяга', 'Румынская тяга', 'glutes', 2.5, '3x8-12',
    ['Таз уходит назад, колени чуть согнуты, гриф вдоль ног.']),
  row('hip-abduction', 'Разведение ног в тренажёре', 'Разведение ног', 'glutes', 2.5, '3x12-15',
    ['Слегка наклонись вперёд — так сильнее работают ягодицы.']),
  row('cable-kickback', 'Отведение ноги назад в кроссовере', 'Отведение ноги', 'glutes', 2.5, '3x12-15',
    ['Корпус неподвижен, отводи ногу без прогиба в пояснице.'], side),
  row('step-up', 'Зашагивания на платформу', 'Зашагивания', 'glutes', 1, '3x10-12',
    ['Толкайся ногой на платформе, а не задней.'], side),
  row('sumo-squat', 'Присед плие с гантелью', 'Плие', 'glutes', 1, '3x12-15',
    ['Стопы широко, носки врозь, колени по линии носков.']),

  // Кор
  row('plank', 'Планка', 'Планка', 'core', 0, '3x30-60s',
    ['Тело прямой линией, ягодицы и пресс напряжены.']),
  row('side-plank', 'Боковая планка', 'Боковая планка', 'core', 0, '3x20-40s',
    ['Таз не провисает, локоть под плечом.'], side),
  row('crunch', 'Скручивания', 'Скручивания', 'core', 0, '3x15-20',
    ['Отрывай лопатки, поясница остаётся на полу.']),
  row('hanging-leg-raise', 'Подъём ног в висе', 'Подъём ног в висе', 'core', 0, '3x8-12',
    ['Без раскачки, поднимай таз, а не только ноги.']),
  row('cable-crunch', 'Скручивания на блоке', 'Скручивания на блоке', 'core', 2.5, '3x12-15',
    ['Скручивайся корпусом, бёдра неподвижны.']),
  row('dead-bug', 'Мёртвый жук', 'Мёртвый жук', 'core', 0, '3x8-12',
    ['Поясница прижата к полу всё время.'], side),

  // Осанка
  row('face-pull', 'Тяга каната к лицу', 'Фейс-пул', 'posture', 2.5, '3x12-15',
    ['Тяни к лицу, разводя концы каната, локти выше кистей.'],
    { aliases: ['face pull', 'фейспул'] }),
  row('bird-dog', 'Птица-собака', 'Птица-собака', 'posture', 0, '3x8-10',
    ['Вытягивай противоположные руку и ногу, таз не заваливай.'], side),
  row('band-pull-apart', 'Разведение резинки перед собой', 'Разведение резинки', 'posture', 0, '3x15-20',
    ['Руки прямые, своди лопатки в конце движения.']),
  row('wall-angel', 'Ангел у стены', 'Ангел у стены', 'posture', 0, '2x10-12',
    ['Затылок, лопатки и таз касаются стены всё движение.']),
  row('y-raise', 'Подъём рук буквой Y лёжа на наклонной скамье', 'Y-подъём', 'posture', 1, '3x12-15',
    ['Большие пальцы вверх, поднимай руки без рывка.']),

  // Растяжка и мобильность
  row('cat-cow', 'Кошка-корова', 'Кошка-корова', 'mobility', 0, '2x8-10',
    ['Двигайся медленно, вдох — прогиб, выдох — округление.']),
  row('childs-pose', 'Поза ребёнка', 'Поза ребёнка', 'mobility', 0, '2x30-60s',
    ['Таз к пяткам, руки тянутся вперёд, дыши спокойно.']),
  row('hamstring-stretch', 'Растяжка задней поверхности бедра', 'Задняя поверхность бедра', 'mobility', 0, '2x30-45s',
    ['Спина прямая, наклоняйся от таза, без боли.'], side),
  row('quad-stretch', 'Растяжка квадрицепса стоя', 'Квадрицепс', 'mobility', 0, '2x30-45s',
    ['Колени рядом, таз чуть подкручен вперёд.'], side),
  row('hip-flexor-stretch', 'Растяжка сгибателей бедра в выпаде', 'Сгибатели бедра', 'mobility', 0, '2x30-45s',
    ['Сожми ягодицу задней ноги и подай таз вперёд.'], side),
  row('pigeon-stretch', 'Поза голубя', 'Голубь', 'mobility', 0, '2x30-45s',
    ['Таз ровно, опускайся корпусом вперёд постепенно.'], side),
  row('figure-four-stretch', 'Растяжка ягодиц лёжа (четвёрка)', 'Ягодицы лёжа', 'mobility', 0, '2x30-45s',
    ['Лодыжка на колене, подтягивай ногу к груди.'], side),
  row('butterfly-stretch', 'Бабочка сидя', 'Бабочка сидя', 'mobility', 0, '2x30-45s',
    ['Стопы вместе, спина прямая, колени опускаются сами.']),
  row('calf-stretch', 'Растяжка икр у стены', 'Икры у стены', 'mobility', 0, '2x30-45s',
    ['Пятка задней ноги прижата к полу.'], side),
  row('doorway-chest-stretch', 'Растяжка груди в дверном проёме', 'Грудь в проёме', 'mobility', 0, '2x30-45s',
    ['Предплечья на косяках, шагни вперёд до лёгкого натяжения.']),
  row('lat-stretch', 'Растяжка широчайших у опоры', 'Широчайшие', 'mobility', 0, '2x30-45s',
    ['Держись за опору и уводи таз назад и в сторону.'], side),
  row('cross-body-shoulder-stretch', 'Растяжка плеча поперёк груди', 'Плечо поперёк груди', 'mobility', 0, '2x30-45s',
    ['Плечо опущено, тяни руку за локоть.'], side),
  row('triceps-stretch', 'Растяжка трицепса из-за головы', 'Трицепс из-за головы', 'mobility', 0, '2x30-45s',
    ['Голова прямо, мягко тяни локоть другой рукой.'], side),
  row('thoracic-rotation', 'Повороты грудного отдела лёжа на боку', 'Повороты грудного', 'mobility', 0, '2x8-10',
    ['Колени вместе и на полу, поворачивай только грудной отдел.'], side),
  row('cobra', 'Кобра', 'Кобра', 'mobility', 0, '2x20-30s',
    ['Таз на полу, плечи опущены, поднимайся без боли в пояснице.']),
  row('foam-roll-thoracic', 'Раскатка грудного отдела на ролле', 'Ролл грудной', 'mobility', 0, '1x60-90s',
    ['Ролл под лопатками, поясницу не раскатывай.']),
  row('neck-stretch', 'Растяжка шеи наклоном в сторону', 'Шея', 'mobility', 0, '2x20-30s',
    ['Плечо опущено, наклоняй голову мягко, без рывков.'], side),

  // Кардио
  row('incline-walk', 'Ходьба на дорожке в горку', 'Дорожка', 'cardio', 0, '1x15-30m',
    ['Не держись за поручни — так работают ноги и ягодицы.']),
  row('elliptical', 'Эллипс', 'Эллипс', 'cardio', 0, '1x15-30m',
    ['Темп, при котором можно говорить фразами.']),
  row('stationary-bike', 'Велотренажёр', 'Велотренажёр', 'cardio', 0, '1x15-30m',
    ['Седло на высоте, при которой колено внизу чуть согнуто.']),
  row('rowing-machine', 'Гребной тренажёр', 'Гребля', 'cardio', 0, '1x10-20m',
    ['Толчок ногами, потом корпус, потом руки.']),
  row('stair-climber', 'Степпер', 'Степпер', 'cardio', 0, '1x10-20m',
    ['Ставь всю стопу, не повисай на поручнях.']),
];
```

- [ ] **Step 2: Проверить, что данные валидны**

Run: `cd apps/backend && npx ts-node -T -e "const {CATALOG_SEED:s}=require('./src/program/catalog-seed'); const slugs=new Set(s.map(e=>e.slug)); console.log(s.length, slugs.size, s.filter(e=>e.repsMax<e.repsMin||e.name.length>120||e.short.length>60).length)"`
Expected: `89 89 0` (число записей, уникальные slug, ошибок 0).

- [ ] **Step 3: Commit**

```bash
git add apps/backend/src/program/catalog-seed.ts
git commit -m "Catalog: starting list of gym exercises and stretches"
```

---

### Task 2: Сущность, контракт, `normalizeCatalog` и unit-тесты

**Files:**
- Create: `apps/backend/src/program/entities/catalog-exercise.entity.ts`
- Create: `apps/backend/src/shared/contracts/catalog.contract.ts`
- Modify: `apps/backend/src/shared/contracts/index.ts`
- Create: `apps/backend/src/program/services/catalog.service.ts`
- Test: `apps/backend/src/program/tests/catalog.spec.ts`

- [ ] **Step 1: Сущность**

`apps/backend/src/program/entities/catalog-exercise.entity.ts`:

```ts
import { Column, Entity, Index } from 'typeorm';
import { BaseEntity, numeric } from '../../shared';
import type { Muscle, Unit } from '../program.types';

/**
 * Упражнение общего каталога. Не принадлежит аккаунту: при выборе копируется
 * в программу пользователя и дальше с каталогом не связано.
 */
@Entity('exercise_catalog')
export class CatalogExercise extends BaseEntity {
  /** Ключ стартовой записи из `catalog-seed.ts`; у добавленных в админке — null. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 60, nullable: true })
  slug: string | null;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 60 })
  short: string;

  /** Другие названия для поиска: «жим лежа», «bench press». */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  aliases: string[];

  @Column({ type: 'varchar', length: 20 })
  muscle: Muscle;

  @Column({ type: 'varchar', length: 5 })
  unit: Unit;

  @Column({ type: 'boolean', default: false })
  perSide: boolean;

  /** С внешним весом: в программе — рабочий вес и двойная прогрессия. */
  @Column({ type: 'boolean', default: false })
  weighted: boolean;

  @Column({ type: 'numeric', precision: 5, scale: 2, default: 0, transformer: numeric })
  step: number;

  @Column({ type: 'smallint', default: 3 })
  targetSets: number;

  @Column({ type: 'smallint', default: 12 })
  repsMin: number;

  @Column({ type: 'smallint', default: 15 })
  repsMax: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  tips: string[];

  /** Скрыто из каталога; у тех, кто уже добавил, ничего не меняется. */
  @Column({ type: 'boolean', default: false })
  hidden: boolean;

  @Column({ type: 'int', default: 0 })
  position: number;
}
```

- [ ] **Step 1b: Контракт**

`apps/backend/src/shared/contracts/catalog.contract.ts`:

```ts
/**
 * Каталог упражнений для админки. Типы продублированы (muscle и unit — строки),
 * потому что shared не зависит от модуля `program`; значения проверяет сервис.
 */
export interface CatalogFields {
  name: string;
  short: string;
  aliases: string[];
  muscle: string;
  unit: string;
  perSide: boolean;
  weighted: boolean;
  step: number;
  targetSets: number;
  repsMin: number;
  repsMax: number;
  tips: string[];
  hidden: boolean;
  position: number;
}

export interface CatalogItem extends CatalogFields {
  id: string;
  slug: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const EXERCISE_CATALOG = Symbol('EXERCISE_CATALOG');

export interface ExerciseCatalog {
  /** Все записи, со скрытыми: для админки. */
  listAll(): Promise<CatalogItem[]>;
  create(fields: Partial<CatalogFields> & Pick<CatalogFields, 'name' | 'muscle' | 'unit'>): Promise<CatalogItem>;
  update(id: string, patch: Partial<CatalogFields>): Promise<CatalogItem>;
}
```

В `apps/backend/src/shared/contracts/index.ts` добавить строку:

```ts
export * from './catalog.contract';
```

- [ ] **Step 2: Написать падающий тест**

`apps/backend/src/program/tests/catalog.spec.ts`:

```ts
import { BadRequestException } from '@nestjs/common';
import { normalizeCatalog } from '../services/catalog.service';

const base = {
  name: 'Жим лёжа',
  short: '',
  aliases: [],
  muscle: 'chest',
  unit: 'reps',
  perSide: false,
  weighted: true,
  step: 2.5,
  targetSets: 3,
  repsMin: 8,
  repsMax: 12,
  tips: [],
  hidden: false,
  position: 0,
};

describe('normalizeCatalog', () => {
  it('trims text, fills short from name, drops empty tips and aliases', () => {
    expect(
      normalizeCatalog({
        ...base,
        name: '  Жим лёжа ',
        tips: [' Лопатки сведены ', ' '],
        aliases: ['bench', ''],
      }),
    ).toMatchObject({
      name: 'Жим лёжа',
      short: 'Жим лёжа',
      tips: ['Лопатки сведены'],
      aliases: ['bench'],
    });
  });

  it('exercise without weight has step 0', () => {
    expect(normalizeCatalog({ ...base, weighted: false, step: 2.5 }).step).toBe(0);
  });

  it('weighted exercise needs a step', () => {
    expect(normalizeCatalog({ ...base, step: 0 }).step).toBe(2.5);
  });

  it('rejects unknown muscle and unit, and an inverted range', () => {
    expect(() => normalizeCatalog({ ...base, muscle: 'neck' })).toThrow(BadRequestException);
    expect(() => normalizeCatalog({ ...base, unit: 'km' })).toThrow(BadRequestException);
    expect(() => normalizeCatalog({ ...base, repsMin: 12, repsMax: 8 })).toThrow(BadRequestException);
  });
});
```

- [ ] **Step 3: Запустить — падает**

Run: `cd apps/backend && npx jest src/program/tests/catalog.spec.ts`
Expected: FAIL — `Cannot find module '../services/catalog.service'`.

- [ ] **Step 4: Сервис с `normalizeCatalog`**

`apps/backend/src/program/services/catalog.service.ts`:

```ts
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  CatalogFields,
  CatalogItem,
  ExerciseCatalog,
} from '../../shared';
import { CatalogExercise } from '../entities/catalog-exercise.entity';
import { MUSCLES, UNITS, type Muscle, type Unit } from '../program.types';

/** Проверка и уборка полей записи каталога: из админки приходят строки. */
export function normalizeCatalog(f: CatalogFields): CatalogFields {
  if (!(MUSCLES as readonly string[]).includes(f.muscle))
    throw new BadRequestException(`Неизвестная мышца: ${f.muscle}`);
  if (!(UNITS as readonly string[]).includes(f.unit))
    throw new BadRequestException(`Неизвестная единица: ${f.unit}`);
  if (f.repsMax < f.repsMin)
    throw new BadRequestException('Верх диапазона меньше низа');
  const clean = (list: string[]) => list.map((t) => t.trim()).filter(Boolean);
  const name = f.name.trim();
  return {
    ...f,
    name,
    short: f.short.trim() || name,
    aliases: clean(f.aliases),
    tips: clean(f.tips),
    step: f.weighted ? f.step || 2.5 : 0,
  };
}

const DEFAULTS: Omit<CatalogFields, 'name' | 'muscle' | 'unit'> = {
  short: '',
  aliases: [],
  perSide: false,
  weighted: false,
  step: 0,
  targetSets: 3,
  repsMin: 12,
  repsMax: 15,
  tips: [],
  hidden: false,
  position: 0,
};

const fieldsOf = (e: CatalogExercise): CatalogFields => ({
  name: e.name,
  short: e.short,
  aliases: e.aliases,
  muscle: e.muscle,
  unit: e.unit,
  perSide: e.perSide,
  weighted: e.weighted,
  step: e.step,
  targetSets: e.targetSets,
  repsMin: e.repsMin,
  repsMax: e.repsMax,
  tips: e.tips,
  hidden: e.hidden,
  position: e.position,
});

/** Каталог упражнений: видимое — пользователям, всё и правка — админке. */
@Injectable()
export class CatalogService implements ExerciseCatalog {
  constructor(
    @InjectRepository(CatalogExercise)
    private repo: Repository<CatalogExercise>,
  ) {}

  /** Видимые записи по мышцам и порядку. */
  listVisible(): Promise<CatalogExercise[]> {
    return this.repo.find({
      where: { hidden: false },
      order: { muscle: 'ASC', position: 'ASC', name: 'ASC' },
    });
  }

  listAll(): Promise<CatalogItem[]> {
    return this.repo.find({
      order: { muscle: 'ASC', position: 'ASC', name: 'ASC' },
    });
  }

  async create(
    fields: Partial<CatalogFields> &
      Pick<CatalogFields, 'name' | 'muscle' | 'unit'>,
  ): Promise<CatalogItem> {
    const clean = normalizeCatalog({ ...DEFAULTS, ...fields });
    return this.repo.save(
      this.repo.create({
        ...clean,
        muscle: clean.muscle as Muscle,
        unit: clean.unit as Unit,
        slug: null,
      }),
    );
  }

  async update(id: string, patch: Partial<CatalogFields>): Promise<CatalogItem> {
    const row = await this.repo.findOneBy({ id });
    if (!row) throw new NotFoundException('Упражнение каталога не найдено');
    const clean = normalizeCatalog({ ...fieldsOf(row), ...patch });
    Object.assign(row, clean, {
      muscle: clean.muscle as Muscle,
      unit: clean.unit as Unit,
    });
    return this.repo.save(row);
  }
}
```

- [ ] **Step 5: Запустить — проходит**

Run: `cd apps/backend && npx jest src/program/tests/catalog.spec.ts`
Expected: PASS, 4 tests.

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/shared/contracts apps/backend/src/program/services/catalog.service.ts apps/backend/src/program/tests/catalog.spec.ts apps/backend/src/program/entities/catalog-exercise.entity.ts
git commit -m "Catalog: contract, service and field normalization"
```

---

### Task 3: Миграция и маршрут для пользователя

**Files:**
- Create: `apps/backend/src/migrations/<timestamp>-ExerciseCatalog.ts`
- Create: `apps/backend/src/program/controllers/catalog.controller.ts`
- Modify: `apps/backend/src/program/program.module.ts`

- [ ] **Step 1: Контроллер для пользователя**

`apps/backend/src/program/controllers/catalog.controller.ts`:

```ts
import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../shared';
import { CatalogService } from '../services/catalog.service';

/**
 * Каталог упражнений: выбрать и скопировать в программу. Данные общие, поэтому
 * путь вне `/program` — web не шлёт сюда `X-Client-Id` в кабинете тренера.
 */
@ApiTags('program')
@ApiBearerAuth()
@Roles('client', 'coach')
@Controller('exercise-catalog')
export class CatalogController {
  constructor(private catalog: CatalogService) {}

  /** Видимые упражнения, по мышцам и порядку. */
  @Get()
  list() {
    return this.catalog.listVisible();
  }
}
```

- [ ] **Step 2: Подключить в модуле**

`apps/backend/src/program/program.module.ts` — итоговый вид:

```ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai';
import { EXERCISE_CATALOG, PROGRAM, PROGRAM_SEEDER } from '../shared';
import { CatalogController } from './controllers/catalog.controller';
import {
  ProgramChangesController,
  ProgramController,
} from './controllers/program.controller';
import { CatalogExercise } from './entities/catalog-exercise.entity';
import { Exercise } from './entities/exercise.entity';
import { ProgramChange } from './entities/program-change.entity';
import { ProgramSettings } from './entities/program-settings.entity';
import { CatalogService } from './services/catalog.service';
import { ProgramImportService } from './services/program-import.service';
import { ProgramService } from './services/program.service';

/** Программа тренировок пользователя: свои упражнения, веса, расписание, журнал правок тренера, каталог. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Exercise,
      ProgramSettings,
      ProgramChange,
      CatalogExercise,
    ]),
    AiModule,
  ],
  controllers: [ProgramChangesController, ProgramController, CatalogController],
  providers: [
    ProgramService,
    ProgramImportService,
    CatalogService,
    { provide: PROGRAM_SEEDER, useExisting: ProgramService },
    { provide: PROGRAM, useExisting: ProgramService },
    { provide: EXERCISE_CATALOG, useExisting: CatalogService },
  ],
  exports: [PROGRAM_SEEDER, PROGRAM, EXERCISE_CATALOG],
})
export class ProgramModule {}
```

- [ ] **Step 3: Сгенерировать миграцию**

Run: `cd apps/backend && npm run migration:generate -- src/migrations/ExerciseCatalog`
Expected: создан `src/migrations/<timestamp>-ExerciseCatalog.ts` с `CREATE TABLE "exercise_catalog"` и уникальным индексом по `slug`. Других таблиц в нём быть не должно — если есть, база отстаёт от миграций: `npm run migration:run` и сгенерировать заново.

- [ ] **Step 4: Дописать вставку стартовых записей**

В сгенерированный файл добавить импорт и конец `up()` (класс и `down()` не трогать):

```ts
import { CATALOG_SEED } from '../program/catalog-seed';
```

```ts
    // Стартовый каталог. Повторный запуск ничего не задваивает.
    for (const [i, e] of CATALOG_SEED.entries()) {
      await queryRunner.query(
        `INSERT INTO "exercise_catalog" ("slug", "name", "short", "aliases", "muscle", "unit", "perSide", "weighted", "step", "targetSets", "repsMin", "repsMax", "tips", "position")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT ("slug") DO NOTHING`,
        [
          e.slug,
          e.name,
          e.short,
          JSON.stringify(e.aliases),
          e.muscle,
          e.unit,
          e.perSide,
          e.weighted,
          e.step,
          e.targetSets,
          e.repsMin,
          e.repsMax,
          JSON.stringify(e.tips),
          i,
        ],
      );
    }
```

Над классом комментарий: `/** Общий каталог упражнений и стартовые ~90 записей из program/catalog-seed.ts. */`

- [ ] **Step 5: Прогнать миграцию**

Run: `cd apps/backend && npm run migration:run && npm run migration:revert && npm run migration:run`
Expected: все три без ошибок (down удаляет таблицу, up создаёт заново).

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/program apps/backend/src/migrations
git commit -m "Catalog: table, seed migration and GET /api/exercise-catalog"
```

---

### Task 4: Маршруты админки

**Files:**
- Modify: `apps/backend/src/admin/dto/admin.dto.ts`
- Modify: `apps/backend/src/admin/controllers/admin.controller.ts`
- Modify: `apps/backend/src/admin/admin.module.ts`

- [ ] **Step 1: DTO**

В конец `apps/backend/src/admin/dto/admin.dto.ts` (в импорт `class-validator` добавить `IsArray`, `IsNumber`, `ArrayMaxSize`; импорт `PartialType` из `@nestjs/swagger`):

```ts
/** Упражнение каталога. Мышцу и единицу проверяет сервис каталога. */
export class CreateCatalogDto {
  @ApiProperty() @IsString() @Length(1, 120) name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) short?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  aliases?: string[];

  @ApiProperty({ example: 'chest' }) @IsString() muscle: string;
  @ApiProperty({ example: 'reps' }) @IsString() unit: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() perSide?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() weighted?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) @Max(50) step?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(10) targetSets?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(1000) repsMin?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(1000) repsMax?: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  tips?: string[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean() hidden?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) position?: number;
}

export class UpdateCatalogDto extends PartialType(CreateCatalogDto) {}
```

- [ ] **Step 2: Маршруты**

В `apps/backend/src/admin/controllers/admin.controller.ts`:
- импорт из `'../../shared'`: добавить `EXERCISE_CATALOG, type ExerciseCatalog`;
- импорт DTO: добавить `CreateCatalogDto, UpdateCatalogDto`;
- в конструктор `AdminController`: `@Inject(EXERCISE_CATALOG) private catalog: ExerciseCatalog,`;
- методы после блока промптов:

```ts
  /** Каталог упражнений целиком, со скрытыми. */
  @Get('catalog')
  catalogList() {
    return this.catalog.listAll();
  }

  @Post('catalog')
  createCatalog(@Body() dto: CreateCatalogDto) {
    return this.catalog.create(dto);
  }

  /** Правка и «скрыть» (`hidden: true`); удаления нет. */
  @Patch('catalog/:id')
  updateCatalog(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCatalogDto,
  ) {
    return this.catalog.update(id, dto);
  }
```

- [ ] **Step 3: Модуль**

В `apps/backend/src/admin/admin.module.ts` добавить `import { ProgramModule } from '../program';` и `ProgramModule` в `imports`.

- [ ] **Step 4: Проверки**

Run: `cd apps/backend && npx tsc --noEmit -p tsconfig.json && npm run lint && npm run lint:deps`
Expected: без ошибок.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/admin
git commit -m "Catalog: admin routes to list, add, edit and hide"
```

---

### Task 5: e2e каталога

**Files:**
- Create: `apps/backend/test/exercise-catalog.e2e-spec.ts`

- [ ] **Step 1: Тест**

```ts
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

describe('exercise catalog (e2e)', () => {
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

  async function adminToken() {
    const res = await http()
      .post('/api/admin/auth/login')
      .send({
        login: process.env.ADMIN_LOGIN ?? 'admin',
        password: process.env.ADMIN_PASSWORD ?? 'dev-admin-password',
      })
      .expect(200);
    return res.body.accessToken as string;
  }

  async function clientToken() {
    const res = await http()
      .post('/api/auth/register')
      .send({ template: 'empty', acceptPrivacy: true })
      .expect(201);
    return res.body.accessToken as string;
  }

  async function coachToken(admin: string) {
    const created = await http()
      .post('/api/admin/coaches')
      .set(bearer(admin))
      .send({ name: 'Тренер каталога' })
      .expect(201);
    const login = await http()
      .post('/api/auth/login/code')
      .send({ code: created.body.code })
      .expect(200);
    return login.body.accessToken as string;
  }

  type Item = { id: string; slug: string | null; name: string; hidden: boolean };

  it('client and coach get the seeded catalog', async () => {
    const admin = await adminToken();
    for (const token of [await clientToken(), await coachToken(admin)]) {
      const res = await http().get('/api/exercise-catalog').set(bearer(token)).expect(200);
      const list = res.body as Item[];
      expect(list.length).toBeGreaterThanOrEqual(80);
      expect(list.find((e) => e.slug === 'barbell-bench-press')).toMatchObject({
        name: 'Жим штанги лёжа',
        muscle: 'chest',
        weighted: true,
        step: 2.5,
      });
    }
  });

  it('admin adds, edits and hides; hidden is gone for users', async () => {
    const admin = await adminToken();
    const client = await clientToken();
    const name = `Тест каталога ${Date.now()}`;

    const created = await http()
      .post('/api/admin/catalog')
      .set(bearer(admin))
      .send({ name, muscle: 'core', unit: 'sec', repsMin: 20, repsMax: 40 })
      .expect(201);
    expect(created.body).toMatchObject({ name, short: name, weighted: false, step: 0, slug: null });
    const id = created.body.id as string;

    const seen = async () =>
      ((await http().get('/api/exercise-catalog').set(bearer(client)).expect(200)).body as Item[])
        .some((e) => e.id === id);
    expect(await seen()).toBe(true);

    await http()
      .patch(`/api/admin/catalog/${id}`)
      .set(bearer(admin))
      .send({ hidden: true })
      .expect(200);
    expect(await seen()).toBe(false);

    const all = await http().get('/api/admin/catalog').set(bearer(admin)).expect(200);
    expect((all.body as Item[]).find((e) => e.id === id)?.hidden).toBe(true);
  });

  it('rejects bad fields and user tokens on admin routes', async () => {
    const admin = await adminToken();
    const client = await clientToken();
    await http()
      .post('/api/admin/catalog')
      .set(bearer(admin))
      .send({ name: 'Плохая мышца', muscle: 'neck', unit: 'reps' })
      .expect(400);
    await http()
      .post('/api/admin/catalog')
      .set(bearer(admin))
      .send({ name: 'Наоборот', muscle: 'legs', unit: 'reps', repsMin: 15, repsMax: 8 })
      .expect(400);
    await http().get('/api/admin/catalog').set(bearer(client)).expect(401);
    await http().get('/api/exercise-catalog').set(bearer(admin)).expect(401);
  });
});
```

- [ ] **Step 2: Запустить**

Run: `cd apps/backend && npm run test:e2e -- exercise-catalog`
Expected: PASS, 3 tests. Если пользовательский токен на админском маршруте даёт 403, а не 401 (или наоборот для админского токена на пользовательском), — поправить ожидание под фактический код из `AdminGuard`/`JwtAuthGuard`: важно, что доступ закрыт.

- [ ] **Step 3: Весь набор**

Run: `cd apps/backend && npm test && npm run test:e2e`
Expected: всё зелёное.

- [ ] **Step 4: Commit**

```bash
git add apps/backend/test/exercise-catalog.e2e-spec.ts
git commit -m "Catalog: e2e for users, admin and access"
```

---

### Task 6: Web — цвета по группам и иконки

**Files:**
- Modify: `apps/web/src/entities/program/model/muscles.ts`
- Modify: `apps/web/src/entities/program/ui/exercise-icon.tsx`
- Modify: `apps/web/src/entities/program/index.ts`

- [ ] **Step 1: `muscles.ts`** — заменить файл целиком:

```ts
import type { Muscle } from './types'

export type MuscleGroup = 'upper' | 'lower' | 'core' | 'stretch' | 'cardio'

/**
 * Цвет — по группе мышц: одна группа, один цвет. Ярко-жёлтый — акцент
 * интерфейса, фиолетовый — сцена; для мышц их не берём.
 */
export const muscleGroups: Record<MuscleGroup, { label: string; color: string }> = {
  upper: { label: 'Верх тела', color: 'var(--bubblegum-pink)' },
  lower: { label: 'Низ тела', color: 'var(--matcha-cream)' },
  core: { label: 'Кор и осанка', color: 'var(--buttery-yellow)' },
  stretch: { label: 'Растяжка', color: 'var(--sky)' },
  cardio: { label: 'Кардио', color: 'var(--lilac)' },
}

const m = (label: string, group: MuscleGroup) => ({
  label,
  group,
  color: muscleGroups[group].color,
})

/** Порядок ключей — порядок чипов в формах и каталоге. Ключи не переименовывать. */
export const muscles: Record<
  Muscle,
  { label: string; group: MuscleGroup; color: string }
> = {
  chest: m('Грудь', 'upper'),
  back: m('Спина', 'upper'),
  shoulders: m('Плечи', 'upper'),
  arms: m('Руки', 'upper'),
  legs: m('Ноги', 'lower'),
  glutes: m('Ягодицы', 'lower'),
  core: m('Кор', 'core'),
  posture: m('Осанка', 'core'),
  mobility: m('Растяжка', 'stretch'),
  cardio: m('Кардио', 'cardio'),
}
```

- [ ] **Step 2: `exercise-icon.tsx`** — заменить файл целиком:

```tsx
import { Dumbbell, Flower2, HeartPulse, PersonStanding, Timer } from 'lucide-react'
import type { Exercise } from '../model/types'

/** Иконка по типу упражнения: растяжка, кардио, на время, с весом, со своим весом. */
export function ExerciseIcon({
  ex,
  className,
}: {
  ex: Pick<Exercise, 'unit' | 'step' | 'muscle'>
  className?: string
}) {
  if (ex.muscle === 'mobility') return <Flower2 className={className} />
  if (ex.muscle === 'cardio') return <HeartPulse className={className} />
  if (ex.unit !== 'reps') return <Timer className={className} />
  if (ex.step > 0) return <Dumbbell className={className} />
  return <PersonStanding className={className} />
}
```

Единственный вызов — `widgets/workout/ui/exercise-card.tsx:167` передаёт `ex` целиком, правка не нужна.

- [ ] **Step 3: Экспорт** — в `apps/web/src/entities/program/index.ts` заменить строку `export { muscles } from './model/muscles'` на:

```ts
export { muscleGroups, muscles, type MuscleGroup } from './model/muscles'
```

- [ ] **Step 4: Проверки**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/entities/program
git commit -m "Web: muscle colors by group, icon by exercise type"
```

---

### Task 7: Web — каталог в `entities/program`

**Files:**
- Create: `apps/web/src/entities/program/model/catalog.ts`
- Create: `apps/web/src/entities/program/api/catalog-query.ts`
- Modify: `apps/web/src/entities/program/index.ts`

- [ ] **Step 1: `model/catalog.ts`**

```ts
import type { ExerciseInput, Muscle, Unit } from './types'

/** Упражнение каталога (`GET /exercise-catalog`), копия ответа бэкенда. */
export interface CatalogExercise {
  id: string
  slug: string | null
  name: string
  short: string
  aliases: string[]
  muscle: Muscle
  unit: Unit
  perSide: boolean
  weighted: boolean
  step: number
  targetSets: number
  repsMin: number
  repsMax: number
  tips: string[]
}

/**
 * Заготовка для формы упражнения. С весом — режим рабочего веса с base 0:
 * в форме base === null значит «план по неделям», а вес впишет пользователь.
 * Без веса — 4 одинаковые недели.
 */
export function catalogToInput(c: CatalogExercise): ExerciseInput {
  const common = {
    name: c.name,
    short: c.short,
    muscle: c.muscle,
    group: 'main' as const,
    unit: c.unit,
    perSide: c.perSide,
    targetSets: c.targetSets,
    repsMin: c.repsMin,
    repsMax: c.repsMax,
    alternativeOf: null,
    tips: [...c.tips],
    workouts: [],
    days: [],
  }
  if (c.weighted) return { ...common, base: 0, step: c.step, weeks: null }
  return {
    ...common,
    base: null,
    step: 0,
    weeks: Array.from({ length: 4 }, () => ({
      sets: c.targetSets,
      reps: c.repsMin,
      ...(c.repsMax > c.repsMin ? { repsMax: c.repsMax } : {}),
    })),
  }
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')

/** Поиск по названию, короткому названию и синонимам; все слова запроса должны найтись. */
export function searchCatalog(
  list: CatalogExercise[],
  query: string,
  muscle: Muscle | null,
): CatalogExercise[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  return list.filter((c) => {
    if (muscle && c.muscle !== muscle) return false
    const hay = norm([c.name, c.short, ...c.aliases].join(' '))
    return words.every((w) => hay.includes(w))
  })
}
```

- [ ] **Step 2: `api/catalog-query.ts`**

```ts
import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { CatalogExercise } from '../model/catalog'

/** Каталог общий и меняется редко: держим час. */
export const catalogQuery = () =>
  queryOptions({
    queryKey: ['exercise-catalog'],
    queryFn: () => api.get<CatalogExercise[]>('/exercise-catalog'),
    staleTime: 60 * 60 * 1000,
  })
```

- [ ] **Step 3: Экспорт** — в `apps/web/src/entities/program/index.ts` добавить:

```ts
export { catalogQuery } from './api/catalog-query'
export {
  catalogToInput,
  searchCatalog,
  type CatalogExercise,
} from './model/catalog'
```

- [ ] **Step 4: Проверки**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/entities/program
git commit -m "Web: exercise catalog query, search and form draft"
```

---

### Task 8: Web — `ExerciseForm` принимает заготовку

**Files:**
- Modify: `apps/web/src/features/edit-exercise/ui/exercise-form.tsx`

- [ ] **Step 1: Проп `draft`**

В деструктуризации и типе пропсов `ExerciseForm` после `initial` добавить:

```tsx
  draft,
```

```tsx
  /** Заготовка из каталога для нового упражнения. */
  draft?: ExerciseInput
```

Инициализацию состояния заменить на:

```tsx
  const [v, setV] = useState<ExerciseInput>(() =>
    initial ? toInput(initial) : (draft ?? blankExercise()),
  )
```

- [ ] **Step 2: Вес обязателен в режиме рабочего веса**

`valid` заменить на:

```tsx
  const valid =
    v.name.trim().length > 0 &&
    (byBase
      ? (v.base ?? 0) > 0 &&
        v.targetSets > 0 &&
        v.repsMin > 0 &&
        v.repsMax >= v.repsMin
      : weeks.every((w) => w.sets > 0 && w.reps > 0))
```

Сразу после блока `<div className="grid gap-3 sm:grid-cols-2">` со `Stepper label="Рабочий вес"` и `StepPicker` (внутри `byBase`-ветки) добавить:

```tsx
          {(v.base ?? 0) <= 0 && (
            <p className="text-sm text-destructive">
              Укажи свой рабочий вес.
            </p>
          )}
```

- [ ] **Step 3: Проверки**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/edit-exercise
git commit -m "Web: exercise form takes a catalog draft, weight required"
```

---

### Task 9: Web — экран выбора из каталога

**Files:**
- Create: `apps/web/src/features/pick-catalog-exercise/ui/catalog-picker.tsx`
- Create: `apps/web/src/features/pick-catalog-exercise/index.ts`

- [ ] **Step 1: Компонент**

`apps/web/src/features/pick-catalog-exercise/ui/catalog-picker.tsx`:

```tsx
import { useQuery } from '@tanstack/react-query'
import { Check, PenLine, Search } from 'lucide-react'
import { useState } from 'react'
import {
  ExerciseIcon,
  catalogQuery,
  catalogToInput,
  muscles,
  searchCatalog,
  type Exercise,
  type ExerciseInput,
  setsReps,
  type Muscle,
} from '@/entities/program'
import { cn } from '@/shared/lib'
import { Button, Chip, Input, Spinner } from '@/shared/ui'

/**
 * «Добавить упражнение»: выбрать из каталога — форма откроется заполненной,
 * останется вписать свой вес. Нет нужного — «Своё упражнение».
 */
export function CatalogPicker({
  existing,
  onPick,
  onCustom,
  onCancel,
}: {
  /** Упражнения программы: уже добавленные отмечены галочкой. */
  existing: Exercise[]
  onPick: (draft: ExerciseInput) => void
  onCustom: () => void
  onCancel: () => void
}) {
  const { data, isPending, isError, refetch } = useQuery(catalogQuery())
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const taken = new Set(existing.map((e) => e.name.trim().toLowerCase()))
  const found = searchCatalog(data ?? [], query, muscle)

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Жим, присед, растяжка…"
          className="pl-9"
          aria-label="Поиск упражнения"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip active={muscle === null} onClick={() => setMuscle(null)} className="h-9 px-3">
          Все
        </Chip>
        {(Object.keys(muscles) as Muscle[]).map((m) => (
          <Chip
            key={m}
            active={muscle === m}
            onClick={() => setMuscle(muscle === m ? null : m)}
            className="h-9 px-3"
          >
            <span
              className="mr-1.5 inline-block size-2.5 rounded-full"
              style={{ background: muscles[m].color }}
            />
            {muscles[m].label}
          </Chip>
        ))}
      </div>

      {isPending ? (
        <div className="grid place-items-center py-6">
          <Spinner className="size-6" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive">Не удалось загрузить каталог.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Повторить
          </Button>
        </div>
      ) : found.length === 0 ? (
        <p className="rounded-md bg-muted p-4 text-[15px]">
          Такого в каталоге нет — добавь как своё упражнение.
        </p>
      ) : (
        <ul className="flex max-h-[55dvh] flex-col overflow-y-auto">
          {found.map((c) => {
            const added = taken.has(c.name.trim().toLowerCase())
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onPick(catalogToInput(c))}
                  className="flex w-full cursor-pointer items-center gap-3 border-t border-border py-3 text-left first:border-t-0"
                >
                  <span
                    className="grid size-9 shrink-0 place-items-center rounded-full text-ink"
                    style={{ background: muscles[c.muscle].color }}
                  >
                    <ExerciseIcon ex={c} className="size-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{c.name}</span>
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      {muscles[c.muscle].label} ·{' '}
                      {setsReps(c, c.targetSets, c.repsMin, c.repsMax)}
                      {c.weighted ? ' · с весом' : ''}
                    </span>
                  </span>
                  {added && (
                    <Check
                      className={cn('size-5 shrink-0 text-muted-foreground')}
                      aria-label="Уже в программе"
                    />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onCustom}>
          <PenLine />
          Своё упражнение
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </div>
  )
}
```

`setsReps` принимает `Pick<Exercise, 'unit' | 'perSide'>`, поэтому `CatalogExercise` подходит без приведения.

- [ ] **Step 2: `index.ts`**

```ts
export { CatalogPicker } from './ui/catalog-picker'
```

- [ ] **Step 3: Проверки**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/pick-catalog-exercise apps/web/src/entities/program
git commit -m "Web: pick an exercise from the catalog"
```

---

### Task 10: Web — «Добавить упражнение» через каталог

**Files:**
- Modify: `apps/web/src/widgets/exercise-manager/ui/exercise-manager.tsx`

- [ ] **Step 1: Состояние и импорт**

Импорт:

```tsx
import { CatalogPicker } from '@/features/pick-catalog-exercise'
```

и `type ExerciseInput` в импорт из `@/entities/program`.

Состояние:

```tsx
  const [editing, setEditing] = useState<
    string | 'catalog' | 'new' | 'import' | null
  >(null)
  /** Заготовка из каталога; нет — пустая форма «Своё упражнение». */
  const [draft, setDraft] = useState<ExerciseInput | undefined>()
```

- [ ] **Step 2: Ветки рендера**

Условие пустого списка: `editing !== 'new'` заменить на `editing !== 'new' && editing !== 'catalog'`.

Цепочку `editing === 'import' ? … : editing === 'new' ? … : …` заменить на:

```tsx
      {editing === 'import' ? (
        <div className="rise rounded-md border-2 border-ink p-3">
          <ImportProgram
            onDone={() => setEditing(null)}
            onCancel={() => setEditing(null)}
          />
        </div>
      ) : editing === 'catalog' ? (
        <div className="rise flex flex-col gap-3 rounded-md border-2 border-ink p-3">
          <h3 className="display text-xl">Выбери упражнение</h3>
          <CatalogPicker
            existing={exercises}
            onPick={(d) => {
              setDraft(d)
              setEditing('new')
            }}
            onCustom={() => {
              setDraft(undefined)
              setEditing('new')
            }}
            onCancel={() => setEditing(null)}
          />
        </div>
      ) : editing === 'new' ? (
        <div className="rise flex flex-col gap-3 rounded-md border-2 border-ink p-3">
          <h3 className="display text-xl">
            {draft ? draft.name : 'Новое упражнение'}
          </h3>
          <ExerciseForm
            key={draft?.name ?? 'blank'}
            draft={draft}
            others={exercises}
            workouts={settings.workouts}
            saving={create.isPending}
            onCancel={() => setEditing('catalog')}
            onSave={(input) =>
              create.mutate(input, { onSuccess: () => setEditing(null) })
            }
          />
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditing('catalog')}>
            <Plus />
            Добавить упражнение
          </Button>
          <Button variant="outline" onClick={() => setEditing('import')}>
            <Sparkles />
            Из текста
          </Button>
        </div>
      )}
```

(«Отмена» в форме возвращает к каталогу: выбрал не то — выбираешь снова.)

- [ ] **Step 3: Проверки**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок.

- [ ] **Step 4: Проверка в браузере**

Поднять бэкенд и web (команды — `README.md`), открыть «План» → упражнения:
1. «Добавить упражнение» → каталог; поиск «жим» находит жимы, «ёлка»/«елка» ищется одинаково; чип «Растяжка» оставляет только растяжки голубого цвета.
2. Выбрать «Жим штанги лёжа» → форма с названием, мышцей, 3×8–12, советами; подсказка «Укажи свой рабочий вес», сохранить нельзя; вписать 40 → сохраняется, в списке со степпером 40 кг.
3. Выбрать «Планка» → форма «Свой план по неделям», 4 недели 3×30–60 сек, сохраняется без веса.
4. «Своё упражнение» → пустая форма, как раньше.
5. Кабинет тренера → клиент → «План»: каталог открывается (запрос `/exercise-catalog` без `X-Client-Id`), упражнение добавляется клиенту.
6. «Сегодня»: кружки упражнений по цветам групп, растяжка — иконка цветка, планка — таймер.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/widgets/exercise-manager
git commit -m "Web: add exercise starts from the catalog"
```

---

### Task 11: Admin — сущность и мутации каталога

**Files:**
- Create: `apps/admin/src/entities/catalog/model/types.ts`
- Create: `apps/admin/src/entities/catalog/api/catalog-query.ts`
- Create: `apps/admin/src/entities/catalog/index.ts`
- Create: `apps/admin/src/features/edit-catalog/model/use-catalog-mutations.ts`

- [ ] **Step 1: Типы**

`apps/admin/src/entities/catalog/model/types.ts`:

```ts
/** Копия ключей бэкенда (program/program.types.ts). Подписи — как в web. */
export const MUSCLES = [
  { id: 'chest', label: 'Грудь' },
  { id: 'back', label: 'Спина' },
  { id: 'shoulders', label: 'Плечи' },
  { id: 'arms', label: 'Руки' },
  { id: 'legs', label: 'Ноги' },
  { id: 'glutes', label: 'Ягодицы' },
  { id: 'core', label: 'Кор' },
  { id: 'posture', label: 'Осанка' },
  { id: 'mobility', label: 'Растяжка' },
  { id: 'cardio', label: 'Кардио' },
] as const
export type Muscle = (typeof MUSCLES)[number]['id']

export const UNITS = [
  { id: 'reps', label: 'Повторы' },
  { id: 'sec', label: 'Секунды' },
  { id: 'min', label: 'Минуты' },
] as const
export type Unit = (typeof UNITS)[number]['id']

export const muscleLabel = (m: string) =>
  MUSCLES.find((x) => x.id === m)?.label ?? m

export interface CatalogFields {
  name: string
  short: string
  aliases: string[]
  muscle: Muscle
  unit: Unit
  perSide: boolean
  weighted: boolean
  step: number
  targetSets: number
  repsMin: number
  repsMax: number
  tips: string[]
  hidden: boolean
  position: number
}

/** Ответ `GET /api/admin/catalog`. */
export interface CatalogItem extends CatalogFields {
  id: string
  slug: string | null
  createdAt: string
  updatedAt: string
}
```

- [ ] **Step 2: Запрос и экспорт**

`apps/admin/src/entities/catalog/api/catalog-query.ts`:

```ts
import { queryOptions } from '@tanstack/react-query'
import { api } from '@/shared/api'
import type { CatalogItem } from '../model/types'

export const catalogQuery = () =>
  queryOptions({
    queryKey: ['catalog'],
    queryFn: () => api.get<CatalogItem[]>('/catalog'),
  })
```

`apps/admin/src/entities/catalog/index.ts`:

```ts
export { catalogQuery } from './api/catalog-query'
export {
  MUSCLES,
  UNITS,
  muscleLabel,
  type CatalogFields,
  type CatalogItem,
  type Muscle,
  type Unit,
} from './model/types'
```

- [ ] **Step 3: Мутации**

`apps/admin/src/features/edit-catalog/model/use-catalog-mutations.ts`:

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  catalogQuery,
  type CatalogFields,
  type CatalogItem,
} from '@/entities/catalog'
import { api } from '@/shared/api'

function useRefresh() {
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({ queryKey: catalogQuery().queryKey })
}

export function useCreateCatalog() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (fields: CatalogFields) =>
      api.post<CatalogItem>('/catalog', fields),
    onSuccess: refresh,
  })
}

/** Правка и «скрыть/показать». */
export function useUpdateCatalog() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<CatalogFields> }) =>
      api.patch<CatalogItem>(`/catalog/${id}`, patch),
    onSuccess: refresh,
  })
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/admin/src/entities/catalog apps/admin/src/features/edit-catalog
git commit -m "Admin: catalog entity and mutations"
```

---

### Task 12: Admin — форма записи каталога

**Files:**
- Create: `apps/admin/src/features/edit-catalog/ui/catalog-form.tsx`
- Create: `apps/admin/src/features/edit-catalog/index.ts`

- [ ] **Step 1: Форма в `Dialog`**

`apps/admin/src/features/edit-catalog/ui/catalog-form.tsx`:

```tsx
import { useState } from 'react'
import {
  MUSCLES,
  UNITS,
  type CatalogFields,
  type CatalogItem,
  type Muscle,
  type Unit,
} from '@/entities/catalog'
import { errorText } from '@/shared/api'
import {
  Button,
  Dialog,
  ErrorText,
  Field,
  Input,
  Select,
  Textarea,
} from '@/shared/ui'
import { useCreateCatalog, useUpdateCatalog } from '../model/use-catalog-mutations'

const blank: CatalogFields = {
  name: '',
  short: '',
  aliases: [],
  muscle: 'chest',
  unit: 'reps',
  perSide: false,
  weighted: true,
  step: 2.5,
  targetSets: 3,
  repsMin: 8,
  repsMax: 12,
  tips: [],
  hidden: false,
  position: 0,
}

const toFields = ({ id: _i, slug: _s, createdAt: _c, updatedAt: _u, ...rest }: CatalogItem): CatalogFields => rest

const lines = (text: string) =>
  text.split('\n').map((t) => t.trim()).filter(Boolean)

/** Новое упражнение каталога или правка существующего. */
export function CatalogForm({
  item,
  onClose,
}: {
  item?: CatalogItem
  onClose: () => void
}) {
  const [v, setV] = useState<CatalogFields>(() => (item ? toFields(item) : blank))
  const [aliases, setAliases] = useState(v.aliases.join('\n'))
  const [tips, setTips] = useState(v.tips.join('\n'))
  const create = useCreateCatalog()
  const update = useUpdateCatalog()
  const saving = create.isPending || update.isPending
  const error = create.error ?? update.error
  const set = (patch: Partial<CatalogFields>) => setV((cur) => ({ ...cur, ...patch }))
  const num = (s: string) => Number(s.replace(',', '.')) || 0

  const valid = v.name.trim().length > 0 && v.repsMax >= v.repsMin && v.repsMin > 0

  const submit = () => {
    if (!valid) return
    const fields = { ...v, aliases: lines(aliases), tips: lines(tips) }
    if (item)
      update.mutate({ id: item.id, patch: fields }, { onSuccess: onClose })
    else create.mutate(fields, { onSuccess: onClose })
  }

  return (
    <Dialog title={item ? 'Упражнение каталога' : 'Новое упражнение'} onClose={onClose} closeOnBackdrop={false}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="Название">
          <Input value={v.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} required />
        </Field>
        <Field label="Коротко" hint="Пусто — как название">
          <Input value={v.short} onChange={(e) => set({ short: e.target.value })} maxLength={60} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Мышцы">
            <Select value={v.muscle} onChange={(e) => set({ muscle: e.target.value as Muscle })}>
              {MUSCLES.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Считаем">
            <Select value={v.unit} onChange={(e) => set({ unit: e.target.value as Unit })}>
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>{u.label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Подходы">
            <Input inputMode="numeric" value={v.targetSets} onChange={(e) => set({ targetSets: num(e.target.value) })} />
          </Field>
          <Field label="От">
            <Input inputMode="numeric" value={v.repsMin} onChange={(e) => set({ repsMin: num(e.target.value) })} />
          </Field>
          <Field label="До">
            <Input inputMode="numeric" value={v.repsMax} onChange={(e) => set({ repsMax: num(e.target.value) })} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.weighted} onChange={(e) => set({ weighted: e.target.checked })} />
          С весом
        </label>
        {v.weighted && (
          <Field label="Шаг веса, кг">
            <Input inputMode="decimal" value={v.step} onChange={(e) => set({ step: num(e.target.value) })} />
          </Field>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.perSide} onChange={(e) => set({ perSide: e.target.checked })} />
          На каждую сторону
        </label>
        <Field label="Другие названия" hint="По одному в строке — для поиска">
          <Textarea value={aliases} onChange={(e) => setAliases(e.target.value)} />
        </Field>
        <Field label="Советы по технике" hint="По одному в строке">
          <Textarea value={tips} onChange={(e) => setTips(e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.hidden} onChange={(e) => set({ hidden: e.target.checked })} />
          Скрыто из каталога
        </label>
        {v.repsMax < v.repsMin && <ErrorText>Верх диапазона меньше низа.</ErrorText>}
        {error && <ErrorText>{errorText(error)}</ErrorText>}
        <div className="flex gap-2">
          <Button type="submit" disabled={!valid || saving}>Сохранить</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Отмена</Button>
        </div>
      </form>
    </Dialog>
  )
}
```

`ErrorText` принимает текст как `children` (`string | false | null`), `errorText(error)` — из `@/shared/api`.

- [ ] **Step 2: `index.ts`**

```ts
export { useUpdateCatalog } from './model/use-catalog-mutations'
export { CatalogForm } from './ui/catalog-form'
```

- [ ] **Step 3: Проверки**

Run: `cd apps/admin && npm run typecheck && npm run lint`
Expected: без ошибок. Затем `npx prettier --write src/features/edit-catalog` (если prettier настроен в admin — иначе оставить как есть).

- [ ] **Step 4: Commit**

```bash
git add apps/admin/src/features/edit-catalog
git commit -m "Admin: catalog exercise form"
```

---

### Task 13: Admin — страница «Каталог»

**Files:**
- Create: `apps/admin/src/pages/catalog/ui/catalog-page.tsx`
- Create: `apps/admin/src/pages/catalog/index.ts`
- Modify: `apps/admin/src/shared/config/routes.ts`
- Modify: `apps/admin/src/app/router/router.tsx`
- Modify: `apps/admin/src/widgets/app-shell/ui/app-shell.tsx`

- [ ] **Step 1: Страница**

`apps/admin/src/pages/catalog/ui/catalog-page.tsx`:

```tsx
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import {
  MUSCLES,
  catalogQuery,
  muscleLabel,
  type CatalogItem,
} from '@/entities/catalog'
import { CatalogForm, useUpdateCatalog } from '@/features/edit-catalog'
import { errorText } from '@/shared/api'
import {
  Badge,
  Button,
  DataTable,
  Input,
  PageHeader,
  PageState,
  Select,
  type Column,
} from '@/shared/ui'

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')

export function CatalogPage() {
  const { data, isPending, isError, error, refetch } = useQuery(catalogQuery())
  const update = useUpdateCatalog()
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [editing, setEditing] = useState<CatalogItem | 'new' | null>(null)

  const rows = (data ?? []).filter(
    (c) =>
      (!muscle || c.muscle === muscle) &&
      norm([c.name, c.short, ...c.aliases].join(' ')).includes(norm(query.trim())),
  )

  const columns: Column<CatalogItem>[] = [
    {
      key: 'name',
      header: 'Упражнение',
      primary: true,
      cell: (c) => (
        <button type="button" className="cursor-pointer text-left font-bold hover:underline" onClick={() => setEditing(c)}>
          {c.name}
        </button>
      ),
    },
    { key: 'muscle', header: 'Мышцы', cell: (c) => muscleLabel(c.muscle) },
    {
      key: 'scheme',
      header: 'Схема',
      cell: (c) =>
        `${c.targetSets}×${c.repsMin}${c.repsMax > c.repsMin ? `–${c.repsMax}` : ''}${c.unit === 'sec' ? ' сек' : c.unit === 'min' ? ' мин' : ''}${c.weighted ? ` · шаг ${c.step} кг` : ''}`,
    },
    {
      key: 'hidden',
      header: 'Статус',
      cell: (c) => (
        <div className="flex items-center gap-2">
          {c.hidden ? <Badge tone="warn">Скрыто</Badge> : <Badge tone="success">В каталоге</Badge>}
          <Button
            size="sm"
            variant="ghost"
            disabled={update.isPending}
            onClick={() => update.mutate({ id: c.id, patch: { hidden: !c.hidden } })}
          >
            {c.hidden ? 'Показать' : 'Скрыть'}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        label="Программа"
        title="Каталог упражнений"
        description="Из этого списка клиенты и тренеры добавляют упражнения в программу: выбрал — форма заполнилась, остался свой вес. Правка каталога не меняет уже добавленные упражнения. Скрытое пропадает из выбора."
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus />
            Добавить
          </Button>
        }
      />
      <div className="flex flex-wrap gap-3">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск"
          className="max-w-xs"
          aria-label="Поиск"
        />
        <Select value={muscle} onChange={(e) => setMuscle(e.target.value)} className="max-w-xs" aria-label="Мышцы">
          <option value="">Все мышцы</option>
          {MUSCLES.map((m) => (
            <option key={m.id} value={m.id}>{m.label}</option>
          ))}
        </Select>
      </div>
      {isPending ? (
        <PageState />
      ) : isError ? (
        <PageState error message={errorText(error)} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(c) => c.id}
          empty="Ничего не нашлось"
          rowClassName={(c) => (c.hidden ? 'opacity-60' : undefined)}
        />
      )}
      {editing && (
        <CatalogForm
          key={editing === 'new' ? 'new' : editing.id}
          item={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
```

`apps/admin/src/pages/catalog/index.ts`:

```ts
export { CatalogPage } from './ui/catalog-page'
```

- [ ] **Step 2: Маршрут и меню**

`apps/admin/src/shared/config/routes.ts` — добавить после `clients`:

```ts
  catalog: '/catalog',
```

`apps/admin/src/app/router/router.tsx` — импорт `import { CatalogPage } from '@/pages/catalog'` и в `children` после клиентов:

```tsx
          { path: routes.catalog, element: <CatalogPage /> },
```

`apps/admin/src/widgets/app-shell/ui/app-shell.tsx` — в `sections` после «Клиенты» (`Dumbbell` уже импортирован; если он используется для другого пункта — взять `ListChecks` из lucide-react):

```ts
  { to: routes.catalog, label: 'Каталог', icon: Dumbbell },
```

- [ ] **Step 3: Проверки**

Run: `cd apps/admin && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок.

- [ ] **Step 4: Проверка в браузере**

Войти в админку → «Каталог»: ~90 записей; поиск «жим» и фильтр «Растяжка» работают; «Добавить» → создать «Тест», появилось в списке; открыть, поменять советы, сохранить; «Скрыть» → бейдж «Скрыто», в web-каталоге его нет; «Показать» — вернулось.

- [ ] **Step 5: Commit**

```bash
git add apps/admin/src
git commit -m "Admin: exercise catalog page"
```

---

### Task 14: Финальная проверка

- [ ] **Step 1: Все проверки трёх приложений**

```bash
cd apps/backend && npm test && npm run test:e2e && npm run lint && npm run lint:deps
```

```bash
cd apps/web && npm run build && npm run lint && npm run lint:deps
```

```bash
cd apps/admin && npm run build && npm run lint && npm run lint:deps
```

Expected: всё зелёное.

- [ ] **Step 2: Политика данных**

Каталог не хранит персональных данных и ничего не передаёт наружу — `apps/web/src/pages/privacy` не меняется. Проверить, что это так, и отметить в описании PR.
