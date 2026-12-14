import { useEffect, useSyncExternalStore } from 'react'

/**
 * Прятать ли нижнее меню: оно плавает над клавиатурой и закрывает списки,
 * поэтому уходит, пока печатаешь (фокус в поле ввода), и возвращается,
 * как только фокус ушёл — например, клавиатуру закрыли.
 */
let typing = false
/** Сколько открытых экранов попросили убрать меню (у них своя панель внизу). */
let screens = 0
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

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
  // focusout приходит раньше, чем фокус перейдёт в соседнее поле: ждём такт.
  // Не rAF: в свёрнутом приложении кадры не идут, и меню застрянет скрытым.
  setTimeout(() => {
    const next = isTypingTarget(document.activeElement)
    if (next === typing) return
    typing = next
    notify()
  }, 0)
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

export const useNavHidden = () =>
  useSyncExternalStore(subscribe, () => typing || screens > 0)

/**
 * Убрать нижнее меню, пока экран открыт: на его месте — своя панель
 * с главным действием (например, «Разобрать» на экране еды по фото).
 */
export function useHideNav() {
  useEffect(() => {
    screens++
    notify()
    return () => {
      screens--
      notify()
    }
  }, [])
}
