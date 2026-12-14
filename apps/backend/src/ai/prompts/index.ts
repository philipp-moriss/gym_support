import type { AiSlot } from '../../shared';
import { foodPhotoPrompt } from './food-photo.prompt';
import { productCheckPrompt } from './product-check.prompt';
import { nutritionLabelPrompt } from './nutrition-label.prompt';
import { nutritionWeekPrompt } from './nutrition-week.prompt';
import { journalAnalysisPrompt } from './journal-analysis.prompt';
import { journalImportPrompt } from './journal-import.prompt';
import { programImportPrompt } from './program-import.prompt';
import { programReviewPrompt } from './program-review.prompt';

/** Встроенные промпты: действуют, пока админ не изменил текст. */
export const DEFAULT_PROMPTS: Record<AiSlot, { title: string; text: string }> =
  {
    journal_analysis: {
      title: 'Анализ дневника',
      text: journalAnalysisPrompt,
    },
    program_review: {
      title: 'Правки программы',
      text: programReviewPrompt,
    },
    program_import: {
      title: 'Программа из текста',
      text: programImportPrompt,
    },
    journal_import: {
      title: 'Дневник из текста',
      text: journalImportPrompt,
    },
    food_photo: {
      title: 'Еда по фото (Gemini)',
      text: foodPhotoPrompt,
    },
    product_check: {
      title: 'Разбор продукта по фото (Gemini)',
      text: productCheckPrompt,
    },
    nutrition_label: {
      title: 'КБЖУ с этикетки (Gemini)',
      text: nutritionLabelPrompt,
    },
    nutrition_week: {
      title: 'Разбор недели питания',
      text: nutritionWeekPrompt,
    },
  };
