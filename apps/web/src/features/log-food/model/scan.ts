/**
 * Чтение штрихкода с камеры — своим циклом, без «молчаливых» остановок.
 *
 * Почему не цикл zxing: он создаёт холст по размеру видео в момент старта; на
 * iPhone (PWA) видео в эту секунду бывает 0×0 — первый же кадр падает с
 * ошибкой, и цикл тихо останавливается навсегда: камера видна, а распознавания
 * нет. Здесь ждём настоящий размер, ловим любые ошибки кадра и продолжаем.
 *
 * Распознаём полосу под рамкой-прицелом (там штрихкод), увеличенную, и через
 * раз — весь кадр. Есть нативный BarcodeDetector (Chrome на Android) — пробуем
 * его; нет (Safari) — zxing с TRY_HARDER, загружается только сейчас.
 */
type Detector = {
  detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>
}
type DetectorClass = {
  new (opts: { formats: string[] }): Detector
  getSupportedFormats?: () => Promise<string[]>
}

export type ScanStatus = {
  engine: 'native' | 'zxing'
  width: number
  height: number
  frames: number
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']
const INTERVAL_MS = 150
/** Больше незачем: 1D-код читается, а кадр не тормозит телефон. */
const MAX_SIDE = 1280
/** Только цифровые коды продуктов: QR и прочее нам не подходит. */
const isProductCode = (v: string) => /^\d{8,14}$/.test(v)

async function nativeDetector(): Promise<Detector | null> {
  const Ctor = (window as unknown as { BarcodeDetector?: DetectorClass })
    .BarcodeDetector
  if (!Ctor) return null
  try {
    const supported = (await Ctor.getSupportedFormats?.()) ?? FORMATS
    const formats = FORMATS.filter((f) => supported.includes(f))
    return formats.length ? new Ctor({ formats }) : null
  } catch {
    return null
  }
}

type CanvasDecoder = (canvas: HTMLCanvasElement) => string | null

let zxing: Promise<CanvasDecoder> | null = null

/** zxing для одного холста: код или null. Ошибки кадра — это «не нашли». */
export function zxingDecoder(): Promise<CanvasDecoder> {
  zxing ??= Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]).then(([{ BrowserMultiFormatReader }, lib]) => {
    const hints = new Map<import('@zxing/library').DecodeHintType, unknown>([
      [
        lib.DecodeHintType.POSSIBLE_FORMATS,
        [
          lib.BarcodeFormat.EAN_13,
          lib.BarcodeFormat.EAN_8,
          lib.BarcodeFormat.UPC_A,
          lib.BarcodeFormat.UPC_E,
        ],
      ],
      [lib.DecodeHintType.TRY_HARDER, true],
    ])
    const reader = new BrowserMultiFormatReader(hints)
    return (canvas: HTMLCanvasElement) => {
      try {
        const text = reader.decodeFromCanvas(canvas).getText()
        return isProductCode(text) ? text : null
      } catch {
        return null
      }
    }
  })
  return zxing
}

/** Камера сзади, повыше разрешение и автофокус; не умеет — попроще. */
async function openCamera() {
  const wanted: MediaTrackConstraints = {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  }
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: wanted,
      audio: false,
    })
  } catch {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    })
  }
  // Непрерывный автофокус — где поддерживается; нет — и ладно.
  const [track] = stream.getVideoTracks()
  try {
    await track?.applyConstraints({
      advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
    })
  } catch {
    // не поддерживается
  }
  return stream
}

/** Ждём, пока у видео появится настоящий размер (на iPhone — не сразу). */
async function videoReady(video: HTMLVideoElement, timeoutMs = 5000) {
  const start = Date.now()
  while (video.videoWidth === 0 || video.videoHeight === 0) {
    if (Date.now() - start > timeoutMs) throw new Error('Видео не запустилось')
    await new Promise((r) => setTimeout(r, 50))
  }
}

/**
 * Часть кадра в холст с уменьшением до MAX_SIDE. `band` — полоса по центру
 * (под рамкой-прицелом): 84% ширины, 40% высоты.
 */
function grab(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  band: boolean,
) {
  const vw = video.videoWidth
  const vh = video.videoHeight
  const sw = band ? vw * 0.84 : vw
  const sh = band ? vh * 0.4 : vh
  const sx = (vw - sw) / 2
  const sy = (vh - sh) / 2
  const k = Math.min(1, MAX_SIDE / Math.max(sw, sh))
  canvas.width = Math.round(sw * k)
  canvas.height = Math.round(sh * k)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx?.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
}

export async function startScan(
  video: HTMLVideoElement,
  onCode: (code: string) => void,
  onStatus?: (s: ScanStatus) => void,
): Promise<() => void> {
  const stream = await openCamera()
  let stopped = false
  const stop = () => {
    stopped = true
    stream.getTracks().forEach((t) => t.stop())
  }
  try {
    video.muted = true
    video.setAttribute('playsinline', 'true')
    video.srcObject = stream
    await video.play().catch(() => undefined)
    await videoReady(video)
  } catch (e) {
    stop()
    throw e
  }

  let native = await nativeDetector()
  const decode = native ? null : await zxingDecoder()
  const canvas = document.createElement('canvas')
  let frames = 0

  const tick = async () => {
    if (stopped) return
    frames++
    let code: string | null = null
    try {
      // Через раз — весь кадр: вдруг штрихкод не под рамкой.
      grab(video, canvas, frames % 2 === 1)
      if (native) {
        try {
          const found = await native.detect(canvas)
          code = found.map((b) => b.rawValue).find(isProductCode) ?? null
        } catch {
          // Нативный есть, но не работает — дальше только zxing.
          native = null
        }
      }
      if (!code && !native) code = (decode ?? (await zxingDecoder()))(canvas)
    } catch {
      // Кадр не удался — следующий. Никогда не останавливаемся молча.
    }
    onStatus?.({
      engine: native ? 'native' : 'zxing',
      width: video.videoWidth,
      height: video.videoHeight,
      frames,
    })
    if (stopped) return
    if (code) {
      onCode(code)
      return
    }
    setTimeout(() => void tick(), INTERVAL_MS)
  }
  void tick()
  return stop
}
