/** Задачи ИИ. У каждой свой промпт (правится в админке) и, при желании, свой агент. */
export const AI_SLOTS = [
  'journal_analysis',
  'program_review',
  'program_import',
  'journal_import',
  'food_photo',
  'product_check',
  'nutrition_label',
  'nutrition_week',
] as const;
export type AiSlot = (typeof AI_SLOTS)[number];

export const AI_AGENT = Symbol('AI_AGENT');

export interface AiAgent {
  /**
   * Один вызов агента: промпт слота + данные. Возвращает разобранный JSON-объект
   * ответа; агент не настроен, не ответил или ответил не JSON — ошибка с текстом.
   */
  run(slot: AiSlot, data: string): Promise<Record<string, unknown>>;
}

export interface PromptInfo {
  slot: AiSlot;
  title: string;
  text: string;
  /** Текст не меняли — действует встроенный. */
  isDefault: boolean;
  defaultText: string;
  updatedAt: Date | null;
}

export const PROMPTS = Symbol('PROMPTS');

export interface Prompts {
  /** Действующий текст слота: изменённый в админке или встроенный. */
  resolve(slot: AiSlot): Promise<string>;
  list(): Promise<PromptInfo[]>;
  update(slot: AiSlot, text: string): Promise<PromptInfo>;
  /** Вернуть встроенный текст. */
  reset(slot: AiSlot): Promise<PromptInfo>;
}

export interface AiRunRecord {
  userId: string;
  actorId: string;
  slot: AiSlot;
  status: 'ok' | 'failed';
  items?: number;
  error?: string | null;
}

export const AI_QUOTA = Symbol('AI_QUOTA');

/** Учёт запусков ИИ по запросу человека и лимит на сутки. */
export interface AiQuota {
  /**
   * Разбор текста (программа, дневник): общий лимит на того, кто запускает.
   * Исчерпан — 429 со сроком до освобождения; иначе — сколько останется.
   */
  assertTextImport(actorId: string): Promise<{ left: number }>;
  /** Разбор фото еды: свой лимит (AI_PHOTO_DAILY_LIMIT) на человека в сутки. */
  assertFoodPhoto(actorId: string): Promise<{ left: number }>;
  /** Разбор недели питания: свой лимит (AI_NUTRITION_REVIEW_DAILY_LIMIT) в сутки. */
  assertNutritionReview(actorId: string): Promise<{ left: number }>;
  record(run: AiRunRecord): Promise<void>;
}
