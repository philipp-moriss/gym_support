import { useMutation, useQueryClient } from '@tanstack/react-query'
import { programKey, type Program } from '@/entities/program'
import { ApiError, api } from '@/shared/api'
import type { ImportDraft, ImportedWorkout } from './types'

/** Текст → черновик через ИИ. Ничего не сохраняет. */
export function useParseImport() {
  return useMutation({
    mutationFn: (text: string) =>
      api.post<ImportDraft>('/program/import/parse', { text }),
  })
}

/** Черновик после превью → в программу; ответ — программа целиком. */
export function useApplyImport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (workouts: ImportedWorkout[]) =>
      api.post<Program>('/program/import', { workouts }),
    onSuccess: (program) => queryClient.setQueryData(programKey, program),
  })
}

/** Понятная ошибка разбора: лимит, ИИ недоступен, ничего не нашли. */
export function importError(error: unknown) {
  if (error instanceof ApiError && error.status === 429) {
    const hours = Math.ceil(Number(error.body?.retryAfterSec ?? 3600) / 3600)
    return `Разборы на сегодня закончились — снова можно через ${hours} ч.`
  }
  if (error instanceof ApiError && error.status < 500 && error.message)
    return error.message
  return 'ИИ сейчас не отвечает. Попробуй ещё раз чуть позже.'
}
