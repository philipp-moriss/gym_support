import { storage } from '@/shared/lib'
import type { FoodEntry, FoodEntryInput } from './types'

/**
 * Еда, записанная без сети: лежит на телефоне, пока не уйдёт на сервер.
 * Очередь своя у каждого аккаунта (как у тренировок, entities/entry/pending).
 */
export interface PendingFood {
  id: string
  createdAt: string
  input: FoodEntryInput
}

let owner: string | null = null
let cache: PendingFood[] = []
const listeners = new Set<() => void>()
const key = () => `gym.pending-food:${owner}`

function save(next: PendingFood[]) {
  cache = next
  if (owner) storage.set(key(), next)
  listeners.forEach((l) => l())
}

export const pendingFood = {
  setOwner(userId: string | null) {
    if (userId === owner) return
    owner = userId
    cache = userId ? (storage.get<PendingFood[]>(key()) ?? []) : []
    listeners.forEach((l) => l())
  },
  list: () => cache,
  add(input: FoodEntryInput): PendingFood {
    const item = {
      id: `pending-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
      input,
    }
    save([...cache, item])
    return item
  },
  update(id: string, patch: Partial<Pick<FoodEntryInput, 'grams' | 'meal'>>) {
    save(
      cache.map((p) =>
        p.id === id ? { ...p, input: { ...p.input, ...patch } } : p,
      ),
    )
  },
  remove(id: string) {
    save(cache.filter((p) => p.id !== id))
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

export const isPendingFood = (id: string) => id.startsWith('pending-')

export const pendingFoodAsEntry = (p: PendingFood): FoodEntry => ({
  ...p.input,
  id: p.id,
  createdAt: p.createdAt,
})
