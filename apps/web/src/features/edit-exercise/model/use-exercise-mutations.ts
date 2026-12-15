import { useMutation } from '@tanstack/react-query'
import {
  usePinnedProgram,
  type Exercise,
  type ExerciseInput,
  type Program,
} from '@/entities/program'

/** Оптимистичная правка кэша программы — той, для которой мутация. */
function usePatchCache() {
  const pinned = usePinnedProgram()
  return {
    ...pinned,
    async optimistic(update: (p: Program) => Program) {
      const prev = await pinned.snapshot()
      if (prev) pinned.write(update(prev))
      return { prev }
    },
    rollback: (ctx?: { prev?: Program }) => pinned.write(ctx?.prev),
  }
}

export function useCreateExercise() {
  const cache = usePatchCache()
  return useMutation({
    mutationFn: (input: ExerciseInput) =>
      cache.api.post<Exercise>('/program/exercises', input),
    onSuccess: (created) =>
      cache.write((p) =>
        p ? { ...p, exercises: [...p.exercises, created] } : p,
      ),
  })
}

export function useUpdateExercise() {
  const cache = usePatchCache()
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string
      patch: Partial<ExerciseInput>
    }) => cache.api.patch<Exercise>(`/program/exercises/${id}`, patch),
    onMutate: ({ id, patch }) =>
      cache.optimistic((p) => ({
        ...p,
        // Рабочий вес задан руками — сразу точка отсчёта, как сделает сервер.
        exercises: p.exercises.map((e) =>
          e.id === id
            ? {
                ...e,
                ...patch,
                ...(patch.base !== undefined && {
                  baseSetAt: new Date().toISOString(),
                }),
              }
            : e,
        ),
      })),
    onError: (_e, _v, ctx) => cache.rollback(ctx),
    onSuccess: (saved) =>
      cache.write((p) =>
        p
          ? {
              ...p,
              exercises: p.exercises.map((e) =>
                e.id === saved.id ? saved : e,
              ),
            }
          : p,
      ),
  })
}

export function useDeleteExercise() {
  const cache = usePatchCache()
  return useMutation({
    mutationFn: (id: string) => cache.api.delete(`/program/exercises/${id}`),
    onMutate: (id) =>
      cache.optimistic((p) => ({
        ...p,
        exercises: p.exercises.filter((e) => e.id !== id),
      })),
    onError: (_e, _v, ctx) => cache.rollback(ctx),
    // Сервер мог снять замены и привязки альтернатив — берём свежую программу.
    onSettled: () => cache.refetch(),
  })
}

/** Порядок упражнений целиком: [id, …]. */
export function useReorderExercises() {
  const cache = usePatchCache()
  return useMutation({
    mutationFn: (ids: string[]) =>
      cache.api.put<Program>('/program/exercises/order', { ids }),
    onMutate: (ids) =>
      cache.optimistic((p) => ({
        ...p,
        exercises: ids.map((id, position) => ({
          ...p.exercises.find((e) => e.id === id)!,
          position,
        })),
      })),
    onError: (_e, _v, ctx) => cache.rollback(ctx),
    onSuccess: (program) => cache.write(program),
  })
}

/** Новые «последние веса» разом: { bench: 55, … }. */
export function useSetBases() {
  const cache = usePatchCache()
  return useMutation({
    mutationFn: (bases: Record<string, number>) =>
      cache.api.post<Program>('/program/bases', { bases }),
    onSuccess: (program) => cache.write(program),
  })
}
