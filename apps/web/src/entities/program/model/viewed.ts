import { useSyncExternalStore } from 'react'

/** Какую программу открыл «План»; null — активная. Живёт до перезагрузки. */
let current: string | null = null
const listeners = new Set<() => void>()

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export const viewedProgram = {
  get: () => current,
  set(id: string | null) {
    if (id === current) return
    current = id
    listeners.forEach((l) => l())
  },
}

export const useViewedProgram = () =>
  useSyncExternalStore(subscribe, viewedProgram.get)
