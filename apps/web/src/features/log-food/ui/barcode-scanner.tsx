import { ScanBarcode } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { haptic } from '@/shared/lib'
import { Button, Input, Sheet } from '@/shared/ui'
import { startScan, type ScanStatus } from '../model/scan'

/**
 * Камера → штрихкод. Нет камеры или доступа — ввод цифр под штрихкодом.
 * Нашли код — сразу отдаём и закрываемся.
 */
export function BarcodeScanner({
  onCode,
  onClose,
}: {
  onCode: (code: string) => void
  onClose: () => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [camera, setCamera] = useState<'starting' | 'on' | 'off'>('starting')
  const [typed, setTyped] = useState('')
  const [status, setStatus] = useState<ScanStatus | null>(null)

  useEffect(() => {
    let stop: (() => void) | null = null
    let done = false
    if (!navigator.mediaDevices?.getUserMedia) {
      // oxlint-disable-next-line react/set-state-in-effect -- нет API камеры: сразу ручной ввод
      setCamera('off')
      return
    }
    startScan(
      video.current!,
      (code) => {
        if (done) return
        done = true
        haptic('success')
        stop?.()
        onCode(code)
      },
      setStatus,
    )
      .then((s) => {
        if (done) s()
        else {
          stop = s
          setCamera('on')
        }
      })
      .catch(() => setCamera('off'))
    return () => {
      done = true
      stop?.()
    }
  }, [onCode])

  const code = typed.replace(/\D/g, '')
  const valid = code.length >= 8 && code.length <= 14

  return (
    <Sheet label="Сканер штрихкода" onClose={onClose}>
      <div className="flex items-center gap-2">
        <ScanBarcode className="size-5" />
        <span className="text-lg font-bold">Штрихкод</span>
      </div>

      {camera !== 'off' ? (
        <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-ink">
          <video
            ref={video}
            muted
            playsInline
            className="size-full object-cover"
          />
          {/* Рамка-прицел: штрихкод горизонтально, по центру. */}
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-md border-4 border-accent" />
          {camera === 'starting' && (
            <span className="absolute inset-0 grid place-items-center text-sm text-bone-white/80">
              Включаем камеру…
            </span>
          )}
        </div>
      ) : null}
      {camera === 'on' && (
        <span className="-mt-1 text-center font-mono text-xs text-muted-foreground tabular-nums">
          Держи код в рамке, ровно и не вплотную
          {status &&
            ` · ${status.engine} ${status.width}×${status.height} · ${status.frames}`}
        </span>
      )}
      {camera === 'off' ? (
        <p className="rounded-md bg-muted p-3 text-sm">
          Камера недоступна — разреши доступ в настройках браузера или введи
          цифры под штрихкодом.
        </p>
      ) : null}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onCode(code)
        }}
      >
        <Input
          inputMode="numeric"
          placeholder="Или цифры под штрихкодом"
          value={typed}
          maxLength={18}
          onChange={(e) => setTyped(e.target.value)}
        />
        <Button type="submit" variant="ink" disabled={!valid}>
          Найти
        </Button>
      </form>
      <Button variant="ghost" onClick={onClose}>
        Отмена
      </Button>
    </Sheet>
  )
}
