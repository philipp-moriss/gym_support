/** Анализ дневника и правки программы (тренер), разбор текста (программа, дневник). */
export type PromptSlot =
  'journal_analysis' | 'program_review' | 'program_import' | 'journal_import'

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
