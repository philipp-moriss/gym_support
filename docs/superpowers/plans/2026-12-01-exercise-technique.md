# Техника упражнения: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** По кнопке-глазику открывается шторка с двумя фото упражнения, «Как делать» и «Нюансами»; шторки закрываются свайпом вниз.

**Architecture:** У каталога и упражнений программы новые поля `images` и `howTo`. Сопоставление 90 упражнений каталога с free-exercise-db и русские шаги лежат в `program/catalog-media.ts`; миграция раскладывает их по каталогу и по уже существующим программам. Фото скачивает разовый скрипт в `apps/web/public/exercise-images/`. В web общий компонент `ExerciseTechnique` (entities/program) открывается из карточки «Сегодня» и из каталога; `Sheet` получает «ручку» и свайп.

**Tech Stack:** NestJS 11, TypeORM, PostgreSQL, Jest + supertest; React 19, TanStack Query 5, Tailwind, lucide-react; macOS `sips` для уменьшения фото.

**Спека:** `docs/superpowers/specs/2026-12-01-exercise-technique-design.md`

**Ветка:** создать `feature/exercise-technique` от `main` перед Task 1.

**Проверки после каждой задачи:** в `apps/web` и `apps/admin` — `npm run typecheck && npm run lint`; в `apps/backend` — `npx tsc --noEmit -p tsconfig.json && npm run lint`. В конце — `npm run lint:deps` во всех трёх и e2e бэкенда. Коммиты заканчиваются строкой `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

## Файлы

**Web (`apps/web`)**
- Изменить `src/shared/ui/sheet.tsx` — ручка и свайп
- Создать `src/entities/program/ui/exercise-technique.tsx` — шторка техники и `hasTechnique`
- Изменить `src/entities/program/model/types.ts`, `model/catalog.ts`, `index.ts`
- Изменить `src/features/edit-exercise/ui/exercise-form.tsx`, `src/features/import-xlsx/model/new-exercises.ts` — пустые `images`/`howTo`
- Изменить `src/widgets/workout/ui/card-train.tsx`, `card-history.tsx`
- Изменить `src/features/pick-catalog-exercise/ui/catalog-picker.tsx`
- Создать `public/exercise-images/<slug>/{0,1}.jpg`

**Backend (`apps/backend`)**
- Создать `src/program/catalog-media.ts`, `src/program/tests/catalog-media.spec.ts`
- Создать `scripts/fetch-exercise-images.ts`
- Изменить `src/program/entities/exercise.entity.ts`, `entities/catalog-exercise.entity.ts`, `dto/program.dto.ts`, `services/program.service.ts`, `services/catalog.service.ts`, `src/program/index.ts`
- Изменить `src/shared/contracts/catalog.contract.ts`, `src/admin/dto/admin.dto.ts`
- Создать `src/migrations/<timestamp>-ExerciseMedia.ts`
- Создать `test/exercise-technique.e2e-spec.ts`

**Admin (`apps/admin`)**
- Изменить `src/entities/catalog/model/types.ts`, `src/features/edit-catalog/ui/catalog-form.tsx`

---

### Task 1: Свайп у `Sheet`

**Files:**
- Modify: `apps/web/src/shared/ui/sheet.tsx`

Сейчас `Sheet` — затемнение (`<button>` на весь экран) и карточка `role="dialog"` с классом `rise` (анимация `transform` с `fill-mode: both`). Инлайн-`transform` на элементе с такой анимацией не работает, поэтому сдвиг при свайпе вешаем на новую обёртку вокруг карточки.

- [ ] **Step 1: Переписать компонент**

Заменить содержимое `apps/web/src/shared/ui/sheet.tsx`:

```tsx
import {
  useEffect,
  useRef,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

/** Сдвиг, после которого отпущенная шторка закрывается, px. */
const CLOSE_DISTANCE = 80
/** Быстрый смах закрывает и с меньшего сдвига, px/мс. */
const CLOSE_SPEED = 0.5

/**
 * Окно снизу экрана поверх всего (и меню-пилюли): затемнение и кремовая
 * карточка. Рисуется в body — `fixed` внутри анимированных карточек иначе
 * привязывается к ним, а не к экрану. Закрыть — `onClose`: фон, Escape или
 * свайп вниз за ручку сверху.
 */
export function Sheet({
  label,
  onClose,
  children,
}: {
  label: string
  onClose?: () => void
  children: ReactNode
}) {
  const slide = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null)

  useEffect(() => {
    if (!onClose) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const moveTo = (dy: number, animate: boolean) => {
    if (!slide.current || !shade.current) return
    slide.current.style.transition = animate ? 'transform 200ms ease-out' : ''
    slide.current.style.transform = dy ? `translateY(${dy}px)` : ''
    shade.current.style.opacity = String(Math.max(0, 1 - dy / 300))
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, t: e.timeStamp, dy: 0 }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    d.dy = Math.max(0, e.clientY - d.y)
    moveTo(d.dy, false)
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const speed = d.dy / Math.max(1, e.timeStamp - d.t)
    if (d.dy > CLOSE_DISTANCE || (d.dy > 20 && speed > CLOSE_SPEED))
      onClose?.()
    else moveTo(0, true)
  }

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <button
        ref={shade}
        type="button"
        aria-label="Закрыть"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/50"
      />
      <div ref={slide} className="relative m-3 flex w-full max-w-md">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          className="rise flex w-full flex-col gap-4 rounded-md bg-card p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-card-foreground"
        >
          {onClose && (
            // Тянуть можно только за ручку: слайдеры и прокрутка внутри не мешают.
            <div
              aria-hidden
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              className="-mx-5 -mt-5 -mb-2 flex h-7 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
            >
              <span className="h-1 w-10 rounded-full bg-border" />
            </div>
          )}
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
```

- [ ] **Step 2: Проверить**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок. (Шторка «Завершить тренировку» уже использует `Sheet` с `onClose` — после Task 9 её свайп проверяется в браузере.)

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/shared/ui/sheet.tsx
git commit -m "Sheet: drag handle, swipe down to close"
```

---

### Task 2: Сопоставление с free-exercise-db и «Как делать»

**Files:**
- Create: `apps/backend/src/program/catalog-media.ts`
- Create: `apps/backend/src/program/tests/catalog-media.spec.ts`

Это задача на данные: 90 записей `CATALOG_SEED` (`apps/backend/src/program/catalog-seed.ts`) нужно сопоставить с упражнениями free-exercise-db и написать по-русски шаги.

- [ ] **Step 1: Скачать список упражнений базы (не в репозиторий)**

```bash
mkdir -p "$TMPDIR/free-exercise-db"
curl -sL https://raw.githubusercontent.com/yuhonas/free-exercise-db/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/dist/exercises.json -o "$TMPDIR/free-exercise-db/exercises.json"
node -e "const l=require(process.env.TMPDIR+'/free-exercise-db/exercises.json');console.log(l.length);for(const e of l)console.log(e.id,'|',e.equipment,'|',e.primaryMuscles.join(','))" > "$TMPDIR/free-exercise-db/index.txt"
```

Expected: первая строка — число упражнений в базе, дальше строки `id | equipment | muscles`.

- [ ] **Step 2: Написать тест правил**

`apps/backend/src/program/tests/catalog-media.spec.ts`:

```ts
import { CATALOG_MEDIA } from '../catalog-media';
import { CATALOG_SEED } from '../catalog-seed';

describe('CATALOG_MEDIA', () => {
  const slugs = CATALOG_SEED.map((s) => s.slug);

  it('covers exactly the seed slugs', () => {
    expect(Object.keys(CATALOG_MEDIA).sort()).toEqual([...slugs].sort());
  });

  it.each(Object.entries(CATALOG_MEDIA))('%s follows the rules', (_, m) => {
    if (m.source !== null) expect(m.source).toMatch(/^[A-Za-z0-9_\-()']+$/);
    expect(m.howTo.length).toBeGreaterThanOrEqual(2);
    expect(m.howTo.length).toBeLessThanOrEqual(4);
    for (const step of m.howTo) {
      expect(step.length).toBeLessThanOrEqual(90);
      expect(step).toMatch(/^[А-ЯЁ]/);
      expect(step.trim()).toBe(step);
    }
  });

  it('has a photo for most of the catalog', () => {
    const withPhoto = Object.values(CATALOG_MEDIA).filter((m) => m.source);
    expect(withPhoto.length).toBeGreaterThanOrEqual(60);
  });
});
```

Run: `cd apps/backend && npx jest src/program/tests/catalog-media.spec.ts`
Expected: FAIL — `Cannot find module '../catalog-media'`.

- [ ] **Step 3: Создать файл данных**

`apps/backend/src/program/catalog-media.ts`:

```ts
/**
 * Фото и «Как делать» для стартового каталога. Снимок для миграции
 * ExerciseMedia, как и `catalog-seed.ts`: правки потом — в админке.
 *
 * `source` — id упражнения в free-exercise-db (Unlicense) на коммите
 * f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5; фото лежат в
 * apps/web/public/exercise-images/<slug>/{0,1}.jpg (скрипт
 * scripts/fetch-exercise-images.ts). null — подходящего фото нет.
 */
export interface CatalogMedia {
  source: string | null;
  howTo: string[];
}

export const CATALOG_MEDIA: Record<string, CatalogMedia> = {
  'barbell-bench-press': {
    source: 'Barbell_Bench_Press_-_Medium_Grip',
    howTo: [
      'Ляг на скамью, глаза под грифом, стопы на полу.',
      'Сними штангу хватом чуть шире плеч, сведи лопатки.',
      'Опусти гриф к низу груди за 2 секунды.',
      'Выжми вверх до прямых рук, не отрывая таз.',
    ],
  },
  // …по записи на каждый slug из CATALOG_SEED, в том же порядке.
};
```

Заполнить запись для **каждого** slug из `CATALOG_SEED`, в том же порядке и с теми же комментариями-группами («// Грудь» …). Правила:

1. `source` — id из `index.txt`. Подходит, если совпадает движение и снаряд: другой хват или угол скамьи — допустимо; штанга вместо гантелей, тренажёр вместо свободного веса, стоя вместо лёжа — нет, тогда `null`. Для растяжек ищи по `category: stretching` (в `exercises.json`) и названию («Hamstring Stretch», «Child's Pose» и т.п.); нет точного — `null`.
2. Сверяй выбор по фото: открой `https://raw.githubusercontent.com/yuhonas/free-exercise-db/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises/<id>/0.jpg` (Read-инструмент показывает картинку). Если на фото не то движение — `null`.
3. `howTo` — 2–4 шага по ≤ 90 символов, с заглавной, повелительное наклонение: исходное положение → движение → возврат. Не повторяй «Нюансы» (`tips` той же записи): там безопасность и ошибки.
4. Для `perSide`-упражнений последний шаг — «Повтори на другую сторону.» только если это не очевидно из схемы.

- [ ] **Step 4: Прогнать тест**

Run: `cd apps/backend && npx jest src/program/tests/catalog-media.spec.ts`
Expected: PASS (3 теста + по одному на запись).

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/program/catalog-media.ts apps/backend/src/program/tests/catalog-media.spec.ts
git commit -m "Catalog: free-exercise-db photo ids and Russian how-to steps"
```

---

### Task 3: Скачать и уменьшить фото

**Files:**
- Create: `apps/backend/scripts/fetch-exercise-images.ts`
- Create: `apps/web/public/exercise-images/<slug>/{0,1}.jpg`

- [ ] **Step 1: Скрипт**

`apps/backend/scripts/fetch-exercise-images.ts`:

```ts
/**
 * Разовый: скачивает фото из free-exercise-db для CATALOG_MEDIA, уменьшает
 * до 480 px (macOS `sips`) и кладёт в apps/web/public/exercise-images/<slug>/.
 * Запуск из apps/backend: npx ts-node scripts/fetch-exercise-images.ts
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG_MEDIA } from '../src/program/catalog-media';

const COMMIT = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5';
const BASE = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${COMMIT}/exercises`;
const OUT = join(__dirname, '../../web/public/exercise-images');

async function main() {
  let saved = 0;
  for (const [slug, { source }] of Object.entries(CATALOG_MEDIA)) {
    if (!source) continue;
    const dir = join(OUT, slug);
    mkdirSync(dir, { recursive: true });
    for (const n of [0, 1]) {
      const file = join(dir, `${n}.jpg`);
      if (existsSync(file)) continue;
      const res = await fetch(`${BASE}/${encodeURIComponent(source)}/${n}.jpg`);
      if (!res.ok) throw new Error(`${slug}: ${source}/${n}.jpg → ${res.status}`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      execFileSync('sips', ['-Z', '480', file], { stdio: 'ignore' });
      saved++;
    }
  }
  console.log(`saved ${saved} images to ${OUT}`);
}

void main();
```

- [ ] **Step 2: Запустить**

Run: `cd apps/backend && npx ts-node scripts/fetch-exercise-images.ts && du -sh ../web/public/exercise-images && ls ../web/public/exercise-images | wc -l`
Expected: `saved N images`, где N = 2 × число записей с `source`; размер папки ≤ 8 МБ; число папок = числу записей с `source`.

- [ ] **Step 3: Проверить пару фото глазами**

Открыть Read-инструментом `apps/web/public/exercise-images/barbell-bench-press/0.jpg` и любые два фото растяжек. Expected: то самое движение, ширина ≤ 480 px.

- [ ] **Step 4: Commit**

```bash
git add apps/backend/scripts/fetch-exercise-images.ts apps/web/public/exercise-images
git commit -m "Catalog: exercise photos from free-exercise-db (Unlicense), 480 px"
```

---

### Task 4: Поля `images`/`howTo` на бэкенде и миграция

**Files:**
- Modify: `apps/backend/src/program/entities/catalog-exercise.entity.ts`, `entities/exercise.entity.ts`
- Modify: `apps/backend/src/program/dto/program.dto.ts`, `services/program.service.ts`, `services/catalog.service.ts`, `index.ts`
- Modify: `apps/backend/src/shared/contracts/catalog.contract.ts`, `apps/backend/src/admin/dto/admin.dto.ts`
- Create: `apps/backend/src/migrations/<timestamp>-ExerciseMedia.ts`
- Create: `apps/backend/test/exercise-technique.e2e-spec.ts`

- [ ] **Step 1: Колонки в сущностях**

В `catalog-exercise.entity.ts` после `tips`:

```ts
  /** Фото «начало → конец»: /exercise-images/<slug>/0.jpg, 1.jpg. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  images: string[];

  /** «Как делать»: 2–4 коротких шага. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  howTo: string[];
```

В `exercise.entity.ts` после `tips` — те же два поля с комментарием «Копируются из каталога при выборе; правкой упражнения не меняются.».

- [ ] **Step 2: DTO упражнения**

В `program.dto.ts` в `CreateExerciseDto` после `tips`:

```ts
  @ApiPropertyOptional({ type: [String], description: 'Фото из каталога' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @Matches(/^\/exercise-images\/[a-z0-9-]+\/\d\.jpg$/, { each: true })
  images?: string[];

  @ApiPropertyOptional({ type: [String], description: '«Как делать» по шагам' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  howTo?: string[];
```

В `ProgramService.normalize` после `tips`:

```ts
      images: dto.images ?? [],
      howTo: (dto.howTo ?? []).map((t) => t.trim()).filter(Boolean),
```

`updateExercise` вызывает `normalize({ ...exercise, ...dto })` — поля, которых нет в `dto`, берутся из сохранённого упражнения, значит правка не стирает фото.

- [ ] **Step 3: Шаблонные упражнения берут технику из каталога**

В `ProgramService` в конце `insertTemplateExercises` (после `await m.insert(...)`):

```ts
    await fillTechniqueFromCatalog(m, userId);
```

и рядом с остальными функциями модуля (над классом):

```ts
/** Фото и «Как делать» из каталога — упражнениям с тем же названием, если у них пусто. */
export const fillTechniqueFromCatalog = (m: EntityManager, userId?: string) =>
  m.query(
    `UPDATE "exercises" e SET "images" = c."images", "howTo" = c."howTo"
       FROM "exercise_catalog" c
      WHERE e."name" = c."name" AND NOT c."hidden"
        AND e."images" = '[]'::jsonb AND e."howTo" = '[]'::jsonb
        ${userId ? 'AND e."userId" = $1' : ''}`,
    userId ? [userId] : [],
  );
```

(`EntityManager` уже импортирован в файле — он нужен `insertTemplateExercises`.)

- [ ] **Step 4: Каталог: контракт, нормализация, админ-DTO**

`shared/contracts/catalog.contract.ts`, в `CatalogFields` после `tips`:

```ts
  /** Только показываются: пути к фото из стартового каталога. */
  images: string[];
  howTo: string[];
```

`catalog.service.ts`:
- в `normalizeCatalog` в возвращаемом объекте рядом с `tips`: `howTo: clean(f.howTo),`
- в `DEFAULTS`: `images: [], howTo: [],`
- в `fieldsOf`: `images: e.images, howTo: e.howTo,`

`admin/dto/admin.dto.ts`, в `CreateCatalogDto` после `tips` (images админка не правит — поля в DTO нет, whitelist его отбросит):

```ts
  @ApiPropertyOptional({ type: [String], description: '«Как делать» по шагам' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  howTo?: string[];
```

Миграции нужен `CATALOG_MEDIA` через публичный `index.ts` модуля (линтер зависимостей не пускает миграции к внутренним файлам). В `src/program/index.ts` добавить:

```ts
export { CATALOG_MEDIA } from './catalog-media';
export { fillTechniqueFromCatalog } from './services/program.service';
```

- [ ] **Step 5: Миграция**

Run: `cd apps/backend && npm run migration:generate -- src/migrations/ExerciseMedia`
Expected: файл с четырьмя `ADD "images"`/`ADD "howTo"` для `exercise_catalog` и `exercises` и такими же `DROP COLUMN` в `down`.

Дописать в конец `up` (импорты: `import { CATALOG_MEDIA, fillTechniqueFromCatalog } from '../program';`), класс снабдить комментарием «Фото и «Как делать»: колонки, данные стартового каталога, перенос в существующие программы по названию.»:

```ts
    for (const [slug, m] of Object.entries(CATALOG_MEDIA)) {
      const images = m.source
        ? [0, 1].map((n) => `/exercise-images/${slug}/${n}.jpg`)
        : [];
      await queryRunner.query(
        `UPDATE "exercise_catalog" SET "images" = $2::jsonb, "howTo" = $3::jsonb WHERE "slug" = $1`,
        [slug, JSON.stringify(images), JSON.stringify(m.howTo)],
      );
    }
    await fillTechniqueFromCatalog(queryRunner.manager);
```

Run: `npm run migration:run`
Expected: `Migration ExerciseMedia… has been executed successfully.`

- [ ] **Step 6: e2e**

`apps/backend/test/exercise-technique.e2e-spec.ts` — каркас (`beforeAll`, `http`, `bearer`) как в `test/day-notes.e2e-spec.ts`, тесты:

```ts
  it('catalog and template exercises carry photos and how-to', async () => {
    const reg = await http()
      .post('/api/auth/register')
      .send({ template: 'back', acceptPrivacy: true })
      .expect(201);
    const auth = bearer(reg.body.accessToken as string);

    const catalog = (await http().get('/api/exercise-catalog').set(auth).expect(200))
      .body as { name: string; images: string[]; howTo: string[] }[];
    const bench = catalog.find((c) => c.name === 'Жим штанги лёжа')!;
    expect(bench.images).toEqual([
      '/exercise-images/barbell-bench-press/0.jpg',
      '/exercise-images/barbell-bench-press/1.jpg',
    ]);
    expect(bench.howTo.length).toBeGreaterThanOrEqual(2);

    const program = (await http().get('/api/program').set(auth).expect(200)).body as {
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
    const created = await http().post('/api/program/exercises').set(auth).send(body).expect(201);
    const updated = await http()
      .patch(`/api/program/exercises/${created.body.id as string}`)
      .set(auth)
      .send({ base: 42.5 })
      .expect(200);
    expect(updated.body).toMatchObject({ images: body.images, howTo: body.howTo });

    await http()
      .post('/api/program/exercises')
      .set(auth)
      .send({ ...body, images: ['https://example.com/x.jpg'] })
      .expect(400);
  });
```

Перед тестом сверить пути маршрутов упражнений в `src/program/controllers/program.controller.ts` (`POST /program/exercises`, `PATCH /program/exercises/:id`) и коды ответов; если отличаются — поправить тест под фактические.

Run: `npx jest --config ./test/jest-e2e.json --runInBand test/exercise-technique.e2e-spec.ts`
Expected: PASS.

- [ ] **Step 7: Остальные проверки и commit**

Run: `npx tsc --noEmit -p tsconfig.json && npm run lint && npm run lint:deps && npx jest`
Expected: всё зелёное.

```bash
git add apps/backend
git commit -m "Program: images and how-to on catalog and exercises; migration fills them"
```

---

### Task 5: Типы web и копирование из каталога

**Files:**
- Modify: `apps/web/src/entities/program/model/types.ts`, `model/catalog.ts`
- Modify: `apps/web/src/features/edit-exercise/ui/exercise-form.tsx`, `apps/web/src/features/import-xlsx/model/new-exercises.ts`

- [ ] **Step 1: Типы**

`types.ts`, в `interface Exercise` после `tips: string[]`:

```ts
  /** Фото «начало → конец» из каталога: /exercise-images/<slug>/0.jpg */
  images: string[]
  /** «Как делать» по шагам */
  howTo: string[]
```

`catalog.ts`, в `interface CatalogExercise` после `tips: string[]` — те же два поля; в `catalogToInput` в `common` после `tips: [...c.tips],`:

```ts
    images: [...c.images],
    howTo: [...c.howTo],
```

- [ ] **Step 2: Пустые поля там, где упражнение создаётся с нуля**

`exercise-form.tsx`, в `blankExercise()` после `tips: [],` и `import-xlsx/model/new-exercises.ts` после `tips: [],`:

```ts
  images: [],
  howTo: [],
```

(в `new-exercises.ts` — с отступом, как соседние поля).

- [ ] **Step 3: Проверить и commit**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок. Если tsc найдёт ещё место, где собирается `ExerciseInput`, — добавить туда `images: [], howTo: []` так же.

```bash
git add apps/web/src
git commit -m "Web: exercises carry images and how-to, copied from the catalog"
```

---

### Task 6: `ExerciseTechnique`

**Files:**
- Create: `apps/web/src/entities/program/ui/exercise-technique.tsx`
- Modify: `apps/web/src/entities/program/index.ts`

- [ ] **Step 1: Компонент**

```tsx
import { useState } from 'react'
import { cn } from '@/shared/lib'
import { NumberedList, Sheet } from '@/shared/ui'

/** Что нужно шторке техники: у упражнения программы и у записи каталога одно и то же. */
export interface Technique {
  name: string
  images: string[]
  howTo: string[]
  tips: string[]
}

/** Есть ли что показать по глазику. */
export const hasTechnique = (t: Omit<Technique, 'name'>) =>
  t.images.length + t.howTo.length + t.tips.length > 0

/** Шторка «как делать»: фото начала и конца, шаги и нюансы. */
export function ExerciseTechnique({
  technique,
  onClose,
}: {
  technique: Technique
  onClose: () => void
}) {
  // Фото, которое не загрузилось (нет сети и нет в кэше), просто прячем.
  const [broken, setBroken] = useState<string[]>([])
  const images = technique.images.filter((src) => !broken.includes(src))

  return (
    <Sheet label={`Как делать: ${technique.name}`} onClose={onClose}>
      <div className="-mx-1 flex max-h-[75dvh] flex-col gap-5 overflow-y-auto px-1">
        <h2 className="display text-2xl">{technique.name}</h2>

        {images.length > 0 && (
          <div className={cn('grid gap-2', images.length > 1 && 'grid-cols-2')}>
            {images.map((src, i) => (
              <figure key={src} className="flex flex-col gap-1">
                <img
                  src={src}
                  alt={images.length > 1 ? (i === 0 ? 'Начало' : 'Конец') : ''}
                  loading="lazy"
                  onError={() => setBroken((b) => [...b, src])}
                  className="aspect-square w-full rounded-md bg-muted object-cover"
                />
                {images.length > 1 && (
                  <figcaption className="mono-label text-muted-foreground">
                    {i === 0 ? 'Начало' : 'Конец'}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        )}

        {technique.howTo.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="mono-label text-muted-foreground">Как делать</h3>
            <NumberedList items={technique.howTo} />
          </section>
        )}

        {technique.tips.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="mono-label text-muted-foreground">Нюансы</h3>
            <NumberedList items={technique.tips} />
          </section>
        )}
      </div>
    </Sheet>
  )
}
```

- [ ] **Step 2: Экспорт**

В `entities/program/index.ts` рядом с `ExerciseIcon`:

```ts
export {
  ExerciseTechnique,
  hasTechnique,
  type Technique,
} from './ui/exercise-technique'
```

- [ ] **Step 3: Проверить и commit**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок.

```bash
git add apps/web/src/entities/program
git commit -m "Program: technique sheet with photos, how-to and tips"
```

---

### Task 7: Глазик на «Сегодня» и «История»

**Files:**
- Modify: `apps/web/src/widgets/workout/ui/card-train.tsx`
- Modify: `apps/web/src/widgets/workout/ui/card-history.tsx`

- [ ] **Step 1: Глазик в `CardTrain`**

Импорты: `Eye` в импорт `lucide-react`, `useState` из `react`, `ExerciseTechnique` и `hasTechnique` в импорт `@/entities/program`.

В начале тела компонента:

```tsx
  const [showTechnique, setShowTechnique] = useState(false)
```

Строку нагрузки заменить: карандаш и глазик — группой справа.

```tsx
      <div className="flex items-center justify-between gap-2">
        <b className="font-mono">
          {ex.step > 0 && (
            <span className="whitespace-nowrap">{weightText(weight)} · </span>
          )}
          <span className="whitespace-nowrap">{setsReps(ex, sets, reps)}</span>
        </b>
        <span className="flex shrink-0 gap-1">
          {hasTechnique(ex) && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Как делать"
              className="size-9"
              onClick={() => setShowTechnique(true)}
            >
              <Eye />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Изменить нагрузку и заметку"
            className="size-9"
            onClick={onEdit}
          >
            <Pencil />
          </Button>
        </span>
      </div>
```

В конце корневого `<div>` (после блока «Как далось?»/кнопки подхода):

```tsx
      {showTechnique && (
        <ExerciseTechnique
          technique={ex}
          onClose={() => setShowTechnique(false)}
        />
      )}
```

- [ ] **Step 2: «История» без нюансов**

В `card-history.tsx`:
- текст кнопки «История и техника» → «История»;
- удалить из раскрытой части заголовок «Нюансы» и `<NumberedList items={ex.tips} />`; кнопку замены (`swap`) оставить — условие блока `(ex.tips.length > 0 || swap)` заменить на `swap`, обёртку `div` оставить с одной кнопкой;
- убрать `NumberedList` из импорта `@/shared/ui`;
- JSDoc компонента: «Почему такая нагрузка, прошлые разы и замена — свёрнуто, пока не нужно. Техника — по глазику.»

- [ ] **Step 3: Проверить и commit**

Run: `cd apps/web && npm run typecheck && npm run lint`
Expected: без ошибок.

```bash
git add apps/web/src/widgets/workout
git commit -m "Workout: eye opens technique; history keeps numbers only"
```

---

### Task 8: Глазик в каталоге

**Files:**
- Modify: `apps/web/src/features/pick-catalog-exercise/ui/catalog-picker.tsx`

- [ ] **Step 1: Строка с отдельной кнопкой**

Импорты: `Eye` в `lucide-react`, `ExerciseTechnique`, `hasTechnique`, `type CatalogExercise` в `@/entities/program`.

Состояние в начале компонента:

```tsx
  const [technique, setTechnique] = useState<CatalogExercise | null>(null)
```

Внутри `<li key={c.id}>` строка сейчас — одна `<button>` на всю ширину. Сделать `<li className="flex items-center gap-1 border-t border-border first:border-t-0">`, у существующей кнопки убрать `border-t border-border … first:border-t-0` из классов и добавить `min-w-0 flex-1`, а после неё:

```tsx
                {hasTechnique(c) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Как делать: ${c.name}`}
                    className="size-9 shrink-0"
                    onClick={() => setTechnique(c)}
                  >
                    <Eye />
                  </Button>
                )}
```

После `</ul>` (внутри той же ветки, где список):

```tsx
      {technique && (
        <ExerciseTechnique
          technique={technique}
          onClose={() => setTechnique(null)}
        />
      )}
```

- [ ] **Step 2: Проверить и commit**

Run: `cd apps/web && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок.

```bash
git add apps/web/src/features/pick-catalog-exercise
git commit -m "Catalog picker: eye shows technique before adding"
```

---

### Task 9: «Как делать» в админке

**Files:**
- Modify: `apps/admin/src/entities/catalog/model/types.ts`
- Modify: `apps/admin/src/features/edit-catalog/ui/catalog-form.tsx`

- [ ] **Step 1: Типы**

В `types.ts` в тип записи каталога после `tips: string[]`:

```ts
  /** Только показываем: пути к фото из стартового каталога */
  images: string[]
  howTo: string[]
```

Если в этом файле есть тип полей формы/создания (с `tips`) — добавить туда только `howTo: string[]`.

- [ ] **Step 2: Форма**

В `catalog-form.tsx`:
- в пустой записи рядом с `tips: [],` → `howTo: [],` (и `images: []`, если тип записи этого требует);
- состояние рядом с `tips`: `const [howTo, setHowTo] = useState(v.howTo.join('\n'))`;
- в сборке полей: `const fields = { ...v, aliases: lines(aliases), tips: lines(tips), howTo: lines(howTo) }` и не отправлять `images` (если `v` его содержит — `const { images: _images, ...rest } = v` и собирать из `rest`);
- после поля «Советы по технике»:

```tsx
        <Field label="Как делать" hint="Шаг в строке, 2–4 шага">
          <Textarea value={howTo} onChange={(e) => setHowTo(e.target.value)} />
        </Field>
        {v.images.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Фото: {v.images.length} шт. из стартового каталога.
          </p>
        )}
```

- [ ] **Step 3: Проверить и commit**

Run: `cd apps/admin && npm run typecheck && npm run lint && npm run lint:deps`
Expected: без ошибок.

```bash
git add apps/admin/src
git commit -m "Admin: edit how-to steps of catalog exercises"
```

---

### Task 10: Проверка в браузере

**Files:** нет изменений.

- [ ] **Step 1: Запуск**

Бэкенд — dev-контейнер или по `README.md` (после миграции — перезапустить, если не подхватил). Web — `preview_start` с именем `web`; `resize_window` preset `mobile`. Новый клиент на шаблоне «Для спины».

- [ ] **Step 2: Сценарии**

1. «Сегодня» → «Жим лёжа»: в строке нагрузки глазик и карандаш. Глазик → шторка: два фото с подписями «Начало»/«Конец», «Как делать», «Нюансы».
2. Шторку тянуть за ручку вниз на ~40 px и отпустить — возвращается; на ~150 px — закрывается. Ещё раз открыть — закрыть тапом по фону, затем Escape.
3. «История» раскрывается без нюансов: причина нагрузки, прошлые разы, замена.
4. «План» → «Добавить упражнение» → у растяжки глазик → шторка; тап по строке (не по глазику) открывает заполненную форму; после сохранения у нового упражнения на «Сегодня» есть глазик.
5. Своё упражнение без советов — глазика нет.
6. «Завершить тренировку» → «Да» → двигать слайдер боли: шторка не едет.
7. `read_console_messages` с `onlyErrors` — без ошибок; `read_network_requests` по `/exercise-images/` — 200.
8. Админка (`preview_start` `admin`): запись каталога — поле «Как делать» с шагами, сохранение правки шага.

- [ ] **Step 3: Скриншоты** шторки техники и каталога с глазиком — показать пользователю.
