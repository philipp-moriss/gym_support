import { BadRequestException } from '@nestjs/common';
import { normalizeTitle, resumeStartDate } from '../services/programs';

describe('resumeStartDate', () => {
  const day = 24 * 60 * 60 * 1000;
  const paused = new Date('2026-11-02T10:00:00Z');

  it('shifts the start by whole weeks of the pause', () => {
    const now = new Date(paused.getTime() + 15 * day);
    expect(resumeStartDate('2026-10-19', paused, now)).toBe('2026-11-02');
  });

  it('shifts by one week after a pause of exactly 7 days', () => {
    const now = new Date(paused.getTime() + 7 * day);
    expect(resumeStartDate('2026-10-19', paused, now)).toBe('2026-10-26');
  });

  it('keeps the start after a pause shorter than a week', () => {
    const now = new Date(paused.getTime() + 6 * day);
    expect(resumeStartDate('2026-10-19', paused, now)).toBe('2026-10-19');
  });

  it('ignores a pause in the future', () => {
    const now = new Date(paused.getTime() - 9 * day);
    expect(resumeStartDate('2026-10-19', paused, now)).toBe('2026-10-19');
  });
});

describe('normalizeTitle', () => {
  it('trims and collapses spaces', () => {
    expect(normalizeTitle('  Гиря   дома ')).toBe('Гиря дома');
  });

  it('collapses tabs and newlines', () => {
    expect(normalizeTitle('Гиря\t\tдома\n\nутро')).toBe('Гиря дома утро');
  });

  it('rejects empty and too long titles', () => {
    expect(() => normalizeTitle('   ')).toThrow(BadRequestException);
    expect(() => normalizeTitle('я'.repeat(61))).toThrow(BadRequestException);
  });
});
