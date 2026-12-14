import { normalizeFoodPhoto } from '../services/food-photo-result';
import { normalizeProductCheck } from '../services/product-check-result';
import {
  geminiRequest,
  parseGeminiResponse,
  VisionError,
} from '../services/gemini.client';

describe('normalizeFoodPhoto', () => {
  it('keeps sane items, rounds and capitalizes', () => {
    const r = normalizeFoodPhoto({
      title: ' Овсянка  с бананом ',
      items: [
        {
          name: 'овсянка на молоке',
          grams: '250.4',
          kcal: 102,
          protein: 3.21,
          fat: 3.4,
          carbs: 14.2,
        },
      ],
      note: 'Сахар не виден',
    });
    expect(r).toEqual({
      title: 'Овсянка с бананом',
      items: [
        {
          name: 'Овсянка на молоке',
          grams: 250,
          kcal: 102,
          protein: 3.2,
          fat: 3.4,
          carbs: 14.2,
        },
      ],
      note: 'Сахар не виден',
      dropped: 0,
    });
  });

  it('drops impossible items and recomputes kcal that do not match macros', () => {
    const r = normalizeFoodPhoto({
      items: [
        { name: '', grams: 100, kcal: 100, protein: 1, fat: 1, carbs: 1 },
        { name: 'Суп', grams: 0, kcal: 50, protein: 1, fat: 1, carbs: 1 },
        { name: 'Сыр', grams: 30, kcal: 350, protein: 120, fat: 1, carbs: 1 },
        // 4·10 + 9·10 + 4·10 = 170, а модель сказала 400.
        {
          name: 'Котлета',
          grams: 120,
          kcal: 400,
          protein: 10,
          fat: 10,
          carbs: 10,
        },
      ],
    });
    expect(r.dropped).toBe(3);
    expect(r.items).toEqual([
      {
        name: 'Котлета',
        grams: 120,
        kcal: 170,
        protein: 10,
        fat: 10,
        carbs: 10,
      },
    ]);
  });

  it('no food on the photo — empty list, not an error', () => {
    expect(normalizeFoodPhoto({ items: [], note: 'Это кот' })).toMatchObject({
      items: [],
      note: 'Это кот',
    });
    expect(normalizeFoodPhoto({}).items).toEqual([]);
  });
});

describe('Gemini wire format', () => {
  it('sends the prompt as system instruction and the hint as data', () => {
    const body = geminiRequest({
      instruction: 'PROMPT',
      image: 'AAAA',
      mimeType: 'image/jpeg',
      hint: ' без сахара ',
    });
    expect(body.systemInstruction.parts[0].text).toBe('PROMPT');
    expect(body.contents[0].parts).toEqual([
      { inline_data: { mime_type: 'image/jpeg', data: 'AAAA' } },
      { text: 'Подсказка человека: без сахара' },
    ]);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
  });

  it('reads JSON from the first candidate, even wrapped in text', () => {
    expect(
      parseGeminiResponse({
        candidates: [
          {
            content: {
              parts: [{ text: '```json\n{"items": []' }, { text: '}\n```' }],
            },
          },
        ],
      }),
    ).toEqual({ items: [] });
  });

  it('blocked or empty reply is an error', () => {
    expect(() =>
      parseGeminiResponse({ promptFeedback: { blockReason: 'SAFETY' } }),
    ).toThrow(VisionError);
    expect(() => parseGeminiResponse({ candidates: [] })).toThrow(VisionError);
  });
});

describe('normalizeProductCheck', () => {
  it('clamps scores, drops nameless, keeps best only among several', () => {
    const r = normalizeProductCheck({
      title: ' Кефир ',
      products: [
        { name: 'кефир 1%', score: '4', pros: ['белок'], per100: null },
      ],
      best: 0,
      answer: 'Да',
    });
    expect(r).toEqual({
      title: 'Кефир',
      products: [
        {
          name: 'Кефир 1%',
          score: 4,
          verdict: '',
          pros: ['белок'],
          cons: [],
          per100: null,
        },
      ],
      best: null,
      answer: 'Да',
      note: '',
    });
    const many = normalizeProductCheck({
      products: [
        { name: 'A', score: 0 },
        { score: 3 },
        { name: 'B', score: 9 },
      ],
      best: 1,
    });
    expect(many.products.map((p) => p.score)).toEqual([1, 5]);
    // Лучшим был отброшенный продукт — лучшего нет.
    expect(many.best).toBeNull();
    expect(normalizeProductCheck({ products: 'нет' }).products).toEqual([]);
  });

  it('recomputes kcal from macros when missing', () => {
    const r = normalizeProductCheck({
      products: [
        { name: 'Творог', score: 5, per100: { protein: 18, fat: 5, carbs: 3 } },
      ],
    });
    expect(r.products[0].per100).toEqual({
      kcal: 129,
      protein: 18,
      fat: 5,
      carbs: 3,
    });
  });
});
