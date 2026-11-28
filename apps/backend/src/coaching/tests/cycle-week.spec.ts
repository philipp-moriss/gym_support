import { cycleWeek } from '../services/analysis-data';

describe('cycleWeek', () => {
  it('is week 1 until the cycle has started', () => {
    expect(
      cycleWeek({ startDate: '2026-11-02', cycleStarted: false }, '2026-11-29'),
    ).toBe(1);
  });

  it('counts weeks from the start Monday once started', () => {
    const settings = { startDate: '2026-11-30', cycleStarted: true };
    expect(cycleWeek(settings, '2026-11-30')).toBe(1);
    expect(cycleWeek(settings, '2026-12-06')).toBe(1);
    expect(cycleWeek(settings, '2026-12-07')).toBe(2);
  });
});
