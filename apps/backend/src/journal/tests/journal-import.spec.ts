import { normalizeJournalImport } from '../services/journal-import';

const TODAY = '2026-11-29';

describe('normalizeJournalImport', () => {
  const result = normalizeJournalImport(
    {
      entries: [
        {
          date: '2026-11-27',
          exercise: ' Жим лёжа ',
          muscle: 'chest',
          unit: 'reps',
          weight: '42,5',
          sets: 3,
          reps: 10,
          setReps: [12, 10, 8],
          effort: 8,
          pain: null,
          notes: 'Разминка: 20 кг × 15',
        },
        {
          date: '2026-11-28',
          exercise: 'Планка',
          unit: 'sec',
          weight: 0,
          sets: 3,
          reps: 45,
          setReps: [45, 45, 45],
          effort: 99,
          pain: -3,
          notes: null,
        },
        {
          date: '2026-12-31',
          exercise: 'Из будущего',
          weight: 10,
          sets: 3,
          reps: 10,
        },
        { date: '27.11', exercise: 'Не ISO', weight: 10, sets: 3, reps: 10 },
        { date: '2026-11-28', exercise: '', weight: 10, sets: 3, reps: 10 },
      ],
      unparsed: ['бегал, не помню сколько'],
    },
    TODAY,
  );

  it('keeps valid entries in the journal format', () => {
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]).toEqual({
      date: '2026-11-27',
      week: null,
      exercise: 'Жим лёжа',
      unit: 'reps',
      muscle: 'chest',
      weight: 42.5,
      sets: 3,
      reps: 10,
      setReps: [12, 10, 8],
      effort: 8,
      pain: null,
      notes: 'Разминка: 20 кг × 15',
    });
  });

  it('clamps marks and drops equal per-set reps', () => {
    expect(result.entries[1]).toMatchObject({
      unit: 'sec',
      muscle: null,
      weight: 0,
      setReps: null,
      effort: 10,
      pain: 0,
      notes: '',
    });
  });

  it('drops future, malformed and nameless entries, counts them', () => {
    expect(result.dropped).toBe(3);
    expect(result.unparsed).toEqual(['бегал, не помню сколько']);
  });

  it('rejects a reply without entries', () => {
    expect(() => normalizeJournalImport({ entries: [] }, TODAY)).toThrow();
    expect(() => normalizeJournalImport({}, TODAY)).toThrow();
  });
});
