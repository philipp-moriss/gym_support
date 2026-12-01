import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useMe } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { plural } from '@/shared/lib'
import { Button, PinPad } from '@/shared/ui'
import { useDeleteAccount } from '../model/use-delete-account'

/**
 * Полноэкранно: что пропадёт → текущий код → аккаунт удалён. Код нужен, чтобы
 * удалить не мог тот, у кого просто остался открытым телефон.
 */
export function DeleteAccountFlow({
  onClose,
  onDeleted,
}: {
  onClose: () => void
  onDeleted: () => void
}) {
  const { data: me } = useMe()
  const [step, setStep] = useState<'warn' | 'code'>('warn')
  const [code, setCode] = useState('')
  const [shake, setShake] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const remove = useDeleteAccount()
  const codeLength = me?.codeDigits ?? 8
  const isCoach = me?.role === 'coach'

  function submit(value: string) {
    remove.mutate(value, {
      onSuccess: onDeleted,
      onError: (error) => {
        setShake((n) => n + 1)
        setCode('')
        if (error instanceof ApiError && error.status === 429) {
          const sec = Number(error.body?.retryAfterSec ?? 60)
          const min = Math.max(1, Math.ceil(sec / 60))
          setMessage(
            `Слишком много попыток. Попробуй через ${min} ${plural(min, ['минуту', 'минуты', 'минут'])}.`,
          )
        } else if (error instanceof ApiError && error.status === 403) {
          setMessage('Неверный код')
        } else {
          setMessage('Нет связи с сервером. Попробуй ещё раз.')
        }
      },
    })
  }

  // Портал: предки с transform (анимация rise) сломали бы position: fixed.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Удаление аккаунта"
      className="fixed inset-0 z-30 overflow-y-auto bg-background"
    >
      <div className="rise mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-4 py-10">
        {step === 'warn' ? (
          <div className="flex w-full max-w-sm flex-col gap-6">
            <div className="flex flex-col gap-3">
              <span className="grid size-14 place-items-center rounded-full bg-bubblegum-pink text-ink">
                <Trash2 className="size-7" />
              </span>
              <h1 className="display text-5xl text-accent">Удалить аккаунт?</h1>
              <p className="text-[15px] text-stage-muted">
                Аккаунт <b className="font-mono">{me?.login}</b> и всё, что в
                нём есть, удалится сразу и навсегда. Вернуть не получится.
              </p>
            </div>
            <ul className="flex list-disc flex-col gap-1.5 rounded-md bg-block p-4 pl-8 text-[15px]">
              {isCoach ? (
                <>
                  <li>кабинет тренера и приглашения;</li>
                  <li>заметки о здоровье клиентов и ИИ-анализы;</li>
                  <li>
                    клиенты останутся со своими аккаунтами, но без тренера.
                  </li>
                </>
              ) : (
                <>
                  <li>программа, дневник тренировок и награды;</li>
                  <li>питание, свои продукты, цель и вес тела;</li>
                  <li>связь с тренером и его заметки о тебе.</li>
                </>
              )}
            </ul>
            <p className="text-sm text-stage-muted">
              Хочешь сохранить тренировки — сначала выгрузи дневник в Excel
              (Профиль → Дневник).
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" onClick={() => setStep('code')}>
                Удалить навсегда
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Оставить
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-8">
            <div className="flex flex-col items-center gap-3 text-center">
              <h1 className="display text-4xl text-accent">Твой код</h1>
              <p className="text-[15px] text-stage-muted">
                Введи код входа — и аккаунт будет удалён
              </p>
            </div>
            <PinPad
              value={code}
              onChange={(v) => {
                setMessage(null)
                setCode(v)
                if (v.length === codeLength) submit(v)
              }}
              length={codeLength}
              shakeKey={shake}
              disabled={remove.isPending}
            />
            <p
              className="min-h-6 text-center text-[15px] font-semibold"
              role="alert"
            >
              {message}
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={remove.isPending}
            >
              Отмена
            </Button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
