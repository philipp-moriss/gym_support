import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface VisionInput {
  instruction: string;
  image: string;
  mimeType: string;
  hint?: string;
  /** Как назвать текст человека для модели; по умолчанию «Подсказка человека» */
  hintLabel?: string;
}

/** Распознавание еды на фото: инструкция, картинка, подсказка → JSON-объект. */
export interface FoodVision {
  analyze(input: VisionInput): Promise<Record<string, unknown>>;
}

export const FOOD_VISION = Symbol('FOOD_VISION');

export class VisionError extends Error {}

const DEFAULT_MODEL = 'gemini-3.5-flash';
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
/** Фото разбирается секунды за 3–10; дольше этого ждать незачем. */
const TIMEOUT_MS = 60_000;

/** Тело запроса generateContent: инструкция — system, фото и подсказка — user. */
export function geminiRequest(input: VisionInput) {
  const hint = input.hint?.trim();
  return {
    systemInstruction: { parts: [{ text: input.instruction }] },
    contents: [
      {
        role: 'user',
        parts: [
          { inline_data: { mime_type: input.mimeType, data: input.image } },
          {
            text: hint
              ? `${input.hintLabel ?? 'Подсказка человека'}: ${hint}`
              : 'Подсказки нет — оцени по фото.',
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.2,
    },
  };
}

/** Ответ Gemini → объект: текст первого кандидата, JSON от первой `{` до последней `}`. */
export function parseGeminiResponse(body: unknown): Record<string, unknown> {
  const b = body as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    promptFeedback?: { blockReason?: string };
  };
  if (b?.promptFeedback?.blockReason)
    throw new VisionError(`Gemini blocked: ${b.promptFeedback.blockReason}`);
  const text = (b?.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? '')
    .join('');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start)
    throw new VisionError(`Gemini: no JSON in reply: ${text.slice(0, 200)}`);
  try {
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
      return parsed as Record<string, unknown>;
  } catch {
    // ниже — общая ошибка
  }
  throw new VisionError(`Gemini: bad JSON: ${text.slice(0, 200)}`);
}

/** Google Gemini API: ключ GEMINI_API_KEY, модель GEMINI_MODEL. */
@Injectable()
export class GeminiClient implements FoodVision {
  private readonly logger = new Logger(GeminiClient.name);

  constructor(private config: ConfigService) {}

  async analyze(input: VisionInput) {
    const key = this.config.get<string>('GEMINI_API_KEY')?.trim();
    if (!key) throw new VisionError('GEMINI_API_KEY is not set');
    const model =
      this.config.get<string>('GEMINI_MODEL')?.trim() || DEFAULT_MODEL;
    const started = Date.now();
    let res: Response;
    try {
      res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify(geminiRequest(input)),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      throw new VisionError(
        `Gemini unreachable: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
    const text = await res.text();
    this.logger.log(`gemini: ${res.status} in ${Date.now() - started} ms`);
    if (!res.ok)
      throw new VisionError(
        `Gemini responded ${res.status}: ${text.slice(0, 300)}`,
      );
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new VisionError(`Gemini: not JSON: ${text.slice(0, 200)}`);
    }
    return parseGeminiResponse(body);
  }
}
