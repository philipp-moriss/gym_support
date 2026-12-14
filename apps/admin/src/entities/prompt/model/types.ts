/** Анализ дневника и правки программы (тренер), разбор текста (программа, дневник), еда, разбор продукта и КБЖУ с этикетки по фото. */
export type PromptSlot =
  | 'journal_analysis'
  | 'program_review'
  | 'program_import'
  | 'journal_import'
  | 'food_photo'
  | 'product_check'
  | 'nutrition_label'
  | 'nutrition_week'

export interface PromptInfo {
  slot: PromptSlot
  title: string
  text: string
  isDefault: boolean
  defaultText: string
  updatedAt: string | null
}

/** Ограничения бэкенда (PromptDto). */
export const PROMPT_MIN = 20
export const PROMPT_MAX = 20000
