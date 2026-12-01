import { BadRequestException } from '@nestjs/common';
import { normalizeCatalog } from '../services/catalog.service';

const base = {
  name: 'Жим лёжа',
  short: '',
  aliases: [],
  muscle: 'chest',
  unit: 'reps',
  perSide: false,
  weighted: true,
  step: 2.5,
  targetSets: 3,
  repsMin: 8,
  repsMax: 12,
  tips: [],
  images: [],
  howTo: [],
  hidden: false,
  position: 0,
};

describe('normalizeCatalog', () => {
  it('trims text, fills short from name, drops empty tips and aliases', () => {
    expect(
      normalizeCatalog({
        ...base,
        name: '  Жим лёжа ',
        tips: [' Лопатки сведены ', ' '],
        aliases: ['bench', ''],
      }),
    ).toMatchObject({
      name: 'Жим лёжа',
      short: 'Жим лёжа',
      tips: ['Лопатки сведены'],
      aliases: ['bench'],
    });
  });

  it('exercise without weight has step 0', () => {
    expect(normalizeCatalog({ ...base, weighted: false, step: 2.5 }).step).toBe(
      0,
    );
  });

  it('weighted exercise needs a step', () => {
    expect(normalizeCatalog({ ...base, step: 0 }).step).toBe(2.5);
  });

  it('rejects unknown muscle and unit, and an inverted range', () => {
    expect(() => normalizeCatalog({ ...base, muscle: 'neck' })).toThrow(
      BadRequestException,
    );
    expect(() => normalizeCatalog({ ...base, unit: 'km' })).toThrow(
      BadRequestException,
    );
    expect(() =>
      normalizeCatalog({ ...base, repsMin: 12, repsMax: 8 }),
    ).toThrow(BadRequestException);
  });
});
