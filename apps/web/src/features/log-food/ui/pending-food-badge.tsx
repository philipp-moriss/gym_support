import { useQueryClient } from '@tanstack/react-query'
import { CloudOff } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { pendingFood } from '@/entities/food'
import { plural } from '@/shared/lib'
import { syncPendingFood } from '../model/sync'

/**
 * Плашка «еда без сети: N» и фоновая досылка: при запуске, когда появилась
 * сеть, при возврате в приложение и раз в 20 секунд, пока очередь не пуста.
 */
export function PendingFoodBadge() {
  const queryClient = useQueryClient()
  const pending = useSyncExternalStore(pendingFood.subscribe, pendingFood.list)
  const count = pending.length

  useEffect(() => {
    if (!count) return
    const sync = () => void syncPendingFood(queryClient)
    sync()
    const timer = setInterval(sync, 20_000)
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [count, queryClient])

  if (!count) return null
  return (
    <div className="fade-in flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-ink-foreground">
      <CloudOff className="size-4 shrink-0 text-accent" />
      Без сети: {count}{' '}
      {plural(count, [
        'запись еды ждёт',
        'записи еды ждут',
        'записей еды ждут',
      ])}{' '}
      отправки
    </div>
  )
}
