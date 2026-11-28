import { BadRequestException } from '@nestjs/common';
import { ISO_DATE } from '../../shared';

const UNITS = ['reps', 'sec', 'min'] as const;
type Unit = (typeof UNITS)[number];
/** Ключи мышц программы (program.types): дневник модуль программы не импортирует. */
const MUSCLES = [
  'chest',
  'back',
  'glutes',
  'legs',
  'shoulders',
  'arms',
  'posture',
  'core',
  'mobility',
  'cardio',
] as const;
type Muscle = (typeof MUSCLES)[number];

/** Запись из текста в формате дневника (как строка из Excel на клиенте). */
export interface ImportedEntry {
  date: string;
  week: null;
  exercise: string;
  /** Нужны, если упражнение добавят в программу; мышца — null, если ИИ не знает. */
  unit: Unit;
  muscle: Muscle | null;
  weight: number;
  sets: number;
  reps: number;
  setReps: number[] | null;
  effort: number | null;
  pain: number | null;
  notes: string;
}

export interface JournalImportDraft {
  entries: ImportedEntry[];
  unparsed: string[];
  /** Сколько записей отброшено проверкой. */
  dropped: number;
}

const MAX_ENTRIES = 200;

const numeric = (v: unknown) => {
  const n =
    typeof v === 'number'
      ? v
      : typeof v === 'string'
        ? Number(v.replace(',', '.'))
        : NaN;
  return Number.isFinite(n) ? n : null;
};
const clampInt = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(v)));
/** Отметка 0–10 или null, если не сказано. */
const mark = (v: unknown) => {
  const n = numeric(v);
  return n === null ? null : clampInt(n, 0, 10);
};

function entry(raw: unknown, today: string): ImportedEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  const exercise = typeof e.exercise === 'string' ? e.exercise.trim() : '';
  const date = typeof e.date === 'string' ? e.date : '';
  if (!exercise || !ISO_DATE.test(date) || date > today || date < '2000-01-01')
    return null;
  const weight = numeric(e.weight ?? 0);
  const sets = numeric(e.sets);
  const reps = numeric(e.reps);
  if (weight === null || weight < 0 || weight > 2000) return null;
  if (sets === null || reps === null || sets < 1 || reps < 1) return null;

  const perSet = Array.isArray(e.setReps)
    ? e.setReps
        .map(numeric)
        .filter((n): n is number => n !== null && n >= 0)
        .map((n) => clampInt(n, 0, 10_000))
        .slice(0, 100)
    : [];
  // Одинаковые по подходам — это просто «подходы × повторы».
  const varied = perSet.length > 1 && new Set(perSet).size > 1;
  return {
    date,
    week: null,
    exercise: exercise.slice(0, 160),
    unit: UNITS.includes(e.unit as Unit) ? (e.unit as Unit) : 'reps',
    muscle: MUSCLES.includes(e.muscle as Muscle) ? (e.muscle as Muscle) : null,
    weight: Math.round(weight * 100) / 100,
    sets: varied ? perSet.length : clampInt(sets, 1, 100),
    reps: clampInt(reps, 1, 10_000),
    setReps: varied ? perSet : null,
    effort: mark(e.effort),
    pain: mark(e.pain),
    notes: typeof e.notes === 'string' ? e.notes.trim().slice(0, 2000) : '',
  };
}

/**
 * Ответ агента на `journal_import` → записи для превью. Ничего не сохраняет:
 * на сохранение идут через обычный импорт дневника. Дата не ISO, в будущем
 * (позже `today`), без упражнения или с невозможными числами — запись
 * отбрасывается и считается в `dropped`.
 */
export function normalizeJournalImport(
  reply: Record<string, unknown>,
  today: string,
): JournalImportDraft {
  if (!Array.isArray(reply.entries))
    throw new BadRequestException('ИИ не вернул записи');
  let dropped = 0;
  const entries: ImportedEntry[] = [];
  for (const raw of reply.entries.slice(0, MAX_ENTRIES)) {
    const e = entry(raw, today);
    if (e) entries.push(e);
    else dropped += 1;
  }
  if (!entries.length)
    throw new BadRequestException(
      'Не нашли в тексте ни одной тренировки — проверь, что вставлены упражнения с весом и подходами',
    );
  const unparsed = (Array.isArray(reply.unparsed) ? reply.unparsed : [])
    .filter((u): u is string => typeof u === 'string' && !!u.trim())
    .map((u) => u.trim().slice(0, 300))
    .slice(0, 20);
  return { entries, unparsed, dropped };
}
