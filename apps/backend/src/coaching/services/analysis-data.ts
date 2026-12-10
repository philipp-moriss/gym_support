import type {
  JournalEntryView,
  ProgramView,
  ProgramWeekPlan,
} from '../../shared';
import type { JournalAnalysis } from './analysis-result';
import { e1rm, progress } from './progression';

/** Сколько недель дневника отдаём ИИ. */
export const HISTORY_WEEKS = 12;

const DAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

/**
 * Неделя цикла: с понедельника `startDate`, 1-я — первая. Пока цикл не начат
 * (тренировок не было, старт не задан руками) — всегда 1-я.
 */
export function cycleWeek(
  { startDate, cycleStarted }: { startDate: string; cycleStarted: boolean },
  today: string,
) {
  if (!cycleStarted) return 1;
  const ms =
    Date.parse(`${today}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`);
  return Math.max(1, Math.floor(ms / (7 * 86_400_000)) + 1);
}

const weeksText = (weeks: ProgramWeekPlan[] | null) =>
  weeks
    ?.map(
      (w, i) =>
        `н${i + 1} ${w.sets}×${w.reps}${w.repsMax ? `–${w.repsMax}` : ''}${
          w.weight ? ` @${w.weight}кг` : ''
        }`,
    )
    .join(', ') ?? '';

/** Подходы для агента: «12,12,9» или, если вес менялся, «40×12,40×12,35×9». */
const perSet = (e: JournalEntryView) =>
  e.setWeights?.length
    ? e.setReps!.map((r, i) => `${e.setWeights![i]}×${r}`).join(',')
    : e.setReps!.join(',');

const notesBlock = (notes: string) =>
  `Заметки тренера о клиенте:\n${notes.trim() || '(нет)'}`;

/** Дневник строками: дата | неделя | упражнение (id) | подходы×повторы | вес | боль | сложность | заметка. */
export function journalLines(entries: JournalEntryView[]) {
  if (!entries.length) return '(записей нет)';
  return entries
    .map((e) =>
      [
        e.date,
        `нед ${e.week ?? '?'}`,
        `${e.exercise} (${e.exerciseId ?? '—'})`,
        `${e.sets}×${e.reps}${e.setReps?.length ? ` [${perSet(e)}]` : ''}`,
        e.weight ? `${e.weight} кг` : 'без веса',
        `боль ${e.pain ?? '—'}`,
        `сложность ${e.effort ?? '—'}`,
        e.notes.trim().replace(/\s+/g, ' ').slice(0, 200),
      ]
        .filter(Boolean)
        .join(' | '),
    )
    .join('\n');
}

export function programLines({ exercises, settings }: ProgramView) {
  const workoutTitle = new Map(settings.workouts.map((w) => [w.id, w.title]));
  const list = exercises.map((e) =>
    [
      `- ${e.id}: ${e.name}`,
      `мышцы ${e.muscle}`,
      e.group === 'main'
        ? 'основное'
        : e.group === 'warmup'
          ? 'разминка'
          : 'доп.',
      `единица ${e.unit}${e.perSide ? ' (на сторону)' : ''}`,
      e.base !== null
        ? `base ${e.base} кг, схема ${e.targetSets}×${e.repsMin}–${e.repsMax}`
        : `weeks ${weeksText(e.weeks)}`,
      `step ${e.step}`,
      e.days.length ? `дни ${e.days.map((d) => DAYS[d]).join(',')}` : null,
      e.workouts.length
        ? `тренировка ${e.workouts.map((w) => workoutTitle.get(w) ?? w).join('/')}`
        : null,
      e.alternativeOf ? `замена для ${e.alternativeOf}` : null,
    ]
      .filter(Boolean)
      .join('; '),
  );
  const schedule = settings.schedule
    .map(
      (d, i) =>
        `${DAYS[i]}: ${d.gym === 'yes' ? 'зал' : d.gym === 'optional' ? 'по желанию' : 'отдых'}${d.title ? ` (${d.title})` : ''}${d.workout ? ` — ${workoutTitle.get(d.workout) ?? d.workout}` : ''}`,
    )
    .join(', ');
  return [
    'Упражнения:',
    ...list,
    `Расписание: ${schedule}`,
    `Правила: ${settings.rules.join(' / ') || '(нет)'}`,
  ].join('\n');
}

export function journalAnalysisData(input: {
  notes: string;
  today: string;
  week: number;
  entries: JournalEntryView[];
}) {
  return [
    notesBlock(input.notes),
    '',
    `Сегодня: ${input.today}, неделя цикла ${input.week}.`,
    '',
    `Дневник за ${HISTORY_WEEKS} недель (дата | неделя | упражнение (id) | подходы×повторы [по подходам] | вес | боль | сложность | заметка):`,
    journalLines(input.entries),
  ].join('\n');
}

export function programReviewData(input: {
  notes: string;
  today: string;
  week: number;
  program: ProgramView;
  journal: JournalAnalysis;
  entries: JournalEntryView[];
}) {
  return [
    notesBlock(input.notes),
    '',
    `Сегодня: ${input.today}, неделя цикла ${input.week}.`,
    '',
    'Анализ дневника (JSON):',
    JSON.stringify(input.journal),
    '',
    'Программа:',
    programLines(input.program),
    '',
    'Расчёт по формулам (двойная прогрессия, RIR = 10 − сложность, e1RM по Epley):',
    formulaLines(input.program, input.entries, input.today),
  ].join('\n');
}

/**
 * Расчёт скрипта по каждому упражнению с рабочим весом: что приложение
 * предложит на следующей тренировке, и тренд оценочного максимума (e1RM).
 */
function formulas(
  program: ProgramView,
  entries: JournalEntryView[],
  today: string,
) {
  const resetAt = program.settings.resetAt ?? '';
  return program.exercises
    .filter((e) => e.base !== null)
    .map((e) => {
      const history = entries
        .filter((x) => x.exerciseId === e.id && x.date >= resetAt)
        .toSorted(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
      return { e, history, next: progress(e, history, today) };
    });
}

/** Вес по формулам на следующую тренировку — для «было → стало» в правках ИИ. */
export function formulaWeights(
  program: ProgramView,
  entries: JournalEntryView[],
  today: string,
) {
  return new Map(
    formulas(program, entries, today).map(({ e, next }) => [e.id, next.weight]),
  );
}

export function formulaLines(
  program: ProgramView,
  entries: JournalEntryView[],
  today: string,
) {
  const lines = formulas(program, entries, today).map(
    ({ e, history, next }) => {
      const est = history
        .map((x) => e1rm(x))
        .filter((v): v is number => v !== null);
      const trend =
        est.length >= 2
          ? `e1RM ${est[est.length - 1]} → ${est[0]} кг`
          : 'e1RM: мало данных';
      return `- ${e.id}: следующая — ${next.weight} кг × ${next.sets}×${next.reps}${next.reps < next.repsMax ? `–${next.repsMax}` : ''} (${next.reason}); ${trend}`;
    },
  );
  return lines.length ? lines.join('\n') : '(упражнений с рабочим весом нет)';
}
