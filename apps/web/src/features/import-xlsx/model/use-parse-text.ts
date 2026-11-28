import { useMutation } from '@tanstack/react-query'
import { ApiError, api } from '@/shared/api'
import { todayIso } from '@/shared/lib'
import type { ParsedRow } from './parse-journal'

export interface TextParse {
  entries: ParsedRow[]
  /** Строки, которые ИИ не разобрал */
  unparsed: string[]
  /** Отброшено проверкой: дата в будущем, нет упражнения… */
  dropped: number
  left: number
}

/** Сделанные тренировки текстом → записи через ИИ. «Вчера» — от даты телефона. */
export function useParseText() {
  return useMutation({
    mutationFn: (text: string) =>
      api.post<TextParse>('/journal/import/parse', {
        text,
        today: todayIso(),
      }),
  })
}

export function parseTextError(error: unknown) {
  if (error instanceof ApiError && error.status === 429) {
    const hours = Math.ceil(Number(error.body?.retryAfterSec ?? 3600) / 3600)
    return `Разборы на сегодня закончились — снова можно через ${hours} ч.`
  }
  if (error instanceof ApiError && error.status < 500 && error.message)
    return error.message
  return 'ИИ сейчас не отвечает. Попробуй ещё раз чуть позже.'
}
