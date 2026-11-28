import { BadRequestException } from '@nestjs/common';
import { MUSCLES, UNITS, type Muscle, type Unit } from '../program.types';

/**
 * Упражнение из текста в формате ответа ИИ, уже проверенное. В этом же
 * формате превью приходит обратно на сохранение и проверяется ещё раз.
 * `weight: null` — свой вес или противовес: растут повторы.
 */
export interface ImportedExercise {
  name: string;
  short: string;
  muscle: Muscle;
  unit: Unit;
  perSide: boolean;
  weight: number | null;
  sets: number;
  repsMin: number;
  repsMax: number;
  tips: string[];
  /** Замена («если занят, то…»); у замены своей замены нет. */
  alternative?: ImportedExercise | null;
}

export interface ImportedWorkout {
  title: string;
  exercises: ImportedExercise[];
}

export interface ImportDraft {
  workouts: ImportedWorkout[];
  /** Строки, которые ИИ не разобрал: показываем человеку. */
  unparsed: string[];
  /** Сколько упражнений отброшено проверкой. */
  dropped: number;
}

const MAX_WORKOUTS = 7;
const MAX_EXERCISES = 30;
const MAX_TIPS = 10;

const str = (v: unknown, max: number) =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

/** Число или число строкой («7,5», «3»); иначе null. */
const numeric = (v: unknown) => {
  const n =
    typeof v === 'number'
      ? v
      : typeof v === 'string'
        ? Number(v.replace(',', '.'))
        : NaN;
  return Number.isFinite(n) ? n : null;
};

const int = (v: unknown, min: number, max: number, fallback: number) => {
  const n = numeric(v);
  return n === null ? fallback : Math.min(max, Math.max(min, Math.round(n)));
};

/** Шаг роста: лёгкие гантели — по 1 кг, остальное — 2,5; без веса — повторы. */
export const stepFor = (weight: number) =>
  weight <= 0 ? 0 : weight < 10 ? 1 : 2.5;

function exercise(raw: unknown, nested: boolean): ImportedExercise | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  const name = str(e.name, 120);
  const muscle = e.muscle as Muscle;
  if (!name || !MUSCLES.includes(muscle)) return null;

  // null, 0 или нет поля — без веса; мусор или вне 0–1000 кг — отбрасываем.
  const none = e.weight === null || e.weight === undefined || e.weight === 0;
  const weight = none ? null : numeric(e.weight);
  if (!none && (weight === null || weight <= 0 || weight > 1000)) return null;

  const a = int(e.repsMin, 1, 100, 12);
  const b = int(e.repsMax, 1, 100, a);
  const out: ImportedExercise = {
    name,
    short: str(e.short, 60) || name.slice(0, 60),
    muscle,
    unit: UNITS.includes(e.unit as Unit) ? (e.unit as Unit) : 'reps',
    perSide: e.perSide === true,
    weight: weight === null ? null : Math.round(weight * 100) / 100,
    sets: int(e.sets, 1, 10, 3),
    repsMin: Math.min(a, b),
    repsMax: Math.max(a, b),
    tips: (Array.isArray(e.tips) ? e.tips : [])
      .map((t) => str(t, 300))
      .filter(Boolean)
      .slice(0, MAX_TIPS),
  };
  if (!nested) out.alternative = exercise(e.alternative, true);
  return out;
}

/**
 * Ответ агента на `program_import` → черновик для превью. Ничего не
 * сохраняет: человек сначала смотрит и правит. Битое упражнение (без
 * названия, неизвестная мышца, вес вне 0–1000 кг) отбрасывается и
 * считается в `dropped`; числа вне диапазонов подрезаются.
 */
export function normalizeImport(reply: Record<string, unknown>): ImportDraft {
  if (!Array.isArray(reply.workouts))
    throw new BadRequestException('ИИ не вернул тренировки');
  let dropped = 0;
  const workouts: ImportedWorkout[] = [];
  for (const raw of reply.workouts.slice(0, MAX_WORKOUTS)) {
    const w = (raw ?? {}) as Record<string, unknown>;
    const list = Array.isArray(w.exercises) ? w.exercises : [];
    const exercises: ImportedExercise[] = [];
    for (const item of list.slice(0, MAX_EXERCISES)) {
      const ex = exercise(item, false);
      if (ex) exercises.push(ex);
      else dropped += 1;
    }
    if (exercises.length)
      workouts.push({
        title: str(w.title, 40) || `Тренировка ${workouts.length + 1}`,
        exercises,
      });
  }
  if (!workouts.length)
    throw new BadRequestException(
      'Не нашли в тексте ни одного упражнения — проверь, что вставлены тренировки',
    );
  const unparsed = (Array.isArray(reply.unparsed) ? reply.unparsed : [])
    .filter((u): u is string => typeof u === 'string' && !!u.trim())
    .map((u) => u.trim().slice(0, 300))
    .slice(0, 20);
  return { workouts, unparsed, dropped };
}
