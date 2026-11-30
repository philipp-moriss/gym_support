import { useEffect, useSyncExternalStore } from 'react'

/**
 * Прятать ли нижнее меню. Оно плавает над клавиатурой и закрывает списки,
 * поэтому уходит, пока печатаешь (фокус в поле ввода) или пока открыт
 * экран, который попросил его убрать (`useHideNav`).
 */
let requests = 0
let typing = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const isTypingTarget = (el: Element | null) => {
  if (!el) return false
  if (el instanceof HTMLTextAreaElement) return true
  if ((el as HTMLElement).isContentEditable) return true
  if (!(el instanceof HTMLInputElement)) return false
  return !['checkbox', 'radio', 'button', 'submit', 'range', 'file'].includes(
    el.type,
  )
}

const syncTyping = () => {
  // focusout приходит раньше, чем фокус перейдёт в соседнее поле: ждём кадр.
  requestAnimationFrame(() => {
    const next = isTypingTarget(document.activeElement)
    if (next !== typing) {
      typing = next
      emit()
    }
  })
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    document.addEventListener('focusin', syncTyping)
    document.addEventListener('focusout', syncTyping)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      document.removeEventListener('focusin', syncTyping)
      document.removeEventListener('focusout', syncTyping)
    }
  }
}

const snapshot = () => typing || requests > 0

export const useNavHidden = () => useSyncExternalStore(subscribe, snapshot)

/** Убрать нижнее меню, пока `hidden` (например, открыт список подсказок). */
export function useHideNav(hidden: boolean) {
  useEffect(() => {
    if (!hidden) return
    requests++
    emit()
    return () => {
      requests--
      emit()
    }
  }, [hidden])
}
