import { sanitizeDraft } from '../services/drafts.service';

describe('sanitizeDraft', () => {
  it('keeps known fields within limits', () => {
    expect(
      sanitizeDraft({
        weight: 32.5,
        sets: 3,
        reps: 12,
        pain: 14,
        effort: -2,
        notes: 'ok',
        evil: '<script>',
      }),
    ).toEqual({
      weight: 32.5,
      sets: 3,
      reps: 12,
      pain: 10,
      effort: 0,
      notes: 'ok',
    });
  });

  it('fills defaults and rejects non-objects', () => {
    expect(sanitizeDraft({})).toEqual({
      weight: 0,
      sets: 1,
      reps: 1,
      pain: 0,
      effort: 5,
      notes: '',
    });
    expect(sanitizeDraft('x')).toBeNull();
    expect(sanitizeDraft(null)).toBeNull();
  });

  it('keeps the weight of ticked sets within limits', () => {
    expect(
      sanitizeDraft({ setsDone: [12, 10], setsDoneWeights: [40, 9999] }),
    ).toMatchObject({ setsDone: [12, 10], setsDoneWeights: [40, 2000] });
  });

  it('keeps the progress choice, drops anything else there', () => {
    expect(sanitizeDraft({ progress: 'keep' })).toMatchObject({
      progress: 'keep',
    });
    expect(sanitizeDraft({ progress: 'up' })).toMatchObject({ progress: 'up' });
    expect(sanitizeDraft({ progress: 'max' })).not.toHaveProperty('progress');
  });
});
