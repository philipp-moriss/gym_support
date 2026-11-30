import { storage } from './storage'

/** Что открывать при запуске приложения: тренировку («Сегодня») или питание. */
export type StartScreen = 'workout' | 'food'

const KEY = 'gym.start-screen'

/** Настройка этого телефона: хранится локально, не в аккаунте. */
export const startScreen = {
  get: (): StartScreen =>
    storage.get<StartScreen>(KEY) === 'food' ? 'food' : 'workout',
  set: (v: StartScreen) => storage.set(KEY, v),
}
