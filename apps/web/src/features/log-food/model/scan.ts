/**
 * Чтение штрихкода с камеры. Есть нативный BarcodeDetector (Chrome на
 * Android) — используем его; нет (Safari на iPhone) — грузим zxing только
 * сейчас, чтобы не утяжелять приложение. Возвращает функцию остановки.
 */
type Detector = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>
}
type DetectorClass = {
  new (opts: { formats: string[] }): Detector
  getSupportedFormats?: () => Promise<string[]>
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']
/** Только цифровые коды продуктов: QR и прочее нам не подходит. */
const isProductCode = (v: string) => /^\d{8,14}$/.test(v)

async function nativeDetector(): Promise<Detector | null> {
  const Ctor = (window as unknown as { BarcodeDetector?: DetectorClass })
    .BarcodeDetector
  if (!Ctor) return null
  const supported = (await Ctor.getSupportedFormats?.()) ?? FORMATS
  const formats = FORMATS.filter((f) => supported.includes(f))
  return formats.length ? new Ctor({ formats }) : null
}

export async function startScan(
  video: HTMLVideoElement,
  onCode: (code: string) => void,
): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' } },
    audio: false,
  })
  video.srcObject = stream
  video.setAttribute('playsinline', 'true')
  await video.play()
  let stopped = false
  const stopStream = () => stream.getTracks().forEach((t) => t.stop())

  const native = await nativeDetector()
  if (native) {
    const tick = async () => {
      if (stopped) return
      try {
        const found = await native.detect(video)
        const code = found.map((b) => b.rawValue).find(isProductCode)
        if (code) return onCode(code)
      } catch {
        // Кадр не готов — следующий.
      }
      setTimeout(() => void tick(), 250)
    }
    void tick()
    return () => {
      stopped = true
      stopStream()
    }
  }

  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] =
    await Promise.all([import('@zxing/browser'), import('@zxing/library')])
  const hints = new Map([
    [
      DecodeHintType.POSSIBLE_FORMATS,
      [
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.UPC_E,
      ],
    ],
  ])
  const reader = new BrowserMultiFormatReader(hints)
  const controls = await reader.decodeFromStream(stream, video, (result) => {
    const code = result?.getText()
    if (!stopped && code && isProductCode(code)) onCode(code)
  })
  return () => {
    stopped = true
    controls.stop()
    stopStream()
  }
}
