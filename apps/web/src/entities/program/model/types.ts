/** Копия бэкенда (program/program.types.ts, Swagger: тег program). Ключи не переименовывать. */
export type Unit = 'reps' | 'sec' | 'min'
/** Часть тренировки: разминка, основная часть, в конце. */
export type Group = 'warmup' | 'main' | 'extra'
export type Muscle =
  | 'chest'
  | 'back'
  | 'glutes'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'posture'
  | 'core'
  | 'mobility'
  | 'cardio'

export interface WeekPlan {
  sets: number
  reps: number
  repsMax?: number
  /** кг; для упражнений без базы — из плана */
  weight?: number
  /** подпись из плана: «Гантели 1–2 кг», «На полу» */
  label?: string
}

export interface Exercise {
  id: string
  position: number
  name: string
  short: string
  muscle: Muscle
  group: Group
  unit: Unit
  perSide: boolean
  /** Рабочий вес, дальше — двойная прогрессия (docs/training-progression.md). null — план в weeks. */
  base: number | null
  /** Когда рабочий вес задан руками: позже последней записи — считаем от него. */
  baseSetAt: string | null
  /** Шаг изменения веса в степпере; 0 — без веса */
  step: number
  /** Подходов и диапазон повторов для упражнения с рабочим весом. */
  targetSets: number
  repsMin: number
  repsMax: number
  weeks: WeekPlan[] | null
  /** id упражнения, которое это заменяет */
  alternativeOf: string | null
  tips: string[]
  /** Фото «начало → конец» из каталога: /exercise-images/<slug>/0.jpg */
  images: string[]
  /** «Как делать» по шагам */
  howTo: string[]
  /** Тренировки сплита (id из settings.workouts), где есть упражнение; пусто — во всех */
  workouts: string[]
  /** Дни недели (0 — пн); пусто — каждый день тренировки */
  days: number[]
}

export type ExerciseInput = Omit<Exercise, 'id' | 'position' | 'baseSetAt'>

/** День расписания, 0 — понедельник. */
export interface DayPlan {
  gym: 'yes' | 'optional' | 'no'
  title: string
  extras: string[]
  /** Тренировка сплита в этот день (id из settings.workouts); нет — все упражнения */
  workout?: string | null
}

/** Тренировка сплита: «Верх», «Низ», «Всё тело». */
export interface WorkoutType {
  id: string
  title: string
}

export interface Settings {
  /** Понедельник первой недели цикла */
  startDate: string
  /**
   * Цикл начат: была тренировка или старт задан руками. Нет — неделя 1, что
   * бы ни было в startDate. В старом кэше поля нет — считаем начатым.
   */
  cycleStarted?: boolean
  /** Упражнение заменено альтернативой: bridge → bridge1 */
  swaps: Record<string, string>
  /** С этой даты записи снова влияют на подстройку весов; более ранние игнорируются */
  resetAt: string | null
  schedule: DayPlan[]
  rules: string[]
  /** Тренировки сплита; пусто — без сплита */
  workouts: WorkoutType[]
}

/** Какая это программа (в ответе GET /program). */
export interface ProgramRef {
  id: string
  title: string
  active: boolean
}

export interface ProgramSummary extends ProgramRef {
  /** Упражнений без замен. */
  exercises: number
  createdAt: string
}

export interface ProgramsList {
  programs: ProgramSummary[]
  /** «Сегодня по другой программе»; действует, только если date — сегодня. */
  today: { date: string; programId: string } | null
}

export interface Program {
  /** В старом кэше нет. */
  program?: ProgramRef
  exercises: Exercise[]
  settings: Settings
}
